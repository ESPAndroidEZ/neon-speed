import { driveRoutes } from './lab/city-driver.mts';
import { generateRoads } from '../src/world/roads/generate.ts';
import { findRoute } from '../src/core/route.ts';
import { cityPath, nearestIndex, progressIndex } from '../src/physics/cityDriver.ts';
import { OUTRUN } from '../src/game/roamOutrun.ts';

/* In-city outrun rival (physics/cityDriver): it reaches the end of real city routes at street-racing pace without
   hitting walls, its corner speeds are bounded, and progress tracking works. */
let failed = 0;
const check = (n: string, ok: boolean, i = ''): void => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${i ? `  (${i})` : ''}`); };
const civic = driveRoutes(10, 'civic'), supra = driveRoutes(10, 'supra');
check('a Civic rival finishes every route', civic.finished === civic.routes, `${civic.finished}/${civic.routes}${civic.worst}`);
check('a Supra rival finishes every route', supra.finished === supra.routes, `${supra.finished}/${supra.routes}${supra.worst}`);
check('street-racing pace (60-120 km/h average) and the faster car is faster', civic.avgKmh > 60 && supra.avgKmh < 120 && supra.avgKmh >= civic.avgKmh, `${civic.avgKmh.toFixed(0)} / ${supra.avgKmh.toFixed(0)} km/h`);
check('rarely hits walls (under 0.5 per km)', civic.hitsPerKm < 0.5 && supra.hitsPerKm < 0.5, `${civic.hitsPerKm.toFixed(2)} / ${supra.hitsPerKm.toFixed(2)}`);
const g = generateRoads(7), a = g.nodes.find((n) => n.edges.length >= 3)!, b = g.nodes.find((n) => n.edges.length >= 3 && Math.hypot(n.x - a.x, n.z - a.z) > 1000)!;
const rt = findRoute(g, a.id, b.id)!, p = cityPath(g, rt.nodes, rt.edges), wet = cityPath(g, rt.nodes, rt.edges, 0.72);
check('route points every ~4 m', p.s.length > rt.length / 5 && Math.abs(p.length - rt.length) < rt.length * 0.05, `${p.s.length} points, ${p.length.toFixed(0)} m`);
check('corner speeds bounded and lower in the wet', Math.max(...p.v) <= 62 && wet.v.every((v, i) => v <= p.v[i] + 1e-3), `max ${Math.max(...p.v).toFixed(1)} m/s`);
check('progress search follows the route forward', progressIndex(p, p.x[50], p.z[50], 40) === 50 && nearestIndex(p, p.x[p.x.length - 3], p.z[p.z.length - 3]) === p.x.length - 3);
check('outrun rules: a clear lead wins, arrow only when far behind, overtime', OUTRUN.gap >= 250 && OUTRUN.gap <= 500 && OUTRUN.arrow < OUTRUN.gap / 3 && OUTRUN.overtime >= 180);
// the leader's way runs on through open districts; the chaser's way leads to the leader
{
  const { roamPath, chasePath } = await import('../src/game/outrunPlan.ts');
  const rp = roamPath(g, a.x, a.z, 0, () => true, 1, 1), cp = chasePath(g, a.x, a.z, b.x, b.z, 1);
  check('a fleeing route of 0.7-2.5 km exists', !!rp && rp.length > 700 && rp.length < 2500, rp ? rp.length.toFixed(0) : 'none');
  check('the chase route ends at the leader', !!cp && Math.hypot(cp.x[cp.x.length - 1] - b.x, cp.z[cp.z.length - 1] - b.z) < 5);
  const closed = roamPath(g, a.x, a.z, 0, (dd) => dd === a.district, 1, 1);
  const { districtAt } = await import('../src/data/world/districtMap.ts');
  check('a fleeing route ends in an open district', !closed || districtAt(closed.x[closed.x.length - 1], closed.z[closed.z.length - 1]) === a.district);
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
