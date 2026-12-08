// Re-runs a Neon Speed replay in Node, exactly as the game did (deterministic physics + the player's logged inputs).
// For bug reports: players can attach their last race to the feedback form; fetch it with scripts/fetch-replay.sh <id>.
// Usage: npx tsx scripts/replay-run.mts <replay.json | replay.json.gz> [--every 5] [--at 42.5]
//   --every s  print the player's state every s seconds (default 10)      --at s  dump the full race state at s seconds
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { RaceManager } from '../src/core/raceManager.ts';
import { fromReplayFile } from '../src/core/replayFile.ts';
import { aiTuning, fromSpec, buildField, type FieldSpec } from '../src/data/rivals.ts';
import { buildTrack, findTrackDef } from '../src/data/tracks/index.ts';
import '../src/game/cityRaces.ts'; // city circuit ids resolve through it
import { replayTick, type TickHost } from '../src/game/raceTick.ts';
import { applyPhysics, type ReplayPhysics } from '../src/game/replayRec.ts';
import { AI_SETTING, type Difficulty } from '../src/physics/aiDifficulty.ts';
import { createDefaultTuning, type CarTuning } from '../src/physics/carTuning.ts';
import { SurfaceMap } from '../src/physics/surfaces.ts';
import { fillEnv, type PhysicsLevel } from '../src/physics/weatherLevels.ts';
import { createNeutralInput, type Weather } from '../src/types/game.ts';
import { layoutProps } from '../src/world/propsLayout.ts';

type Loaded = NonNullable<ReturnType<typeof fromReplayFile>>;

/** The race rebuilt like Game.startRace + restoreGame (player first, then the exact rivals), ready to step. */
export function rebuild(r: Loaded): TickHost & { tuning: CarTuning } {
  const s = r.start.setup, def = findTrackDef(s.trackId ?? 'kestrel'), track = buildTrack(def);
  const surfaces = new SurfaceMap(track);
  const rm = new RaceManager(track, s.laps, layoutProps(track, 17, def.propsDensity).obstacles, surfaces, s.knockout === true);
  const tuning = createDefaultTuning();
  applyPhysics(r.physics as unknown as ReplayPhysics, tuning);
  rm.addRacer('player', 'You', tuning, null, true);
  const field = s.field ? s.field.map((f) => fromSpec(f as FieldSpec)) : buildField(s.rivalIds, s.skillScale, s.wet, (s.level as Difficulty | undefined) ?? AI_SETTING.level);
  field.forEach((a, i) => rm.addRacer(`ai${i}`, a.agent.name, aiTuning(a.car, a.upgrades), a.agent));
  surfaces.reseed(r.start.surfaceSeed);
  rm.restore(r.start.race as Parameters<RaceManager['restore']>[0]);
  const h = {
    rm, surfaces, tuning, onWeatherChange: null,
    weather: r.start.weather as Weather, weatherIntensity: r.start.weatherIntensity, physicsLevel: r.start.physicsLevel as PhysicsLevel,
    plan: s.weatherChange && rm.raceTime < s.weatherChange.at ? { at: s.weatherChange.at, to: s.weatherChange.to as Weather } : null,
    setWeather(w: Weather) { h.weather = w; h.weatherIntensity = w === 'CLEAR' ? 1 : 0.2; surfaces.setConditions(w, h.physicsLevel, h.weatherIntensity); },
  };
  return h;
}

/** Steps the whole log; `each(step)` sees the race after every step. */
export function runReplay(r: Loaded, each?: (h: TickHost, k: number) => void): TickHost {
  const h = rebuild(r), inp = createNeutralInput();
  const env = fillEnv({ name: 'CLEAR', grip: 1, fogDensity: 0, fogColor: 0, precipitation: 0, roadRoughness: 0, level: 'AGGRESSIVE', yawDampMul: 1, assistMul: 1, rearGripMul: 1, intensity: 1 }, 'CLEAR', 'AGGRESSIVE');
  for (let k = 0; k < r.log.length; k++) { replayTick(h, r.log, k, inp, env); each?.(h, k); }
  return h;
}

export function loadReplay(path: string): Loaded | null {
  const buf = readFileSync(path);
  const text = buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf).toString('utf8') : buf.toString('utf8');
  return fromReplayFile(JSON.parse(text));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2];
  const arg = (n: string, d: number): number => { const i = process.argv.indexOf(n); return i > 0 ? Number(process.argv[i + 1]) : d; };
  const r = file ? loadReplay(file) : null;
  if (!r) { console.error('usage: npx tsx scripts/replay-run.mts <replay.json[.gz]> [--every 5] [--at 42.5]   (file missing or not a valid replay)'); process.exit(1); }
  const s = r.start.setup, every = Math.max(1, Math.round(arg('--every', 10) * 60)), at = Math.round(arg('--at', -1) * 60);
  console.log(`track ${s.trackId ?? 'kestrel'} · car ${s.carId} · ${s.laps} laps · ${r.start.weather} (${r.start.physicsLevel}) · rivals ${(s.field ?? []).map((f) => `${f.name}/${f.carId}`).join(', ') || s.rivalIds.join(', ')} · ${(r.log.length / 60).toFixed(1)} s from race time ${(r.start.race as { raceTime: number }).raceTime.toFixed(1)}`);
  const h = runReplay(r, (x, k) => {
    const p = x.rm.player, st = p.car.state;
    if (k % every === 0) console.log(`${(x.rm.raceTime).toFixed(1).padStart(6)} s  P${x.rm.positionOf(p)}  lap ${p.laps.laps + 1}  ${(st.speed * 3.6).toFixed(0).padStart(3)} km/h  x ${st.position.x.toFixed(1)} z ${st.position.z.toFixed(1)}  slip ${st.slipAngle.toFixed(2)}  impact ${p.contact.impact.toFixed(1)}`);
    if (k === at) console.log(JSON.stringify(x.rm.snapshot(), null, 1));
  });
  if (process.argv.includes('--json-end')) { const st = h.rm.player.car.state; console.log(JSON.stringify({ x: st.position.x, z: st.position.z, steps: r.log.length })); }
  console.log(h.rm.result ? `finish: ${h.rm.result.racers.map((x) => `P${x.position} ${x.isPlayer ? 'You' : x.name} ${x.time?.toFixed(2) ?? 'DNF'}`).join(' · ')}` : `not finished (phase ${h.rm.phase})`);
}
