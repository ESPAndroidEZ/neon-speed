import { generateRoads } from '../../src/world/roads/generate.ts';
import { generateFootprints } from '../../src/world/open/footprints.ts';
import { slitFiller } from '../../src/world/open/slitFill.ts';
import { RoamContact } from '../../src/physics/roamContact.ts';
import { SOLID_LIGHT, SOLID_POST, SOLID_STRIDE } from '../../src/physics/streetSolids.ts';
import { createRoadHit } from '../../src/world/roads/roadIndex.ts';
import { CarController } from '../../src/physics/carController.ts';
import { applyTuning, createDefaultTuning } from '../../src/physics/carTuning.ts';
import { CARS } from '../../src/data/cars.ts';
import { fillEnv, type PhysicsEnv } from '../../src/physics/weatherLevels.ts';
import type { Footprint } from '../../src/types/world.ts';

/* Street solids and slit fillers (2026-12-07): (1) driving along the kerb into a lamp post stops the car at the post,
   (2) a bin is rolled through with a little speed lost, (3) driving into a car-wide slit between two buildings gets in
   without the fillers and never with them. npx tsx tests/lab/roam-street.mts; reused by tests/roam-contact-check.mts. */
const env: PhysicsEnv = fillEnv({ name: 'CLEAR', grip: 1, fogDensity: 0, fogColor: 0, precipitation: 0, roadRoughness: 0, level: 'NORMAL', yawDampMul: 1, assistMul: 1, rearGripMul: 1, intensity: 1 }, 'CLEAR', 'NORMAL');
const gas = { throttle: 0.6, brake: 0, steer: 0, handbrake: false, nitro: false };
const inside = (f: Footprint, x: number, z: number, pad: number): boolean => {
  const fx = Math.sin(f.rot), fz = Math.cos(f.rot), dx = x - f.x, dz = z - f.z;
  return Math.abs(dx * fz - dz * fx) < f.hw + pad && Math.abs(dx * fx + dz * fz) < f.hd + pad;
};

export interface StreetStats { posts: number; postStops: number; postPassed: number; bins: number; binThrough: number; binKeep: number; slits: number; slitInRaw: number; slitInNow: number }

export function streetRuns(n = 12): StreetStats {
  const g = generateRoads(7), raw = generateFootprints(g, g.seed, false), fs = generateFootprints(g);
  const rc = new RoamContact(g, fs), d = rc.street.data, h = createRoadHit(), tu = applyTuning(createDefaultTuning(), CARS[0].tuning);
  const blocked = (x: number, z: number, tx: number, tz: number, len: number, self: number): boolean => { // anything but `self` in the car's corridor
    for (let i = 0; i < rc.street.n; i++) {
      if (i === self) continue;
      const dx = d[i * SOLID_STRIDE] - x, dz = d[i * SOLID_STRIDE + 1] - z, a = dx * tx + dz * tz;
      if (a > -4 && a < len && Math.abs(dx * tz - dz * tx) < 1.3 + Math.max(d[i * SOLID_STRIDE + 3], d[i * SOLID_STRIDE + 4])) return true;
    }
    for (let s = -3; s < len; s += 1) if (fs.some((f) => Math.abs(f.x - x) < 120 && Math.abs(f.z - z) < 120 && inside(f, x + tx * s, z + tz * s, 1.2))) return true;
    return false;
  };
  const run = (kind: number, secs: number, cb: (car: CarController, x: number, z: number, tx: number, tz: number) => void): number => {
    let tried = 0;
    for (let i = 0; i < rc.street.n && tried < n; i += 37) {
      if (d[i * SOLID_STRIDE + 5] !== kind) continue;
      const x = d[i * SOLID_STRIDE], z = d[i * SOLID_STRIDE + 1], r = rc.roads.nearest(x, z, h);
      if (r.edge < 0 || g.edges[r.edge].pts.length !== 4) continue; // a straight edge: its direction is the kerb
      const tx = r.tx, tz = r.tz, sx = x - tx * 14, sz = z - tz * 14;
      if (blocked(sx, sz, tx, tz, 24, i)) continue;
      tried++;
      const car = new CarController(tu);
      car.reset(sx, sz, Math.atan2(tx, tz));
      car.nudge(0, 0, tx * 8, tz * 8, 0);
      rc.bin = -1;
      for (let s = 0; s < secs * 60; s++) {
        car.step(1 / 60, gas, env);
        const was = rc.bin, v = car.state.speed;
        rc.update(car);
        if (was < 0 && rc.bin >= 0) knock = Math.min(knock, car.state.speed / v);
      }
      cb(car, x, z, tx, tz);
    }
    return tried;
  };
  let postStops = 0, postPassed = 0, binThrough = 0, knock = 1;
  const posts = run(SOLID_POST, 3, (car, x, z, tx, tz) => {
    const a = (car.state.position.x - x) * tx + (car.state.position.z - z) * tz;
    if (a > 0) postPassed++; else if (a > -4) postStops++;
  });
  const bins = run(SOLID_LIGHT, 2.5, (car, x, z, tx, tz) => {
    const a = (car.state.position.x - x) * tx + (car.state.position.z - z) * tz;
    if (a > 3) binThrough++;
  });
  const binKeep = knock; // speed kept at the worst knock (after / before that step)
  // slits: from 4 m outside a mouth, along the slit, toward its middle
  let slits = 0, slitInRaw = 0, slitInNow = 0;
  const rawRc = new RoamContact(g, raw);
  for (let i = 0; i < raw.length && slits < n * 2; i += 3) for (let j = i + 1; j < raw.length && slits < n * 2; j++) {
    const p = raw[i], q = raw[j];
    if (Math.abs(p.x - q.x) > 90 || Math.abs(p.z - q.z) > 90) continue;
    const f = slitFiller(p, q);
    if (!f || f.hw * 2 < 2.6) continue; // a slit at least 2.6 m wide: the car fits in straight
    const vx = Math.sin(f.rot), vz = Math.cos(f.rot);
    for (const side of [1, -1]) {
      const sx = f.x + vx * side * (f.hd + 4), sz = f.z + vz * side * (f.hd + 4);
      if (raw.some((b) => Math.abs(b.x - sx) < 120 && Math.abs(b.z - sz) < 120 && inside(b, sx, sz, 2.5))) continue;
      slits++;
      for (const [c, k] of [[rawRc, 0], [rc, 1]] as const) {
        const car = new CarController(tu);
        car.reset(sx, sz, Math.atan2(-vx * side, -vz * side));
        car.nudge(0, 0, -vx * side * 6, -vz * side * 6, 0);
        let got = false;
        for (let s = 0; s < 180; s++) { car.step(1 / 60, gas, env); c.update(car); if (Math.hypot(car.state.position.x - f.x, car.state.position.z - f.z) < f.hd * 0.5 + 1) got = true; }
        if (got) { if (k === 0) slitInRaw++; else slitInNow++; }
      }
      break;
    }
  }
  return { posts, postStops, postPassed, bins, binThrough, binKeep, slits, slitInRaw, slitInNow };
}

if (process.argv[1]?.endsWith('roam-street.mts')) console.log(streetRuns());
