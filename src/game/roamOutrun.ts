import type { Game } from './game';
import type { SaveStore } from '../core/save';
import type { Hud } from '../ui/hud';
import type { Racer } from '../core/raceManager';
import type { FieldEntry } from '../data/rivals';
import { aiTuning } from '../data/rivals';
import { CHALLENGERS, FLOW_HOOK, type RoamFlow } from './roamFlow';
import { RoamContact } from '../physics/roamContact';
import type { CarController } from '../physics/carController';
import { CityDriver, nearestIndex, progressIndex, type CityPath } from '../physics/cityDriver';
import { resolveCarPair } from '../physics/carCollision';
import { fillEnv, type PhysicsEnv } from '../physics/weatherLevels';
import { chasePath, roamPath } from './outrunPlan';
import { outrunHud } from '../ui/outrunHud';
import { roamToast } from '../ui/roamToast';
import { t } from '../i18n';

/**
 * Outrun rules (inspired by the free-form chases in docs/nfsu2-mechanics.md section 6, our own numbers): no route, no finish.
 * Whoever leads by `gap` metres wins; the lead swaps when the chaser passes; after `overtime` s the leader wins.
 * Arrow to the rival when behind by more than `arrow` m.
 */
export const OUTRUN = { gap: 350, arrow: 60, count: 3, cash: 1500, rep: 40, overtime: 300, replan: 1.5 } as const;
/** Progress only counts within this distance (m) of the route; a shortcut through the same streets is fine. */
const OFF_ROUTE = 45;
const GRIP: Record<string, number> = { CLEAR: 1, RAIN: 0.72, SNOW: 0.63 };

interface Run { racer: Racer; drv: CityDriver; path: CityPath; contact: RoamContact; pIdx: number; t: number; go: boolean; name: string; id: string; beat: number; lead: 'rival' | 'player'; plan: number; seed: number; flow: RoamFlow }

/**
 * The in-city outrun (Underground round): a challenger leaves traffic and runs anywhere through open districts; you
 * chase, pass to take the lead, then pull away. The rival is a real car (its own CarController, a RoamContact for the city, a racer view), steered
 * by physics/cityDriver; catch-up only changes its target speed, at most +-9 %. Installed by game/flowLaunch.
 */
