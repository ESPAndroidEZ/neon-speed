import type { Footprint } from '../../types/world';
import { GridHash } from '../roads/spatial';

/** Slits a car fits into (m): narrower ones already stop the car's box; wider ones read as a real alley. */
export const SLIT = { lo: 1.6, hi: 4.5, minRun: 2 } as const;
const CELL = 32;

const C = [0, 0, 0, 0, 0, 0, 0, 0]; // corner scratch (build time only)
function corners(f: Footprint): number[] {
  const fx = Math.sin(f.rot), fz = Math.cos(f.rot), sx = fz, sz = -fx;
  for (let k = 0; k < 4; k++) {
    const a = k & 1 ? -1 : 1, b = k & 2 ? -1 : 1;
    C[k * 2] = f.x + fx * f.hd * a + sx * f.hw * b; C[k * 2 + 1] = f.z + fz * f.hd * a + sz * f.hw * b;
  }
  return C;
}
function span(f: Footprint, ux: number, uz: number): [number, number] {
  const c = corners(f);
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < 4; k++) { const p = c[k * 2] * ux + c[k * 2 + 1] * uz; lo = Math.min(lo, p); hi = Math.max(hi, p); }
  return [lo, hi];
}
/** Where a ray from (x, z) along (ux, uz) enters footprint f (distance), or Infinity (slab test in f's frame). */
function entry(f: Footprint, x: number, z: number, ux: number, uz: number): number {
  const fx = Math.sin(f.rot), fz = Math.cos(f.rot), dx = x - f.x, dz = z - f.z;
  let t0 = -Infinity, t1 = Infinity;
  for (const [ax, az, h] of [[fz, -fx, f.hw], [fx, fz, f.hd]] as const) {
    const o = dx * ax + dz * az, d = ux * ax + uz * az;
    if (Math.abs(d) < 1e-9) { if (Math.abs(o) > h) return Infinity; continue; }
    const a = (-h - o) / d, b = (h - o) / d;
    t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
  }
  return t0 <= t1 && t1 > 0 ? Math.max(0, t0) : Infinity;
}

/**
 * The filler block that closes the slit between two buildings facing each other `lo`..`hi` m apart (their sides overlap
 * by at least `minRun` m), or null. The block runs from one building's face into the other (a turned neighbour's
 * receding face is followed by rays) and is as long as the overlap. Local X = across the slit (half width < 3, so no
 * shop sign), local Z = along it. Height: the lower of the two.
 */
export function slitFiller(p: Footprint, q: Footprint): Footprint | null {
  // the separating axis with the widest gap; its owner `a` has the flat face, u points from a toward b
  let best = -Infinity, ux = 0, uz = 0, a = p, b = q;
  for (const f of [p, q]) for (const [x, z] of [[Math.sin(f.rot), Math.cos(f.rot)], [Math.cos(f.rot), -Math.sin(f.rot)]]) {
    const [p0, p1] = span(p, x, z), [q0, q1] = span(q, x, z);
    const fwd = q0 - p1 >= p0 - q1, sep = fwd ? q0 - p1 : p0 - q1, s = (fwd ? 1 : -1) * (f === p ? 1 : -1);
    if (sep > best) { best = sep; ux = x * s; uz = z * s; a = f; b = f === p ? q : p; }
  }
  if (best < SLIT.lo || best > SLIT.hi) return null;
  const vx = -uz, vz = ux;
  const [a0, a1] = span(a, vx, vz), [b0, b1] = span(b, vx, vz), o0 = Math.max(a0, b0) + 0.2, o1 = Math.min(a1, b1) - 0.2;
  if (o1 - o0 < SLIT.minRun) return null;
  const uA = span(a, ux, uz)[1];
  let far = uA + best;
  for (let k = 0; k <= 6; k++) { // b's near face across the run (straight for a parallel neighbour, receding for a turned one)
    const v = o0 + ((o1 - o0) * k) / 6, d = entry(b, ux * uA + vx * v, uz * uA + vz * v, ux, uz);
    if (d === Infinity || d > SLIT.hi + 6) return null;
    far = Math.max(far, uA + d);
  }
  const u0 = uA - 0.4, u1 = far + 0.4, uc = (u0 + u1) / 2, vc = (o0 + o1) / 2;
  return { x: ux * uc + vx * vc, z: uz * uc + vz * vc, hw: (u1 - u0) / 2, hd: (o1 - o0) / 2, rot: Math.atan2(-uz, ux), height: Math.min(p.height, q.height), style: p.style, district: p.district };
}

/** Fillers for every slit between the given buildings; `clear` rejects a filler whose corner is on a road or sidewalk. */
export function fillSlits(fs: readonly Footprint[], half: number, clear: (x: number, z: number) => boolean): Footprint[] {
  const hash = new GridHash(half, CELL), out: Footprint[] = [], seen = new Int32Array(fs.length).fill(-1);
  fs.forEach((f, i) => { const r = Math.hypot(f.hw, f.hd) + SLIT.hi; hash.insert(i, f.x - r, f.z - r, f.x + r, f.z + r); });
  for (let i = 0; i < fs.length; i++) {
    const p = fs[i], r = Math.hypot(p.hw, p.hd);
    for (let x = p.x - r; x <= p.x + r + CELL; x += CELL) for (let z = p.z - r; z <= p.z + r + CELL; z += CELL) {
      const list = hash.at(Math.min(x, p.x + r), Math.min(z, p.z + r));
      for (const j of list) {
        if (j <= i || seen[j] === i) continue;
        seen[j] = i;
        const f = slitFiller(p, fs[j]);
        if (!f) continue;
        const c = corners(f);
        let ok = true;
        for (let k = 0; k < 4 && ok; k++) ok = clear(c[k * 2], c[k * 2 + 1]);
        if (ok) out.push(f);
      }
    }
  }
  return out;
}
