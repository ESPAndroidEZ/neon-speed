import { StyleCombo } from './styleCombo';

/**
 * City style rules (Free Drive): a close pass of a traffic car at speed pays a little nitro and links the style combo;
 * a hard hit on a traffic car wipes the running combo. The punishment is in the score, never in the physics.
 */
export const CITY_STYLE = { nitro: 0.08, points: 80, lat: 2.6, minSpeed: 18, along: 8, hit: 3, range: 40 } as const;

/** What happened this step: 0 nothing, 1 close pass, 2 combo wiped by a traffic hit, 3 combo banked. */
export type CityStyleEvent = 0 | 1 | 2 | 3;

/**
 * Pure and allocation free per step. `side[i]` remembers whether traffic car i was ahead (+1) or behind (-1) of the
 * player last step; a car going from ahead to behind within `lat` metres sideways, without contact, is a close pass.
 */
export class CityStyle {
  readonly combo = new StyleCombo();
  readonly side: Int8Array;
  /** Close passes since Free Drive started (for the HUD and tests). */
  passes = 0;

  constructor(pool: number) { this.side = new Int8Array(pool); }

  reset(): void { this.side.fill(0); this.combo.reset(); this.passes = 0; }

  /**
   * px, pz, heading, speed: the player; tx, tz, on: traffic poses and which cars drive; hitCar/impact: this step's
   * contact (hitCar -1 = none); driftBank/drifting: the drift scorer, so banked drifts chain into the same combo.
   */
  step(dt: number, px: number, pz: number, heading: number, speed: number, tx: Float32Array, tz: Float32Array, on: Uint8Array,
    hitCar: number, impact: number, driftBank: number, drifting: boolean): CityStyleEvent {
    const hard = hitCar >= 0 && impact > CITY_STYLE.hit;
    const seq0 = this.combo.seq;
    this.combo.step(dt, driftBank, drifting, hard ? impact + 1 : 0);
    if (hard) { this.side.fill(0); return this.combo.seq !== seq0 && this.combo.event === 'broken' ? 2 : 0; } // the hit car is no close pass later
    const banked = this.combo.seq !== seq0 && this.combo.event === 'banked';
    const fx = Math.sin(heading), fz = Math.cos(heading), v = Math.abs(speed);
    let ev: CityStyleEvent = banked ? 3 : 0;
    const n = Math.min(this.side.length, tx.length);
    for (let i = 0; i < n; i++) {
      if (!on[i]) { this.side[i] = 0; continue; }
      const dx = tx[i] - px, dz = tz[i] - pz;
      const along = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
      const now = along > 0 ? 1 : -1;
      if (this.side[i] > 0 && now < 0 && lat < CITY_STYLE.lat && v > CITY_STYLE.minSpeed && hitCar < 0 && Math.abs(along) < CITY_STYLE.along) {
        this.passes++;
        this.combo.link(CITY_STYLE.points);
        ev = 1;
      }
      this.side[i] = Math.abs(along) < CITY_STYLE.range ? now : 0;
    }
    return ev;
  }
}