export function installOutrun(d: { game: Game; store: SaveStore; hud: Hud; goTo: (x: number, z: number) => void }): { start(rival: FieldEntry, slot: number, x: number, z: number): void } {
  const { game, store, hud } = d;
  const ui = outrunHud();
  const env: PhysicsEnv = fillEnv({ name: 'CLEAR', grip: 1, fogDensity: 0, fogColor: 0, precipitation: 0, roadRoughness: 0, level: 'NORMAL', yawDampMul: 1, assistMul: 1, rearGripMul: 1, intensity: 1 }, 'CLEAR', 'NORMAL');
  let pending: { rival: FieldEntry; slot: number; x: number; z: number } | null = null, run: Run | null = null, contact: RoamContact | null = null, contactFor: RoamFlow | null = null;

  const end = (won: boolean | null): void => {
    if (!run) return;
    const r = run;
    run = null;
    const i = game.rm.racers.indexOf(r.racer);
    if (i >= 0) game.rm.racers.splice(i, 1);
    game.views.remove(r.racer);
    ui.hide();
    if (won === null) return;
    if (won && store.claimRace(r.id)) { store.data.cash += OUTRUN.cash; store.addRep(OUTRUN.rep); store.commit(); }
    roamToast(won ? t('run.won', { name: r.name, cash: OUTRUN.cash.toLocaleString() }) : t('run.lost', { name: r.name }), won ? '#3ddc97' : '#ff5470', 4500);
  };

  const grip = (): number => GRIP[game.weather] ?? 1;
  /** The rival's next way: away through the city while it leads, toward the player while it chases. */
  const replan = (r: Run, car: CarController): void => {
    const rc = r.racer.car.state, pp = car.state.position, f = r.flow;
    const path = r.lead === 'rival' ? roamPath(f.g, rc.position.x, rc.position.z, rc.heading, (dd) => f.open(dd), ++r.seed, grip()) : chasePath(f.g, rc.position.x, rc.position.z, pp.x, pp.z, grip());
    r.plan = OUTRUN.replan;
    if (!path) return;
    r.path = path; r.drv = new CityDriver(path); r.drv.idx = progressIndex(path, rc.position.x, rc.position.z, 0); r.pIdx = nearestIndex(path, pp.x, pp.z);
  };

  const begin = (p: NonNullable<typeof pending>, flow: RoamFlow): void => {
    const h0 = flow.traffic?.h[CHALLENGERS[p.slot]] ?? 0, path = roamPath(flow.g, p.x, p.z, h0, (dd) => flow.open(dd), p.slot, grip());
    if (!path) { roamToast(t('ch.none')); return; }
    if (contactFor !== flow) { contact = new RoamContact(flow.g, flow.fs); contactFor = flow; } // the hash over the buildings is built once per city
    const c = contact as RoamContact;
    c.traffic = flow.traffic;
    const racer = game.rm.addRacer('rival', p.rival.agent.name, aiTuning(p.rival.car, p.rival.upgrades), null, false);
    game.views.add(racer, p.rival.car, p.rival.paint, p.rival.glow);
    flow.traffic?.release(CHALLENGERS[p.slot]); // the challenger leaves the traffic: the rival car takes its place
    const i0 = progressIndex(path, p.x, p.z, 0), drv = new CityDriver(path);
    drv.idx = i0;
    const j = Math.min(path.s.length - 1, i0 + 2);
    racer.car.reset(path.x[i0], path.z[i0], Math.atan2(path.x[j] - path.x[i0], path.z[j] - path.z[i0]));
    run = { racer, drv, path, contact: c, pIdx: 0, t: 0, go: false, name: p.rival.agent.name, id: `run:${Date.now().toString(36)}`, beat: OUTRUN.count + 1, lead: 'rival', plan: OUTRUN.replan, seed: p.slot, flow };
    ui.show(run.name);
  };

  FLOW_HOOK.tick = (car: CarController, dt: number, flow: RoamFlow): boolean => {
    if (pending) { const p = pending; pending = null; begin(p, flow); }
    const r = run;
    if (!r) return false;
    const rc = r.racer.car, inp = r.racer.input;
    r.t += dt;
    fillEnv(env, game.weather, game.physicsLevel, 1);
    if (!r.go) {
      const left = Math.ceil(OUTRUN.count - r.t);
      if (left < r.beat) { r.beat = left; hud.popUp(left > 0 ? String(left) : t('run.go'), left > 0 ? '#ffd27d' : '#3ddc97'); }
      inp.throttle = 0; inp.brake = 0; inp.steer = 0; inp.nitro = false; inp.handbrake = true; // held at the line (the brake pedal at a standstill is reverse)
      if (r.t >= OUTRUN.count) r.go = true;
    } else r.drv.drive(rc, inp);
    rc.step(dt, inp, env);
    r.contact.update(rc);
    r.racer.contact.pitch = r.contact.pitch;
    resolveCarPair(car, rc);
    const pp = car.state.position, rp = rc.state.position, apart = Math.hypot(pp.x - rp.x, pp.z - rp.z);
    let gap: number;
    if (r.lead === 'rival') { // the player chases along the rival's way (off it: the straight distance)
      let pi = progressIndex(r.path, pp.x, pp.z, r.pIdx);
      if ((r.path.x[pi] - pp.x) ** 2 + (r.path.z[pi] - pp.z) ** 2 > 3600) pi = nearestIndex(r.path, pp.x, pp.z);
      const on = (r.path.x[pi] - pp.x) ** 2 + (r.path.z[pi] - pp.z) ** 2 < OFF_ROUTE * OFF_ROUTE;
      if (on) r.pIdx = pi;
      gap = on ? Math.max(apart, r.drv.distance - r.path.s[r.pIdx]) : apart;
      if (r.go && on && r.path.s[r.pIdx] > r.drv.distance + 4 && apart < 30) { r.lead = 'player'; hud.popUp(t('run.youLead'), '#3ddc97'); replan(r, car); }
      else if (r.drv.distance > r.path.length - 150) replan(r, car); // keep running: a new way before this one ends
    } else { // the rival chases the player: re-planned toward them; it takes the lead back by getting past
      r.plan -= dt;
      if (r.plan <= 0 || r.drv.distance > r.path.length - 10) replan(r, car);
      gap = Math.max(apart, r.path.length - r.drv.distance);
      const fx = Math.sin(car.state.heading), fz = Math.cos(car.state.heading);
      if (apart < 14 && (rp.x - pp.x) * fx + (rp.z - pp.z) * fz > 4) { r.lead = 'rival'; hud.popUp(t('run.theyLead'), '#ff5470'); replan(r, car); }
    }
    const lead = r.lead === 'player' ? gap : -gap;
    r.drv.pace = 1 + Math.max(-0.09, Math.min(0.09, lead / 2000)); // catch-up: a target-speed change only, capped like the race AI
    const behind = r.lead === 'rival' && gap > OUTRUN.arrow ? Math.atan2(rp.x - pp.x, rp.z - pp.z) - car.state.heading : null;
    ui.update(r.lead === 'player', lead, OUTRUN.gap, behind);
    if (!r.go) return true;
    if (lead >= OUTRUN.gap || (r.t > OUTRUN.overtime && r.lead === 'player')) end(true);
    else if (-lead >= OUTRUN.gap || r.t > OUTRUN.overtime) end(false);
    return true;
  };

  // left Free Drive mid-race: drop it (the views are cleared when the next mode starts)
  window.setInterval(() => { if (run && game.state !== 'FREEROAM') { run = null; ui.hide(); } }, 500);

  return {
    start: (rival, slot, x, z) => { if (!run && !pending) pending = { rival, slot, x, z }; },
  };
}
