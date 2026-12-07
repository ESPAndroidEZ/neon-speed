import type { DistrictId, RoadGraph } from '../types/world';
import { findRoute, nearestNode } from '../core/route';
import { cityPath, type CityPath } from '../physics/cityDriver';

/**
 * Routes for the in-city outrun (free-form chase, docs/nfsu2-mechanics.md section 6): the leader drives anywhere
 * (a long roaming route that is extended near its end), the chaser follows the leader (re-planned every 1.5 s).
 * Allocates (A*), called a few times a second at most, never per step.
 */
export function roamPath(g: RoadGraph, x: number, z: number, h: number, open: (d: DistrictId) => boolean, seed: number, grip: number): CityPath | null {
  const from = nearestNode(g, x, z);
  if (from < 0) return null;
  const n0 = g.nodes[from], fx = Math.sin(h), fz = Math.cos(h);
  // far junctions roughly ahead of the leader (a fleeing driver keeps going), in open districts
  const far = g.nodes.filter((n) => {
    if (n.edges.length < 2 || !open(n.district)) return false;
    const dx = n.x - n0.x, dz = n.z - n0.z, d = Math.hypot(dx, dz);
    return d > 900 && d < 1800 && (dx * fx + dz * fz) / d > -0.2;
  });
  for (let k = 0; k < Math.min(8, far.length); k++) {
    const rt = findRoute(g, from, far[(seed * 37 + k * 13) % far.length].id);
    if (rt && rt.length > 700) return cityPath(g, rt.nodes, rt.edges, grip);
  }
  return null;
}

/** The chaser's way to the leader: nearest junction to nearest junction, then the last bit straight. Null when on top. */
export function chasePath(g: RoadGraph, ax: number, az: number, bx: number, bz: number, grip: number): CityPath | null {
  const a = nearestNode(g, ax, az), b = nearestNode(g, bx, bz);
  if (a < 0 || b < 0 || a === b) return null;
  const rt = findRoute(g, a, b);
  return rt ? cityPath(g, rt.nodes, rt.edges, grip) : null;
}
