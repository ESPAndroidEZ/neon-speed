import { toReplayFile, type ReplayFile, type ReplayHeader } from '../core/replayFile';
import type { Replay } from '../game/replayRec';

/** Upload limit of api/replay.php (base64 of the gzipped JSON). About 25 minutes of racing. */
export const REPLAY_MAX = 1_000_000;

export function replayFileOf(rep: Replay | null): ReplayFile | null {
  return rep && rep.log.length > 0 ? toReplayFile(rep.start, rep.physics as unknown as ReplayHeader, rep.log) : null;
}

/** gzip + base64 of the replay JSON (CompressionStream; null where the browser has none or it is too big). */
export async function packReplay(rep: Replay | null): Promise<string | null> {
  const f = replayFileOf(rep);
  if (!f || typeof CompressionStream === 'undefined') return null;
  const gz = new Uint8Array(await new Response(new Blob([JSON.stringify(f)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  let s = '';
  for (let i = 0; i < gz.length; i += 0x8000) s += String.fromCharCode(...gz.subarray(i, i + 0x8000));
  const b64 = btoa(s);
  return b64.length <= REPLAY_MAX ? b64 : null;
}

/** Attaches the packed replay to feedback message `id` (api/replay.php accepts it only from the same sender within 10 min). */
export async function sendReplay(api: string, id: number, data: string): Promise<boolean> {
  try {
    const res = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, data }) });
    return res.ok;
  } catch {
    return false;
  }
}
