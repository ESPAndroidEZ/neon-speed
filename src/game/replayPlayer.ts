import { ReplayCam, REPLAY_CAMS } from '../camera/replayCam';
import { InputLog } from '../core/replayLog';
import { HighlightScan, MomentProbe } from '../core/highlights';
import { fillEnv, type PhysicsEnv } from '../physics/weatherLevels';
import { createNeutralInput, type Weather } from '../types/game';
import type { Game } from './game';
import { replayTick } from './raceTick';
import { applyPhysics, capturePhysics, type Replay, type ReplayPhysics } from './replayRec';
import { restoreGame } from './saveGame';

/** Keyframe every 10 s: a seek restores the nearest one before the target and re-simulates the rest (< 10 s of physics). */
const KF_EVERY = 600;
/** Highlight reel length (s) and how long each camera holds before the reel cuts to the next one. */
export const REEL_SECS = 15;
const REEL_CUT = 3.75, REEL_CAMS = ['tv', 'chase', 'heli', 'bumper'] as const;
interface Keyframe { k: number; race: unknown; weather: Weather; intensity: number; plan: { at: number; to: Weather } | null }

/**
 * Post-race replay: rebuilds the race from its start snapshot and re-simulates it with the logged inputs (game/raceTick),
 * so what you watch IS the race, not a recording of positions. Owns the game's fixed step while open (Game.replay):
 * nothing pays out, nothing is saved. Speed 0.25x-2x, pause, scrub, four cameras, follow any car.
 */
export class ReplayPlayer {
  readonly game: Game;
  readonly log: InputLog;
  readonly frames: Keyframe[] = [];
  k = 0;
  speed = 1;
  paused = false;
  follow = 0;
  /** Blend between the last two physics steps for the car views (slow motion stays smooth). */
  alpha = 1;
  readonly cam: ReplayCam;
  /** Moments found in the first pass, and the best 15 s window (the highlight reel). */
  readonly scan: HighlightScan;
  readonly reel: { start: number; score: number };
  /** Step where the reel stops, or -1 when not playing the reel; the reel cuts between cameras by itself. */
  reelEnd = -1;
  private reelCam = 0;
  private acc = 0;
  private readonly inp = createNeutralInput();
  private readonly env: PhysicsEnv = fillEnv({ name: 'CLEAR', grip: 1, fogDensity: 0, fogColor: 0, precipitation: 0, roadRoughness: 0, level: 'AGGRESSIVE', yawDampMul: 1, assistMul: 1, rearGripMul: 1, intensity: 1 }, 'CLEAR', 'AGGRESSIVE');
  private readonly own: ReplayPhysics;
  private readonly rep: Replay;

  /** Takes a COPY of the log first: restoring the race starts a new live recording. */
  constructor(game: Game, rep: Replay) {
    this.game = game;
    this.rep = rep;
    this.log = InputLog.fromBytes(rep.log.toBytes()) as InputLog;
    this.own = capturePhysics(game.tuning);
    restoreGame(game, rep.start);
    game.rec = null;
    applyPhysics(rep.physics, game.tuning);
    this.cam = new ReplayCam(game.chase.camera, game.world.track.samples);
    // one pass at full speed: keyframes for seeking and the moments for the highlight reel
    this.scan = new HighlightScan(this.log.length);
    const probe = new MomentProbe(), rm = (): Game['rm'] => game.rm;
    for (let k = 0; k < this.log.length; k++) {
      if (k % KF_EVERY === 0) this.frames.push(this.keyframe(k));
      this.tick(k);
      const r = rm(), p = r.player, d = p.car.drift;
      probe.step(this.scan, k, r.positionOf(p), r.rewards.seq, r.rewards.last, d.seq, d.last, p.car.drivetrain.nitroActive, Math.max(p.contact.impact, r.carImpact), p.finished);
    }
    this.reel = this.scan.best(REEL_SECS, this.log.length);
    this.seek(0);
  }

