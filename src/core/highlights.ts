/**
 * Highlight finder for replays (pure, no DOM, no three): the replay's first pass feeds moments per step, each with a
 * weight; `best()` returns the start step of the window with the most action. Allocation free after construction.
 */

/** How much each kind of moment is worth (an overtake beats a nitro press; a crash is fun to watch, not to repeat). */
export const MOMENT = { overtake: 10, nearMiss: 6, slipstream: 3, cleanCorner: 2, driftPerK: 4, nitro: 2, crash: 5, finish: 8 } as const;
export type MomentKind = keyof typeof MOMENT;

/** Moments are binned per second; the reel is a sliding window over the bins. */
const BIN = 60;

export class HighlightScan {
  readonly bins: Float32Array;
  /** What happened, per kind (for the HUD line "2 overtakes, 1 near miss..."). */
  readonly counts: Record<MomentKind, number> = { overtake: 0, nearMiss: 0, slipstream: 0, cleanCorner: 0, driftPerK: 0, nitro: 0, crash: 0, finish: 0 };

  constructor(steps: number) {
    this.bins = new Float32Array(Math.ceil(Math.max(1, steps) / BIN) + 1);
  }

  /** A moment at step k; `amount` scales it (drift points in thousands, crash strength). */
  add(k: number, kind: MomentKind, amount = 1): void {
    const b = Math.min(this.bins.length - 1, Math.max(0, Math.floor(k / BIN)));
    this.bins[b] += MOMENT[kind] * amount;
    this.counts[kind] += kind === 'driftPerK' ? 0 : 1;
  }

  /**
   * Start step of the best `secs`-second window. The window starts a little before its first moment (the run-up of an
   * overtake is half the fun), never before 0 and never past the end. Ties go to the later window (races heat up).
   */
  best(secs: number, totalSteps: number): { start: number; score: number } {
    const w = Math.max(1, Math.round(secs)), n = this.bins.length;
    if (n <= w) return { start: 0, score: this.sum(0, n) };
    let s = this.sum(0, w), bestS = s, bestI = 0;
    for (let i = 1; i + w <= n; i++) {
      s += this.bins[i + w - 1] - this.bins[i - 1];
      if (s >= bestS) { bestS = s; bestI = i; }
    }
    const start = Math.max(0, Math.min(totalSteps - w * BIN, bestI * BIN - BIN)); // 1 s of run-up
    return { start: Math.max(0, start), score: bestS };
  }

  private sum(a: number, b: number): number {
    let s = 0;
    for (let i = a; i < b; i++) s += this.bins[i];
    return s;
  }
}

/** Reads one replay step's state and records the moments (keeps the previous values it compares against). */
export class MomentProbe {
  private pos = 0;
  private reward = -1;
  private drift = -1;
  private nitro = false;
  private hit = 0;
  private done = false;

  /** `pos` 1-based race position, `rewardSeq/rewardKind` from RaceRewards, `driftSeq/driftLast` from the drift scorer. */
  step(scan: HighlightScan, k: number, pos: number, rewardSeq: number, rewardKind: string | null, driftSeq: number, driftLast: number, nitro: boolean, impact: number, finished: boolean): void {
    if (this.reward < 0) { this.pos = pos; this.reward = rewardSeq; this.drift = driftSeq; this.nitro = nitro; this.done = finished; return; }
    if (pos < this.pos) scan.add(k, 'overtake', this.pos - pos);
    this.pos = pos;
    if (rewardSeq !== this.reward) scan.add(k, rewardKind === 'NEAR MISS' ? 'nearMiss' : rewardKind === 'SLIPSTREAM' ? 'slipstream' : 'cleanCorner');
    this.reward = rewardSeq;
    if (driftSeq !== this.drift && driftLast > 300) scan.add(k, 'driftPerK', driftLast / 1000);
    this.drift = driftSeq;
    if (nitro && !this.nitro) scan.add(k, 'nitro');
    this.nitro = nitro;
    if (impact > 3 && this.hit <= 3) scan.add(k, 'crash', Math.min(3, impact / 4));
    this.hit = impact;
    if (finished && !this.done) scan.add(k, 'finish');
    this.done = finished;
  }
}
