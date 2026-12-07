/* Lab: build cost of the slit fillers and street solids at Free Drive start. npx tsx tests/lab/roam-street-cost.mts */
import { generateRoads } from '../../src/world/roads/generate.ts';
import { generateFootprints } from '../../src/world/open/footprints.ts';
import { streetSolids, SOLID_STRIDE } from '../../src/physics/streetSolids.ts';
const g = generateRoads(7);
let t = performance.now(); generateFootprints(g, g.seed, false); const raw = performance.now() - t;
t = performance.now(); generateFootprints(g); const full = performance.now() - t;
t = performance.now(); const s = streetSolids(g); const sol = performance.now() - t;
const kinds = [0, 0, 0]; for (let i = 0; i < s.n; i++) kinds[s.data[i * SOLID_STRIDE + 5]]++;
console.log(`footprints ${raw.toFixed(0)} ms -> with fillers ${full.toFixed(0)} ms; street solids ${s.n} (posts ${kinds[0]}, fixed ${kinds[1]}, bins ${kinds[2]}; ${s.skipped} junction lamps left out) in ${sol.toFixed(0)} ms`);
