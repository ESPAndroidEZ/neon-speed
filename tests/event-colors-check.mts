/* Free Drive event colours (core/eventColors) and minimap rim pointers (core/mapEdge). */
import { EVENT_HEX, EVENT_CSS, EDGE_KIND, RACE_MARK, type MarkerKind } from '../src/core/eventColors.ts';
import { edgeDir, EdgePick } from '../src/core/mapEdge.ts';

let failed = 0;
const check = (n: string, ok: boolean, i = ''): void => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${i ? `  (${i})` : ''}`); };

const KINDS: MarkerKind[] = ['race', 'trap', 'zone', 'meet', 'token', 'job', 'story', 'storyDone', 'storyLock', 'cop', 'sprint', 'drift', 'drag', 'run', 'challenger', 'garage', 'parts', 'paint', 'lock'];
check('every marker kind has a colour, as a number and as CSS', KINDS.every((k) => typeof EVENT_HEX[k] === 'number' && /^#[0-9a-f]{6}$/.test(EVENT_CSS[k])));
check('CSS matches the number', KINDS.every((k) => parseInt(EVENT_CSS[k].slice(1), 16) === EVENT_HEX[k]));
// the event kinds the player tells apart must not share a colour (challenger = outrun on purpose, shops share one)
const apart: MarkerKind[] = ['race', 'sprint', 'drift', 'drag', 'run', 'garage', 'story', 'trap', 'token'];
const dist = (a: number, b: number): number => Math.hypot(((a >> 16) & 255) - ((b >> 16) & 255), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255));
let closest = Infinity, pair = '';
for (let i = 0; i < apart.length; i++) for (let j = i + 1; j < apart.length; j++) { const d = dist(EVENT_HEX[apart[i]], EVENT_HEX[apart[j]]); if (d < closest) { closest = d; pair = `${apart[i]}/${apart[j]}`; } }
check('event kinds are clearly different colours (RGB distance > 90)', closest > 90, `closest ${pair} ${closest.toFixed(0)}`);
check('bright enough to read on the dark map (max channel >= 0xb0)', apart.every((k) => Math.max((EVENT_HEX[k] >> 16) & 255, (EVENT_HEX[k] >> 8) & 255, EVENT_HEX[k] & 255) >= 0xb0));
check('every city event kind maps to a marker with a colour and a rim pointer', Object.values(RACE_MARK).every((k) => EVENT_HEX[k] !== undefined && EDGE_KIND[k]));
check('tokens, cameras and locks get no rim pointer (finding them is the game)', !EDGE_KIND.token && !EDGE_KIND.trap && !EDGE_KIND.lock);

// rim direction: forward = up, the car's left (+X in car space) = left on screen, behind = down
const o = { x: 0, y: 0 }, near = (x: number, y: number): boolean => Math.abs(o.x - x) < 1e-9 && Math.abs(o.y - y) < 1e-9;
let ok = true;
for (const h of [0, 0.7, -2.1, Math.PI]) {
  const fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h); // car forward and car left in the world
  edgeDir(fx * 900, fz * 900, h, o); ok &&= near(0, -1);
  edgeDir(-fx * 50, -fz * 50, h, o); ok &&= near(0, 1);
  edgeDir(lx * 700, lz * 700, h, o); ok &&= near(-1, 0);
  edgeDir(-lx * 700, -lz * 700, h, o); ok &&= near(1, 0);
}
check('rim direction: ahead is up, behind is down, car-left is left, at any heading', ok);
edgeDir(3, 4, 0.3, o);
check('rim direction is a unit vector', Math.abs(Math.hypot(o.x, o.y) - 1) < 1e-9);

// nearest-N pick between the view edge and the far limit
const p = new EdgePick(3), ds = [2000, 400, 100, 900, 350, 1200, 600, 1499, 1500];
p.reset();
ds.forEach((d, i) => p.offer(i, d, 300, 1500));
check('keeps the 3 nearest beyond the view, sorted', p.count === 3 && [...p.idx.slice(0, 3)].join() === '4,1,6' && p.dist[0] === 350, [...p.idx.slice(0, p.count)].join());
p.reset(); p.offer(0, 100, 300, 1500); p.offer(1, 1600, 300, 1500);
check('inside the view or too far: no pointer', p.count === 0);

console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
