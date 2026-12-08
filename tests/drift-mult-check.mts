import { DriftScorer, DRIFT_STEPS, driftMult } from '../src/physics/driftScorer.ts';
import { DRIFT_LABELS, driftLabel } from '../src/ui/driftHud.ts';
import { findTrackDef } from '../src/data/tracks/index.ts';
import { EVENTS_5 } from '../src/data/story5.ts';
import type { Drivetrain } from '../src/physics/drivetrain.ts';
/* Drift multiplier and labels: npx tsx tests/drift-mult-check.mts */
let failed = 0;
const check = (n: string, ok: boolean, d = ''): void => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); if (!ok) failed++; };
const dtn = { addNitro: (): void => undefined } as unknown as Drivetrain;
const D = 1 / 60;
/** Drift at 20 m/s and 0.5 rad for `secs`, then drive straight long enough to bank. */
function drift(s: DriftScorer, secs: number, calm = 1): void {
  for (let i = 0; i < secs * 60; i++) s.update(D, 20, 0.5, dtn, 0);
  for (let i = 0; i < calm * 60; i++) s.update(D, 20, 0, dtn, 0);
}

check('steps rise: x2..x5 at increasing raw points', DRIFT_STEPS.length === 4 && DRIFT_STEPS.every((v, i) => i === 0 || v > DRIFT_STEPS[i - 1]));
check('multiplier per step', driftMult(0) === 1 && driftMult(DRIFT_STEPS[0] - 1) === 1 && driftMult(DRIFT_STEPS[0]) === 2 && driftMult(DRIFT_STEPS[1]) === 3 && driftMult(DRIFT_STEPS[2]) === 4 && driftMult(DRIFT_STEPS[3]) === 5 && driftMult(1e9) === 5);

const s = new DriftScorer();
drift(s, 0.5);
check('a short drift banks at x1', s.seq === 1 && s.mult === 1 && s.bank > 0 && Math.abs(s.bank - s.last) < 1e-6, s.bank.toFixed(0));
const short = s.bank;
drift(s, 6, 0);
check('a long drift climbs the multiplier while it runs', s.mult >= 3 && s.live === s.chain * s.mult, `x${s.mult}`);
const raw = s.chain, m = s.mult;
for (let i = 0; i < 60; i++) s.update(D, 20, 0, dtn, 0);
check('it banks raw x multiplier, back to x1', s.seq === 2 && Math.abs(s.last - raw * m) < 1e-6 && Math.abs(s.bank - short - raw * m) < 1e-6 && s.mult === 1 && s.chain === 0);
check('best single drift is kept', s.best === s.last && s.best > short);

drift(s, 6, 0);
const before = s.bank;
s.breakChain();
check('a wall hit loses the open chain and drops to x1', s.chain === 0 && s.mult === 1 && s.lost === 1 && s.bank === before);
s.breakChain();
check('a hit with no chain is not a lost drift', s.lost === 1);

drift(s, 3, 0);
const snap = JSON.parse(JSON.stringify(s.snapshot()));
const r = new DriftScorer();
r.restore(snap);
check('snapshot keeps multiplier, best and counters', r.mult === s.mult && r.best === s.best && r.seq === s.seq && r.lost === s.lost && r.chain === s.chain && r.bank === s.bank);
for (let i = 0; i < 90; i++) { s.update(D, 20, i < 30 ? 0.5 : 0, dtn, 0); r.update(D, 20, i < 30 ? 0.5 : 0, dtn, 0); }
check('a restored scorer runs identically', r.bank === s.bank && r.seq === s.seq && r.best === s.best);
const old = new DriftScorer();
old.best = 999; old.mult = 4;
old.restore({ drifting: false, chain: 10, bank: 50, chainTime: 1, calm: 0 });
check('an old save without the new fields starts at x1 with no best', old.mult === 1 && old.best === 0 && old.seq === 0 && old.chain === 10 && old.bank === 50);

check('labels rise and are ours', DRIFT_LABELS.every((l, i) => i === 0 || l[0] > DRIFT_LABELS[i - 1][0]) && driftLabel(DRIFT_LABELS[0][0] - 1) === -1 && driftLabel(DRIFT_LABELS[0][0]) === 0 && driftLabel(1e9) === DRIFT_LABELS.length - 1);
check('Drift Ring (rebuilt course 2026-12-08) target 6,000 = just above the best bot run, Chapter 5 uses the same', findTrackDef('drift-ring').driftTarget === 6000 && EVENTS_5.some((e) => e.trackId === 'drift-ring' && e.driftTarget === 6000));
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