  /** One logged step. The game reads RACING inside it (a planned weather change restarts the rain build-up only then, live
   * too), and PODIUM outside, so in-race hotkeys and HUD stay quiet under the replay. */
  private tick(k: number): void {
    const g = this.game, s = g.state;
    g.state = 'RACING';
    replayTick(g, this.log, k, this.inp, this.env);
    g.state = s;
  }

  get length(): number { return this.log.length; }
  get time(): number { return this.k / 60; }
  get duration(): number { return this.log.length / 60; }

  private keyframe(k: number): Keyframe {
    const g = this.game;
    return { k, race: JSON.parse(JSON.stringify(g.rm.snapshot())), weather: g.weather, intensity: g.weatherIntensity, plan: g.plan && { ...g.plan } };
  }

  /** Jump to a time (s): nearest earlier keyframe, then re-simulate up to it. */
  seek(t: number): void {
    const g = this.game, target = Math.max(0, Math.min(this.log.length, Math.round(t * 60)));
    let f = this.frames[0];
    for (const x of this.frames) if (x.k <= target) f = x;
    g.rm.restore(JSON.parse(JSON.stringify(f.race)) as Parameters<Game['rm']['restore']>[0]);
    if (g.weather !== f.weather) g.setWeather(f.weather);
    g.weatherIntensity = f.intensity;
    g.plan = f.plan && { ...f.plan };
    for (let k = f.k; k < target; k++) this.tick(k);
    this.k = target;
    this.acc = 0;
    this.alpha = 1;
    g.views.fixedStep(1 / 60);
    this.cam.cut();
  }

  /** Called instead of the game's own fixed step (Game.fixed) while the replay is open. */
  fixed(): void {
    if (this.paused || this.k >= this.log.length) { this.alpha = 1; return; }
    this.acc += this.speed;
    while (this.acc >= 1 && this.k < this.log.length) {
      this.tick(this.k++);
      this.game.views.fixedStep(1 / 60);
      this.acc -= 1;
    }
    this.alpha = this.k >= this.log.length ? 1 : Math.min(1, this.acc);
    if (this.k >= this.log.length) this.paused = true;
    if (this.reelEnd >= 0) {
      if (this.k >= this.reelEnd) { this.paused = true; this.reelEnd = -1; return; }
      const c = Math.floor((this.k - this.reel.start) / (REEL_CUT * 60)) % REEL_CAMS.length;
      if (c !== this.reelCam) { this.reelCam = c; this.cam.mode = REEL_CAMS[c]; this.cam.cut(); }
    }
  }

  /** Plays the best 15 s at normal speed, cutting between cameras like a TV director. */
  playReel(): void {
    this.seek(this.reel.start / 60);
    this.speed = 1;
    this.paused = false;
    this.reelEnd = this.reel.start + REEL_SECS * 60;
    this.reelCam = 0;
    this.cam.mode = REEL_CAMS[0];
    this.follow = 0;
  }

  /** Called each display frame (Game.frame) instead of the chase camera. */
  frame(dt: number): void {
    const v = this.game.views.views[this.follow] ?? this.game.views.views[0];
    if (!v) return;
    this.cam.update(dt, v.x, v.holder.position.y, v.z, v.heading, Math.abs(v.racer.car.state.speed));
  }

  nextCam(): void { this.cam.mode = REPLAY_CAMS[(REPLAY_CAMS.indexOf(this.cam.mode) + 1) % REPLAY_CAMS.length]; this.cam.cut(); }
  nextCar(): void { this.follow = (this.follow + 1) % this.game.views.views.length; this.cam.cut(); }
  /** Name of the followed car's driver. */
  get followName(): string { return this.game.rm.racers[this.follow]?.name ?? ''; }

  /** Puts the player's own physics settings back. The caller shows the results again. */
  close(): void {
    applyPhysics(this.own, this.game.tuning);
  }

  /** The replay being watched (for clip export / sending it with feedback). */
  get source(): Replay { return this.rep; }
}
