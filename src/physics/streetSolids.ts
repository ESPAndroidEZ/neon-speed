import type { RoadGraph } from '../types/world';
import { FURN_STRIDE, lampPosts, placeFurniture } from '../world/open/streetFurniture';
import { RoadIndex, createRoadHit } from '../world/roads/roadIndex';
import { GridHash } from '../world/roads/spatial';

/** Floats per solid: x, z, rotation (footprint axes), half width, half depth, kind. */
export const SOLID_STRIDE = 6;
/** Kinds: a post (lamp, hydrant) or fixed piece (bench, bus shelter) stops the car like a wall; a bin is knocked aside. */
export const SOLID_POST = 0, SOLID_FIXED = 1, SOLID_LIGHT = 2;
const POST_R = 0.15; // lamp post half size (the drawn post is 0.24 m square)
/** Per furniture kind (streetFurniture FURNITURE_KINDS: bench, bin, hydrant, busStop): half width, half depth, solid kind (sizes of furnitureGeo SHAPES). */
const FURN: readonly (readonly [number, number, number])[] = [[0.9, 0.25, SOLID_FIXED], [0.25, 0.25, SOLID_LIGHT], [0.17, 0.17, SOLID_POST], [1.6, 0.8, SOLID_FIXED]];
const REACH = 3.2; // filed this far around each solid, so one lookup at the car's centre finds everything its box can touch

export interface StreetSolids { readonly data: Float32Array; readonly hash: GridHash; readonly n: number; readonly skipped: number }

const cache = new WeakMap<RoadGraph, StreetSolids>();

/**
 * Lamp posts and street furniture of the whole city as small solid boxes (playtest 2026-11-25: the car drove through
 * them). Same spots as the drawn ones (streetFurniture placeFurniture / lampPosts). Built once per city and cached; a
 * lamp post that stands on another road's tarmac (a short edge's last post in a junction) is left out so the junction
 * stays drivable. Pure (no three).
 */
export function streetSolids(g: RoadGraph, roads = new RoadIndex(g)): StreetSolids {
  const hit = cache.get(g);
  if (hit) return hit;
  const out: number[] = [], h = createRoadHit();
  let skipped = 0;
  for (const e of g.edges) {
    if (e.kind === 'runway') continue;
    lampPosts(e, (x, z) => {
      const r = roads.nearest(x, z, h);
      if (r.edge >= 0 && r.edge !== e.id && r.dist < g.edges[r.edge].width / 2 + 0.3) { skipped++; return; }
      out.push(x, z, 0, POST_R, POST_R, SOLID_POST);
    });
  }
  const f = placeFurniture(g, g.edges.map((e) => e.id), g.seed);
  for (let i = 0; i + FURN_STRIDE <= f.length; i += FURN_STRIDE) {
    const k = FURN[f[i]];
    if (k) out.push(f[i + 1], f[i + 2], f[i + 3], k[0], k[1], k[2]);
  }
  const data = Float32Array.from(out), n = data.length / SOLID_STRIDE, hash = new GridHash(g.half, 16);
  for (let i = 0; i < n; i++) {
    const x = data[i * SOLID_STRIDE], z = data[i * SOLID_STRIDE + 1], r = Math.hypot(data[i * SOLID_STRIDE + 3], data[i * SOLID_STRIDE + 4]) + REACH;
    hash.insert(i, x - r, z - r, x + r, z + r);
  }
  const s = { data, hash, n, skipped };
  cache.set(g, s);
  return s;
}
