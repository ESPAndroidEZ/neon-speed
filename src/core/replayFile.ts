import { parseSnapshot, type GameSnapshot } from './gameSave';
import { InputLog } from './replayLog';

/** What the replay's physics header holds (game/replayRec ReplayPhysics), as plain data. */
export interface ReplayHeader { tuning: Record<string, unknown>; driving: Record<string, unknown>; handling: string; gearbox: { manual: boolean; forced: boolean } }

/** A replay as a file / upload: JSON with the input log as base64. About 30 KB per minute of racing before gzip. */
export interface ReplayFile { v: 1; app: 'neon-speed'; start: GameSnapshot; physics: ReplayHeader; log: string }

const toB64 = (b: Uint8Array): string => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = (s: string): Uint8Array => { const r = atob(s), b = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) b[i] = r.charCodeAt(i); return b; };

export function toReplayFile(start: GameSnapshot, physics: ReplayHeader, log: InputLog): ReplayFile {
  return { v: 1, app: 'neon-speed', start, physics, log: toB64(log.toBytes()) };
}

/** Validates untrusted data (a file someone sent): null for anything that is not a whole, current replay. Never throws. */
export function fromReplayFile(raw: unknown): { start: GameSnapshot; physics: ReplayHeader; log: InputLog } | null {
  try {
    const o = raw as Partial<ReplayFile> | null;
    if (!o || o.v !== 1 || o.app !== 'neon-speed' || typeof o.log !== 'string' || !o.physics || typeof o.physics !== 'object') return null;
    const start = parseSnapshot(o.start);
    const log = InputLog.fromBytes(fromB64(o.log));
    const p = o.physics;
    if (!start || !log || typeof p.tuning !== 'object' || typeof p.driving !== 'object' || typeof p.handling !== 'string' || typeof p.gearbox !== 'object') return null;
    return { start, physics: p, log };
  } catch {
    return null;
  }
}
