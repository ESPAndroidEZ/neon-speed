/**
 * Minimap edge pointers (pure, no DOM): which far markers get an icon on the minimap's rim, and where on the rim.
 * The minimap turns with the car: its nose is up, the car's left (+X in car space) is left on screen.
 */

/** Screen direction (unit, y down) of a world offset (dx, dz) seen from a car with heading h. Writes into `out`. */
export function edgeDir(dx: number, dz: number, h: number, out: { x: number; y: number }): void {
  const c = Math.cos(h), s = Math.sin(h);
  const x = -dx * c + dz * s, y = -dx * s - dz * c; // the minimap's rotate(h + PI), see ui/roamMap
  const d = Math.hypot(x, y) || 1;
  out.x = x / d; out.y = y / d;
}

/**
 * Keeps the `max` nearest markers with inner <= distance < outer (sorted nearest first). Reused buffers: call `reset`,
 * then `offer` each candidate, then read `count`, `idx[i]`, `dist[i]`. No allocation after construction.
 */
export class EdgePick {
  readonly idx: Int32Array;
  readonly dist: Float32Array;
  readonly max: number;
  count = 0;
  constructor(max: number) { this.max = max; this.idx = new Int32Array(max); this.dist = new Float32Array(max); }
  reset(): void { this.count = 0; }
  offer(i: number, d: number, inner: number, outer: number): void {
    if (d < inner || d >= outer) return;
    let k: number;
    if (this.count < this.max) k = this.count++;
    else { if (d >= this.dist[this.max - 1]) return; k = this.max - 1; } // full: replaces the farthest one
    while (k > 0 && this.dist[k - 1] > d) { this.dist[k] = this.dist[k - 1]; this.idx[k] = this.idx[k - 1]; k--; }
    this.dist[k] = d; this.idx[k] = i;
  }
}
