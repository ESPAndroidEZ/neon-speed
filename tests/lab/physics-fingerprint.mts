// Prints a hash of a deterministic 60 s race (player handbrake drifts, nitro, 3 AI, rain), for both handling models:
// run it before and after a refactor of locked physics; equal hashes = bit-identical behaviour.
// Usage: npx tsx tests/lab/physics-fingerprint.mts
import { createHash } from 'node:crypto';
import { RaceManager } from '../../src/core/raceManager.ts';
import { buildField } from '../../src/data/rivals.ts';
import { CARS } from '../../src/data/cars.ts';
import { applyTuning, createDefaultTuning } from '../../src/physics/carTuning.ts';
import { SurfaceMap } from '../../src/physics/surfaces.ts';
import { fillEnv, envFor } from '../../src/physics/weatherLevels.ts';
import { HANDLING } from '../../src/physics/assists.ts';
import { createNeutralInput } from '../../src/types/game.ts';
import { createKestrelBay } from '../../src/world/kestrelBay.ts';
import { layoutProps } from '../../src/world/propsLayout.ts';

const out: string[] = [];
for (const model of ['legacy', 'v2'] as const) {
  HANDLING.model = model;
  const track = createKestrelBay(), surf = new SurfaceMap(track), rm = new RaceManager(track, 3, layoutProps(track).obstacles, surf);
  for (const f of buildField(['jinx', 'vex', 'lola'])) rm.addRacer(f.agent.id, f.agent.name, applyTuning(createDefaultTuning(), f.car.tuning), f.agent);
  rm.addRacer('you', 'You', applyTuning(createDefaultTuning(), CARS.find((c) => c.id === 'supra')!.tuning), null, true);
  rm.place(99);
  rm.begin();
  const inp = createNeutralInput(), env = envFor('RAIN', 'AGGRESSIVE', 1);
  for (let k = 0; k < 3600; k++) {
    surf.setConditions('RAIN', 'AGGRESSIVE', 1);
    inp.throttle = k % 300 < 230 ? 1 : 0.3;
    inp.steer = k % 200 > 120 ? 0.8 : Math.sin(k / 70) * 0.2;
    inp.handbrake = k % 200 > 120 && k % 200 < 150;
    inp.nitro = k % 500 > 420;
    rm.step(1 / 60, inp, fillEnv(env, 'RAIN', 'AGGRESSIVE', 1));
  }
  out.push(`${model} ${createHash('sha256').update(JSON.stringify(rm.snapshot())).digest('hex').slice(0, 16)}`);
}
console.log(out.join('  '));
