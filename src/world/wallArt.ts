import { EVENTS } from '../data/story';

/** Draw a stylised red hand (palm, thumb and four fingers) centred at (x, y); `s` is the palm height in pixels. */
export function drawHandprint(g: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, color: string, alpha = 1): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.globalAlpha = alpha;
  g.fillStyle = color;
  const el = (cx: number, cy: number, rx: number, ry: number, r = 0): void => {
    g.beginPath();
    g.ellipse(cx * s, cy * s, rx * s, ry * s, r, 0, Math.PI * 2);
    g.fill();
  };
  el(0, 0.1, 0.3, 0.34); // palm
  el(-0.17, -0.42, 0.065, 0.24, -0.15); // fingers, little to index
  el(-0.06, -0.52, 0.065, 0.28, -0.04);
  el(0.06, -0.52, 0.065, 0.28, 0.04);
  el(0.17, -0.42, 0.065, 0.24, 0.15);
  el(0.36, 0.0, 0.075, 0.2, 1.05); // thumb
  g.restore();
}

/**
 * Draw the Red Hand Wall: one red handprint per passed event, faint outlines for the rest. A canvas narrower than 2:1
 * puts the prints in two rows with bigger names (the Crew screen on phones); `head` / `name` let the menu translate.
 */
export function drawWall(canvas: HTMLCanvasElement, passed: number, head = 'EVERY STREET REMEMBERS WHO BLED FOR IT', name = (s: string): string => s): void {
  const g = canvas.getContext('2d');
  if (!g) return;
  const w = canvas.width;
  const hgt = canvas.height;
  g.fillStyle = '#1b1416';
  g.fillRect(0, 0, w, hgt);
  for (let y = 0; y < hgt; y += 24) { // brick courses
    g.fillStyle = y % 48 === 0 ? '#241a1c' : '#20171a';
    for (let x = (y % 48 === 0 ? 0 : -30); x < w; x += 60) g.fillRect(x + 1, y + 1, 58, 22);
  }
  const n = EVENTS.length, cols = w / hgt >= 2 ? n : Math.ceil(n / 2), rows = Math.ceil(n / cols);
  const top = hgt * (rows > 1 ? 0.14 : 0.2), cellH = (hgt - top) / rows;
  g.fillStyle = '#e8dcd8';
  g.textAlign = 'center';
  let fs = Math.round(hgt * (rows > 1 ? 0.07 : 0.1));
  g.font = `900 ${fs}px system-ui,sans-serif`;
  while (fs > 10 && g.measureText(head).width > w * 0.94) g.font = `900 ${--fs}px system-ui,sans-serif`; // the headline always fits
  g.fillText(head, w / 2, top * 0.7);
  EVENTS.forEach((ev, i) => {
    const x = (w / cols) * ((i % cols) + 0.5);
    const y = top + cellH * Math.floor(i / cols);
    if (i < passed) {
      drawHandprint(g, x, y + cellH * 0.45, cellH * 0.62, (i - 1.5) * 0.12, '#d4141c');
      drawHandprint(g, x + 3, y + cellH * 0.45 + 2, cellH * 0.62, (i - 1.5) * 0.12, '#ff3b3b', 0.35);
    } else drawHandprint(g, x, y + cellH * 0.45, cellH * 0.62, 0, '#ffffff', 0.07);
    g.fillStyle = i < passed ? '#ffd0d0' : '#8a7a7c';
    g.font = `700 ${Math.round(cellH * (rows > 1 ? 0.1 : 0.07))}px system-ui,sans-serif`;
    g.fillText(name(ev.title), x, y + cellH * 0.93);
  });
}
