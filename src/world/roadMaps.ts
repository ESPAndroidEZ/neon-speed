import { CanvasTexture, RepeatWrapping } from 'three';
import { createRng } from '../core/rng';

const W = 512, H = 1024;

/**
 * Surface maps for the asphalt of world/textures makeRoadTexture (graphics step 3, 2026-12-08): the SAME features in the
 * same places (the random sequence is replayed), so the colour, the roughness and the relief line up.
 *  - roughness (G channel, three reads green): matte grain, rougher cracks, SMOOTHER worn wheel tracks and oil stains, so
 *    in the rain the tracks shine like real wet asphalt and the rest stays matte (one even mirror sheen before);
 *  - normal: grain, patch edges and cracks catch the light (HIGH / MEDIUM only; LOW skips the extra texture fetch).
 * Built once per map; plain canvas, no downloads.
 */
export function makeRoadSurface(): { rough: CanvasTexture; normal: CanvasTexture } {
  const rnd = createRng(99);
  const rc = document.createElement('canvas'), hc = document.createElement('canvas');
  rc.width = hc.width = W;
  rc.height = hc.height = H;
  const r = rc.getContext('2d') as CanvasRenderingContext2D, h = hc.getContext('2d') as CanvasRenderingContext2D;
  r.fillStyle = 'rgb(240,240,240)'; r.fillRect(0, 0, W, H); // ~0.94: the plain surface keeps the tuned roughness
  h.fillStyle = 'rgb(128,128,128)'; h.fillRect(0, 0, W, H);
  for (let i = 0; i < 26000; i++) { // grain (same rnd() calls as the colour map)
    const v = 18 + rnd() * 30, x = rnd() * W, y = rnd() * H, w = 1 + rnd() * 2, hh = 1 + rnd() * 2;
    const k = (v - 18) / 30;
    r.fillStyle = `rgba(${220 + k * 35},${220 + k * 35},${220 + k * 35},0.5)`; r.fillRect(x, y, w, hh);
    h.fillStyle = `rgba(${110 + k * 60},${110 + k * 60},${110 + k * 60},0.6)`; h.fillRect(x, y, w, hh);
  }
  for (let i = 0; i < 14; i++) { // patches: smoother new tarmac, slightly raised edge
    rnd();
    const x = rnd() * 440, y = rnd() * 960, w = 40 + rnd() * 120, hh = 30 + rnd() * 110;
    r.fillStyle = 'rgba(205,205,205,0.6)'; r.fillRect(x, y, w, hh);
    h.strokeStyle = 'rgba(175,175,175,0.9)'; h.lineWidth = 2; h.strokeRect(x, y, w, hh);
  }
  r.strokeStyle = 'rgb(255,255,255)'; h.strokeStyle = 'rgb(40,40,40)';
  r.lineWidth = 2; h.lineWidth = 1.6;
  for (let i = 0; i < 40; i++) { // cracks: rough and sunk
    let x = rnd() * W, y = rnd() * H;
    r.beginPath(); h.beginPath(); r.moveTo(x, y); h.moveTo(x, y);
    for (let k = 0; k < 8; k++) { x += (rnd() - 0.5) * 30; y += rnd() * 26; r.lineTo(x, y); h.lineTo(x, y); }
    r.stroke(); h.stroke();
  }
  for (let i = 0; i < 10; i++) { // oil stains: smooth
    const x = 60 + rnd() * 390, y = rnd() * H;
    const g = r.createRadialGradient(0, 0, 0, 0, 0, 40);
    g.addColorStop(0, 'rgba(110,110,110,0.85)'); g.addColorStop(1, 'rgba(110,110,110,0)');
    r.save(); r.translate(x, y); r.scale(1, 1.8); r.fillStyle = g; r.fillRect(-40, -40, 80, 80); r.restore();
  }
  r.fillStyle = 'rgba(140,140,140,0.7)'; // worn wheel tracks: polished by tyres
  r.fillRect(150, 0, 34, H); r.fillRect(328, 0, 34, H);
  const rough = new CanvasTexture(rc), normal = new CanvasTexture(toNormal(hc, 1.3));
  for (const t of [rough, normal]) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; }
  return { rough, normal };
}

/** Height (grey) canvas -> tangent-space normal map (Sobel), wrapping at the edges like the tiled road. */
function toNormal(hc: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const src = (hc.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, W, H).data;
  const out = document.createElement('canvas');
  out.width = W; out.height = H;
  const o = out.getContext('2d') as CanvasRenderingContext2D, img = o.createImageData(W, H), d = img.data;
  const at = (x: number, y: number): number => src[((((y + H) % H) * W + ((x + W) % W)) << 2)] / 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * W + x) << 2;
    d[i] = ((-dx / l) * 0.5 + 0.5) * 255; d[i + 1] = ((-dy / l) * 0.5 + 0.5) * 255; d[i + 2] = ((1 / l) * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  o.putImageData(img, 0, 0);
  return out;
}
