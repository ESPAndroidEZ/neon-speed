import type { CarController } from './carController';
import { obbHit, type ObbOut } from './obbHit';
import { SOLID_LIGHT, SOLID_STRIDE, type StreetSolids } from './streetSolids';

/** Obstacle box test of RoamContact (centre, rotation, half width, half depth): true when it became the deepest contact. */
export type BoxTest = (x: number, z: number, r: number, hw: number, hd: number, share: number) => boolean;

const LIGHT_KEEP = 0.9; // a knocked bin costs 10 % of the speed, once
const o: ObbOut = { pen: 0, nx: 0, nz: 0, px: 0, pz: 0 };

/** Lamp posts, hydrants, benches and bus shelters near the car centre (x, z): walls for the contact passes. Bins are skipped here. */
export function streetProbe(s: StreetSolids, x: number, z: number, box: BoxTest): void {
  const list = s.hash.at(x, z), d = s.data;
  for (let i = 0; i < list.length; i++) {
    const k = list[i] * SOLID_STRIDE;
    if (d[k + 5] !== SOLID_LIGHT) box(d[k], d[k + 1], d[k + 2], d[k + 3], d[k + 4], 1);
  }
}

/**
 * Bins the car box (centre x, z, heading h, half width w, half length l) overlaps: the first touch of a bin takes a little
 * speed and the car rolls on through it. Returns the bin touched (-1 none); pass it back as `last` so one bin counts once.
 */
export function streetKnock(s: StreetSolids, car: CarController, w: number, l: number, last: number): number {
  const st = car.state, x = st.position.x, z = st.position.z, list = s.hash.at(x, z), d = s.data;
  for (let i = 0; i < list.length; i++) {
    const k = list[i] * SOLID_STRIDE;
    if (d[k + 5] !== SOLID_LIGHT || !obbHit(x, z, st.heading, w, l, d[k], d[k + 1], d[k + 2], d[k + 3], d[k + 4], o)) continue;
    if (list[i] !== last) car.nudge(0, 0, -st.velocity.x * (1 - LIGHT_KEEP), -st.velocity.z * (1 - LIGHT_KEEP), 0);
    return list[i];
  }
  return -1;
}
