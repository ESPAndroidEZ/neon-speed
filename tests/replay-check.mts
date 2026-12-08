import { gzipSync } from 'node:zlib';
import { RaceManager } from '../src/core/raceManager.ts';
import { InputLog, STEP_BYTES } from '../src/core/replayLog.ts';
import { buildField } from '../src/data/rivals.ts';
import { CARS } from '../src/data/cars.ts';
import { raceTick, replayTick, resetPlayer, type TickHost } from '../src/game/raceTick.ts';
import { applyPhysics, capturePhysics } from '../src/game/replayRec.ts';
import { DRIVING } from '../src/physics/assists.ts';
import { createAIRacer } from '../src/physics/aiRacers.ts';
import { applyTuning, createDefaultTuning, type CarTuning } from '../src/physics/carTuning.ts';
import { SurfaceMap } from '../src/physics/surfaces.ts';
import { fillEnv, type PhysicsEnv, type PhysicsLevel } from '../src/physics/weatherLevels.ts';
import { createNeutralInput, type Weather } from '../src/types/game.ts';
import { createKestrelBay } from '../src/world/kestrelBay.ts';
import { layoutProps } from '../src/world/propsLayout.ts';

let failed = 0;
const check = (n: string, ok: boolean, i: string): void => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  (${i})`);
};
const D = 1 / 60;
const track = createKestrelBay();
const props = layoutProps(track);

/** A Node stand-in for Game: the same fields raceTick reads, the same setWeather rule (rain/snow build up again). */
class Host implements TickHost {
  rm: RaceManager;
  weather: Weather = 'RAIN';
  weatherIntensity = 0.25;
  physicsLevel: PhysicsLevel = 'AGGRESSIVE';
  plan: { at: number; to: Weather } | null = { at: 40, to: 'SNOW' }; // a weather change mid-race
  readonly surfaces: SurfaceMap;
  onWeatherChange: ((w: Weather) => void) | null = null;
  readonly tuning: CarTuning;
  constructor() {
    this.surfaces = new SurfaceMap(track);
    this.rm = new RaceManager(track, 2, props.obstacles, this.surfaces);
    for (const f of buildField(['jinx', 'dante', 'vex'])) this.rm.addRacer(f.agent.id, f.agent.name, applyTuning(createDefaultTuning(), f.car.tuning), f.agent);
    this.tuning = applyTuning(createDefaultTuning(), CARS.find((c) => c.id === 'evo')!.tuning);
    this.rm.addRacer('you', 'You', this.tuning, null, true);
  }
  setWeather(w: Weather): void {
    this.weather = w;
    this.weatherIntensity = w === 'CLEAR' ? 1 : 0.2;
    this.surfaces.setConditions(w, this.physicsLevel, this.weatherIntensity);
  }
}
const blank = (): PhysicsEnv => fillEnv({ name: 'CLEAR', grip: 1, fogDensity: 0, fogColor: 0, precipitation: 0, roadRoughness: 0, level: 'AGGRESSIVE', yawDampMul: 1, assistMul: 1, rearGripMul: 1, intensity: 1 }, 'CLEAR', 'AGGRESSIVE');
const print = (h: Host): string => JSON.stringify(h.rm.snapshot());

// ---- live race: an AI drives the "player" (realistic input), one R reset, recorded through raceTick
const live = new Host();
live.rm.place(777);
live.rm.begin();
const start = { race: JSON.parse(JSON.stringify(live.rm.snapshot())), seed: live.surfaces.seed, weather: live.weather, intensity: live.weatherIntensity, plan: live.plan && { ...live.plan } };
const physics = JSON.parse(JSON.stringify(capturePhysics(live.tuning)));
const driver = createAIRacer('you-bot', 'Bot', 0.92);
const log = new InputLog(600); // small on purpose: exercises grow()
const inp = createNeutralInput(), env = blank();
const RESET_AT = 2400;
let k = 0, after = -1;
const t0 = performance.now();
for (; k < 60 * 300 && after !== 0; k++) {
  if (k === RESET_AT) { resetPlayer(live.rm); log.markReset(); }
  Object.assign(inp, driver.decide(D, live.rm.player.car.state, live.rm.view));
  raceTick(live, D, inp, env, log);
  if (live.rm.phase === 'FINISHED' && after < 0) after = 180; // and 3 s of coasting after the flag
  if (after > 0) after--;
}
const liveMs = performance.now() - t0;
const want = print(live), wantResult = JSON.stringify(live.rm.result);
check('the live race finished, through a weather change and an R reset', live.rm.phase === 'FINISHED' && live.weather === 'SNOW' && log.flg.some((f) => (f & 16) !== 0), `${(k / 60).toFixed(0)} s, ${live.rm.player.lapTimes.length} laps, weather now ${live.weather}`);

// ---- serialise exactly as a file / upload would, then replay on a fresh race
const bytes = log.toBytes();
const back = InputLog.fromBytes(new Uint8Array(bytes))!;
check('the log round-trips through bytes', !!back && back.length === log.length && back.toBytes().every((b, i) => b === bytes[i]), `${back?.length} steps`);
check('a truncated or junk log is refused (never throws)', InputLog.fromBytes(bytes.subarray(0, 50)) === null && InputLog.fromBytes(new Uint8Array(2)) === null, '');

const replay = (head: typeof physics | null): Host => {
  const h = new Host();
  if (head) applyPhysics(head, h.tuning);
  h.surfaces.reseed(start.seed);
  h.rm.restore(JSON.parse(JSON.stringify(start.race)));
  h.weather = start.weather; h.weatherIntensity = start.intensity; h.plan = start.plan && { ...start.plan };
  const i2 = createNeutralInput(), e2 = blank();
  for (let s = 0; s < back.length; s++) replayTick(h, back, s, i2, e2);
  return h;
};
const t1 = performance.now();
const r = replay(physics);
const repMs = performance.now() - t1;
if (process.env.DIFF) { const a = JSON.parse(want), b = JSON.parse(print(r)); const walk = (x: unknown, y: unknown, p: string): void => { if (JSON.stringify(x) === JSON.stringify(y)) return; if (x && y && typeof x === "object") { for (const key of new Set([...Object.keys(x as object), ...Object.keys(y as object)])) walk((x as Record<string, unknown>)[key], (y as Record<string, unknown>)[key], p + "." + key); } else console.log("DIFF", p, JSON.stringify(x)?.slice(0, 80), "vs", JSON.stringify(y)?.slice(0, 80)); }; walk(a, b, ""); }
check('REPLAY == LIVE: final state of every racer identical (positions, laps, nitro, drift, AI)', print(r) === want, '');
check('replay result (finish order and times) identical', JSON.stringify(r.rm.result) === wantResult, (r.rm.result?.order ?? []).map((x: { name: string }) => x.name).join(' > '));

// the physics header matters: replaying with another assist level must NOT match (proves it is captured, not luck)
const keep = { ...DRIVING };
DRIVING.level = DRIVING.level === 'PRO' ? 'BEGINNER' : 'PRO';
const wrong = replay(null);
check('without the physics header (different assist) the replay diverges', print(wrong) !== want, '');
check('with the header, the recorded assist is restored over the current one', (applyPhysics(physics, wrong.tuning), DRIVING.level === keep.level), DRIVING.level);
Object.assign(DRIVING, keep);

const gz = gzipSync(bytes).length, mins = log.length / 3600;
check('replay size per race is small (gzip < 60 KB per minute)', gz / mins < 60_000, `${log.length} steps, raw ${(bytes.length / 1024).toFixed(0)} KB (${STEP_BYTES} B/step), gzip ${(gz / 1024).toFixed(0)} KB = ${(gz / 1024 / mins).toFixed(1)} KB/min, start snapshot ${(JSON.stringify(start).length / 1024).toFixed(0)} KB`);
check('re-simulation is fast enough to seek (whole race in < 4 s)', repMs < 4000, `live ${liveMs.toFixed(0)} ms, replay ${repMs.toFixed(0)} ms for ${(k / 60).toFixed(0)} s of racing`);
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
