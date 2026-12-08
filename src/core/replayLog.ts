import type { CarInput } from '../types/game';

/** Per-step flag bits of the input log. RESET = the player pressed R (back on the track) right before this step. */
export const LOG_BIT = { hb: 1, nitro: 2, up: 4, down: 8, reset: 16 } as const;

/** Bytes per logged step: throttle, brake, steer as float32 + one flag byte. */
export const STEP_BYTES = 13;

/**
 * Rounds the player's analogue inputs to float32 (and the shift flags to booleans) IN PLACE, live and in replays alike, so the 4-byte log reproduces the
 * race bit for bit. The change (< 1e-7) is far below anything a driver can feel; AI inputs are never rounded.
 */
export function quantizeInput(i: CarInput): void {
  i.throttle = Math.fround(i.throttle);
  i.brake = Math.fround(i.brake);
  i.steer = Math.fround(i.steer);
  i.shiftUp = !!i.shiftUp; // optional fields become plain booleans, so live and replayed inputs are identical objects
  i.shiftDown = !!i.shiftDown;
}

/**
 * The player's input for every fixed 1/60 s step of a race (AI is re-simulated, not logged: its decisions are a pure
 * function of the race state). Preallocated typed arrays: `push` allocates nothing until the capacity (6 minutes) runs
 * out, then doubles once.
 */
export class InputLog {
  thr: Float32Array;
  brk: Float32Array;
  str: Float32Array;
  flg: Uint8Array;
  length = 0;
  private resetNext = false;

  constructor(capacity = 60 * 60 * 6) {
    this.thr = new Float32Array(capacity);
    this.brk = new Float32Array(capacity);
    this.str = new Float32Array(capacity);
    this.flg = new Uint8Array(capacity);
  }

  reset(): void {
    this.length = 0;
    this.resetNext = false;
  }

  /** The player was put back on the track between steps: the next logged step carries the RESET bit. */
  markReset(): void {
    this.resetNext = true;
  }

  push(i: CarInput): void {
    if (this.length === this.thr.length) this.grow();
    const k = this.length++;
    this.thr[k] = i.throttle;
    this.brk[k] = i.brake;
    this.str[k] = i.steer;
    this.flg[k] = (i.handbrake ? LOG_BIT.hb : 0) | (i.nitro ? LOG_BIT.nitro : 0) | (i.shiftUp ? LOG_BIT.up : 0) | (i.shiftDown ? LOG_BIT.down : 0) | (this.resetNext ? LOG_BIT.reset : 0);
    this.resetNext = false;
  }

  /** Writes step k into `out`; returns true when the player was reset to the track right before this step. */
  read(k: number, out: CarInput): boolean {
    const f = this.flg[k];
    out.throttle = this.thr[k];
    out.brake = this.brk[k];
    out.steer = this.str[k];
    out.handbrake = (f & LOG_BIT.hb) !== 0;
    out.nitro = (f & LOG_BIT.nitro) !== 0;
    out.shiftUp = (f & LOG_BIT.up) !== 0;
    out.shiftDown = (f & LOG_BIT.down) !== 0;
    return (f & LOG_BIT.reset) !== 0;
  }

  private grow(): void {
    const n = this.thr.length * 2;
    const f = (a: Float32Array): Float32Array => { const b = new Float32Array(n); b.set(a); return b; };
    this.thr = f(this.thr);
    this.brk = f(this.brk);
    this.str = f(this.str);
    const g = new Uint8Array(n);
    g.set(this.flg);
    this.flg = g;
  }

  /** Packed bytes: column by column (columns compress far better than interleaved steps). Little-endian floats. */
  toBytes(): Uint8Array {
    const n = this.length, out = new Uint8Array(4 + n * STEP_BYTES), dv = new DataView(out.buffer);
    dv.setUint32(0, n, true);
    let o = 4;
    for (const col of [this.thr, this.brk, this.str]) for (let k = 0; k < n; k++, o += 4) dv.setFloat32(o, col[k], true);
    out.set(this.flg.subarray(0, n), o);
    return out;
  }

  /** The inverse of toBytes; null for anything malformed (never throws). */
  static fromBytes(b: Uint8Array): InputLog | null {
    if (b.length < 4) return null;
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), n = dv.getUint32(0, true);
    if (b.length !== 4 + n * STEP_BYTES) return null;
    const log = new InputLog(Math.max(1, n));
    let o = 4;
    for (const col of [log.thr, log.brk, log.str]) for (let k = 0; k < n; k++, o += 4) col[k] = dv.getFloat32(o, true);
    log.flg.set(b.subarray(o, o + n));
    log.length = n;
    return log;
  }
}
