import { runLaps } from './laps.mts';
import type { CarController } from '../../src/physics/carController.ts';
import type { Weather } from '../../src/types/game.ts';
/* Drift points per map, bot and car, plus single-drift sizes (banked value per drift). npx tsx tests/lab/drift-mult.mts [map] */
const MAPS: [string, Weather, number][] = [['drift-ring', 'CLEAR', 3], ['serpent-drift', 'RAIN', 3], ['maze-drift', 'RAIN', 3], ['kestrel', 'SNOW', 3]];
const only = process.argv[2];
const all: number[] = [];
for (const [track, weather, laps] of MAPS) {
  if (only && track !== only) continue;
  const rows: string[] = [];
  let sum = 0, n = 0;
  for (const car of ['civic', '350z', 'rx7', 'supra']) for (const bot of ['clean', 'keyboard', 'clumsy'] as const) {
    let prevBank = 0;
    const sizes: number[] = [];
    const probe = (c: CarController): void => {
      const d = c.drift;
      if (d.bank !== prevBank) { sizes.push(d.bank - prevBank); prevBank = d.bank; }
    };
    const r = runLaps({ car, track, weather, bot, laps, probe });
    sizes.sort((a, b) => b - a);
    all.push(...sizes);
    sum += r.driftPts; n++;
    rows.push(`${car}/${bot}: ${Math.round(r.driftPts)} (${sizes.length} drifts, top ${sizes.slice(0, 3).map(Math.round).join('/')})`);
  }
  console.log(`${track} ${weather} mean ${Math.round(sum / n)}\n  ` + rows.join('\n  '));
}
all.sort((a, b) => a - b);
const q = (p: number): number => Math.round(all[Math.floor(all.length * p)] ?? 0);
console.log(`single drifts: n ${all.length} p50 ${q(0.5)} p75 ${q(0.75)} p90 ${q(0.9)} p97 ${q(0.97)} max ${q(0.999)}`);
