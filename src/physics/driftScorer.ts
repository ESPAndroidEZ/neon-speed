import type { Drivetrain } from './drivetrain';

const DRIFT_ANGLE = 0.22; // rad of slip before it counts as a drift
const DRIFT_MIN_SPEED = 10; // m/s
const DRIFT_BANK_DELAY = 0.8; // s without drifting before the chain banks
/** Base points per (m/s x rad x s); scaled with the multiplier so bot totals stay near the old ones (tests/lab/drift-mult.mts). */
export const DRIFT_BASE = 6.5;
/** Raw chain points for x2, x3, x4, x5 (our own steps: a good bot drift reaches x3-x4). */
export const DRIFT_STEPS: readonly number[] = [160, 450, 1000, 2600];

/** The multiplier earned by `raw` points in one chain: 1..5. */
export function driftMult(raw: number): number {
  let m = 1;
  for (let i = 0; i < DRIFT_STEPS.length; i++) if (raw >= DRIFT_STEPS[i]) m = i + 2;
  return m;
}

/**
 * Chain scoring: points grow with speed x angle x chain time, and the chain's multiplier rises with its own points.
 * A chain banks (raw x multiplier) after a calm spell; a wall hit loses it and the multiplier drops to x1.
 */
export class DriftScorer {
  drifting = false;
  /** Raw points of the chain in progress. */
  chain = 0;
  bank = 0;
  chainTime = 0;
  calm = 0;
  mult = 1;
  /** Best single banked drift this race, the last banked one, a counter per bank and per lost chain (for HUD cues). */
  best = 0;
  last = 0;
  seq = 0;
  lost = 0;

  /** The chain in progress with its multiplier (what it banks as). */
  get live(): number {
    return this.chain * this.mult;
  }

  snapshot(): unknown {
    return { drifting: this.drifting, chain: this.chain, bank: this.bank, chainTime: this.chainTime, calm: this.calm, mult: this.mult, best: this.best, last: this.last, seq: this.seq, lost: this.lost };
  }

  restore(d: unknown): void {
    this.reset(); // saves from before the multiplier lack the new fields
    Object.assign(this, d as object);
  }

  reset(): void {
    this.drifting = false;
    this.chain = this.bank = this.chainTime = this.calm = this.best = this.last = this.seq = this.lost = 0;
    this.mult = 1;
  }

  /** Lose the chain in progress (wall hit). */
  breakChain(): void {
    if (this.chain > 0) this.lost++;
    this.chain = this.chainTime = 0;
    this.mult = 1;
  }

  update(dt: number, speed: number, slip: number, dtn: Drivetrain, refillPerSec: number): void {
    const a = Math.abs(slip);
    this.drifting = speed > DRIFT_MIN_SPEED && a > DRIFT_ANGLE;
    if (this.drifting) {
      this.calm = 0;
      this.chainTime += dt;
      this.chain += speed * a * dt * DRIFT_BASE * (1 + Math.min(this.chainTime, 10) * 0.2);
      this.mult = driftMult(this.chain);
      dtn.addNitro(refillPerSec * dt * Math.min(1, a / 0.6));
    } else if (this.chain > 0 && (this.calm += dt) > DRIFT_BANK_DELAY) {
      const v = this.chain * this.mult;
      this.bank += v;
      this.last = v;
      if (v > this.best) this.best = v;
      this.seq++;
      this.chain = this.chainTime = 0;
      this.mult = 1;
    }
  }
}
