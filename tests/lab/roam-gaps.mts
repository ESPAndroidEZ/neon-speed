/* Lab: slits between neighbouring Neon Harbor buildings that a car fits into (world/open/slitFill SLIT.lo..hi). Counts
 * them on the raw lots, then checks that every slit's middle is inside a building or filler block once the generator
 * has filled them. Run: npx tsx tests/lab/roam-gaps.mts */
import type { Footprint } from '../../src/types/world.ts';
import { generateRoads } from '../../src/world/roads/generate.ts';
import { generateFootprints } from '../../src/world/open/footprints.ts';
import { slitFiller } from '../../src/world/open/slitFill.ts';

const inside = (f: Footprint, x: number, z: number): boolean => {
  const fx = Math.sin(f.rot), fz = Math.cos(f.rot), dx = x - f.x, dz = z - f.z;
  return Math.abs(dx * fz - dz * fx) < f.hw && Math.abs(dx * fx + dz * fz) < f.hd;
};

export interface GapStats { slits: number; open: number; byDistrict: Record<string, number>; fillers: number; raw: number }

export function gapStats(seed = 7): GapStats {
  const g = generateRoads(seed), raw = generateFootprints(g, g.seed, false), fs = generateFootprints(g);
  const mids: { x: number; z: number; d: string }[] = [];
  for (let i = 0; i < raw.length; i++) for (let j = i + 1; j < raw.length; j++) {
    const p = raw[i], q = raw[j];
    if (Math.abs(p.x - q.x) > 100 || Math.abs(p.z - q.z) > 100) continue;
    const f = slitFiller(p, q);
    if (f) mids.push({ x: f.x, z: f.z, d: p.district });
  }
  const by: Record<string, number> = {};
  let open = 0;
  for (const m of mids) {
    by[m.d] = (by[m.d] ?? 0) + 1;
    if (!fs.some((f) => Math.abs(f.x - m.x) < 80 && Math.abs(f.z - m.z) < 80 && inside(f, m.x, m.z))) open++;
  }
  return { slits: mids.length, open, byDistrict: by, fillers: fs.length - raw.length, raw: raw.length };
}

if (process.argv[1]?.endsWith('roam-gaps.mts')) {
  const s = gapStats();
  console.log(`buildings ${s.raw}, car-wide slits ${s.slits}, filler blocks ${s.fillers}, still open ${s.open}`, s.byDistrict);
}
