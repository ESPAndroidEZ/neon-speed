import { HighlightScan, MOMENT, MomentProbe } from '../src/core/highlights.ts';

let failed = 0;
const check = (n: string, ok: boolean, i: string): void => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  (${i})`); };

// a 3-minute race: a quiet start, a busy stretch at 100-112 s, a single nitro at 150 s
const N = 180 * 60, s = new HighlightScan(N);
s.add(20 * 60, 'nitro');
for (const t of [100, 103, 104, 108, 111]) s.add(t * 60, t % 2 ? 'overtake' : 'nearMiss');
s.add(150 * 60, 'nitro');
const b = s.best(15, N);
check('the reel covers the busy stretch, with 1 s of run-up', b.start / 60 >= 96 && b.start / 60 <= 100 && b.start / 60 + 15 >= 111, `starts at ${(b.start / 60).toFixed(0)} s, score ${b.score}`);
check('the window never runs past the end of the race', (() => { const e = new HighlightScan(N); e.add(N - 30, 'finish'); const x = e.best(15, N); return x.start + 15 * 60 <= N; })(), '');
check('a race shorter than the reel starts at 0', new HighlightScan(600).best(15, 600).start === 0, '');
check('an overtake outweighs a nitro press', MOMENT.overtake > MOMENT.nitro && MOMENT.nearMiss > MOMENT.nitro, '');

// the probe turns state changes into moments
const p = new MomentProbe(), q = new HighlightScan(600);
p.step(q, 0, 4, 0, null, 0, 0, false, 0, false); // first call only remembers
p.step(q, 1, 3, 0, null, 0, 0, false, 0, false); // P4 -> P3
p.step(q, 2, 3, 1, 'NEAR MISS', 0, 0, true, 0, false); // near miss + nitro on
p.step(q, 3, 3, 1, 'NEAR MISS', 1, 2500, true, 5, false); // a 2,500 drift banked + a crash
p.step(q, 4, 3, 1, 'NEAR MISS', 1, 2500, true, 5, false); // the same crash still in contact: once
p.step(q, 5, 3, 1, 'NEAR MISS', 1, 2500, false, 0, true); // finish
check('probe: overtake, near miss, nitro, drift, one crash, finish', q.counts.overtake === 1 && q.counts.nearMiss === 1 && q.counts.nitro === 1 && q.counts.crash === 1 && q.counts.finish === 1, JSON.stringify(q.counts));
check('probe: the drift counts by its size (2.5k points)', Math.abs(q.bins[0] - (MOMENT.overtake + MOMENT.nearMiss + MOMENT.nitro + MOMENT.driftPerK * 2.5 + MOMENT.crash * 1.25 + MOMENT.finish)) < 1e-6, q.bins[0].toFixed(2));
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
