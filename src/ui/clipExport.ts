import { AUDIO_OUT } from '../audio/audioBus';

/** Best container the browser can record, MP4 first (shares everywhere), then WebM. Null: no MediaRecorder here. */
export function clipMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const m of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']) if (MediaRecorder.isTypeSupported(m)) return m;
  return null;
}

/**
 * Records the game canvas (not the DOM bar on top of it) plus the game's audio mix while `run` plays something, and
 * resolves with the clip when `done()` turns true. ~8 Mbit/s video. One clip at a time; never throws (null on failure).
 */
export async function recordClip(canvas: HTMLCanvasElement, run: () => void, done: () => boolean, maxSecs = 20): Promise<Blob | null> {
  const mime = clipMime();
  if (!mime || typeof canvas.captureStream !== 'function') return null;
  const stream = canvas.captureStream(60);
  const bus = AUDIO_OUT.bus;
  let tap: MediaStreamAudioDestinationNode | null = null;
  try {
    if (bus) { tap = bus.ctx.createMediaStreamDestination(); bus.meter.connect(tap); for (const tr of tap.stream.getAudioTracks()) stream.addTrack(tr); }
  } catch { tap = null; } // a silent clip is still a clip
  const parts: Blob[] = [];
  let rec: MediaRecorder;
  try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 }); } catch { return null; }
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  const stopped = new Promise<void>((res) => { rec.onstop = () => res(); });
  rec.start(500);
  run();
  const t0 = performance.now();
  await new Promise<void>((res) => { const id = window.setInterval(() => { if (done() || performance.now() - t0 > maxSecs * 1000 * 8) { window.clearInterval(id); res(); } }, 100); });
  rec.stop();
  await stopped;
  for (const tr of stream.getTracks()) tr.stop();
  if (tap && bus) try { bus.meter.disconnect(tap); } catch { /* already gone */ }
  return parts.length ? new Blob(parts, { type: mime.split(';')[0] }) : null;
}

/** Saves or shares the clip: the phone share sheet when it takes files, else a download. */
export async function deliverClip(blob: Blob): Promise<'shared' | 'saved'> {
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  const name = `neon-speed-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${ext}`;
  const file = new File([blob], name, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: 'Neon Speed' }); return 'shared'; } catch { /* cancelled: fall back to a download */ }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  return 'saved';
}
