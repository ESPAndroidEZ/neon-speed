// Graphics audit: a FIXED list of camera spots (races on three maps in CLEAR/RAIN/SNOW at a straight and a corner,
// a close 3/4 view of the player car, the garage showroom, Free Drive at night) captured on LOW and/or HIGH, so a
// later run with another --tag gives exact before/after pairs. Per case it records main-scene draw calls and
// triangles and the median frame time over ~3 s (SwiftShader: compare RELATIVE numbers only, never phone fps).
// Determinism: tier, time of day (night) and look are fixed in the save; races are placed at a computed sample
// (straight = calmest stretch, corner = sharpest bend, both from track data) with the rivals placed ahead and the
// simulation paused; Free Drive is paused on arrival, then advanced by a fixed number of physics steps.
// Needs a dev server and LD_LIBRARY_PATH as in docs/skills.md section 5.
// Usage: node scripts/gfx-shots.mjs --tag before [--tier HIGH|LOW|both] [--only <case substring>] [--eval <page js>] [--base http://localhost:5173/]
//   -> logs/gfx/<tag>/<tier>/<case>.png (1280x720), logs/gfx/<tag>/<tier>-sheet.png, logs/gfx/<tag>/metrics.json
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const TAG = arg('--tag', 'before');
const TIER = arg('--tier', 'both').toLowerCase();
const ONLY = arg('--only', null);
const EVAL = arg('--eval', null); // experiment: JS run in the page right before capture, e.g. "__rbGame.d.engine.bloom.enabled=false"
const BASE = arg('--base', process.env.BASE ?? 'http://localhost:5173/').replace(/\/?$/, '/');
const TIERS = TIER === 'both' ? ['low', 'high'] : [TIER];
const OUT = `logs/gfx/${TAG}`;

// kind: race (chase camera, rivals ahead), close (3/4 front of the player car in a race), garage, roam (Free Drive)
const CASES = [
  { name: 'driftring-clear-corner', kind: 'race', track: 'drift-ring', w: 'clear', spot: 'corner' },
  { name: 'driftring-clear-straight', kind: 'race', track: 'drift-ring', w: 'clear', spot: 'straight' },
  { name: 'kestrel-clear-straight', kind: 'race', track: 'kestrel', w: 'clear', spot: 'straight' },
  { name: 'kestrel-rain-corner', kind: 'race', track: 'kestrel', w: 'rain', spot: 'corner' },
  { name: 'kestrel-snow-straight', kind: 'race', track: 'kestrel', w: 'snow', spot: 'straight' },
  { name: 'neon-clear-corner', kind: 'race', track: 'neon', w: 'clear', spot: 'corner' },
  { name: 'neon-rain-straight', kind: 'race', track: 'neon', w: 'rain', spot: 'straight' },
  { name: 'neon-snow-corner', kind: 'race', track: 'neon', w: 'snow', spot: 'corner' },
  { name: 'coast-clear-corner', kind: 'race', track: 'coast', w: 'clear', spot: 'corner' },
  { name: 'coast-rain-straight', kind: 'race', track: 'coast', w: 'rain', spot: 'straight' },
  { name: 'car-close-clear', kind: 'close', track: 'neon', w: 'clear', spot: 'straight' },
  { name: 'car-close-rain', kind: 'close', track: 'neon', w: 'rain', spot: 'straight' },
  { name: 'garage-supra', kind: 'garage', car: 'supra' },
  { name: 'garage-civic', kind: 'garage', car: 'civic' },
  { name: 'roam-downtown-clear', kind: 'roam', district: 'downtown', w: 'clear' },
  { name: 'roam-downtown-rain', kind: 'roam', district: 'downtown', w: 'rain' },
  { name: 'roam-strip-clear', kind: 'roam', district: 'strip', w: 'clear' },
  { name: 'roam-strip-rain', kind: 'roam', district: 'strip', w: 'rain' },
  { name: 'roam-harbour-clear', kind: 'roam', district: 'harbour', w: 'clear' },
].filter((c) => !ONLY || c.name.includes(ONLY));

const url = (c) => {
  if (c.kind === 'garage') return `${BASE}?probe&lang=en&car=${c.car}&screen=garage`;
  if (c.kind === 'roam') return `${BASE}?probe&lang=en&car=supra&roam=${c.district}&w=${c.w}&wi=1`;
  return `${BASE}?skip&probe&lang=en&ai=3&car=supra&track=${c.track}&w=${c.w}&wi=1&ff=5`;
};
const frames = (page, n) => page.evaluate((n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r(null) : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

// Race: pick the spot from track data, put the player there and three rivals ahead (staggered left/right), pause.
const placeRace = (page, c) => page.evaluate(({ spot, close }) => {
  const g = window.__rbGame, s = g.d.world.track.samples, n = s.length;
  const W = 8, curv = s.map((_, i) => { const a = s[i].tangent, b = s[(i + W) % n].tangent; return Math.abs(Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z)); });
  let idx = 0, best = spot === 'corner' ? -1 : 9;
  for (let i = Math.floor(n * 0.1); i < Math.floor(n * 0.7); i++) {
    if (spot === 'corner') { if (curv[i] > best) { best = curv[i]; idx = i; } continue; }
    let m = 0; for (let k = -2 * W; k < 2 * W; k++) m = Math.max(m, curv[(i + k + n) % n]);
    if (m < best) { best = m; idx = i; }
  }
  const at = spot === 'corner' ? idx - 12 : idx; // stop ~36 m before the apex so the bend is in view
  g.weatherIntensity = 1;
  const rivals = g.rm.racers.filter((r) => !r.isPlayer);
  rivals.forEach((r, k) => { r.contact.place(r.car, at + (close ? 3 : 5) + k * 4, [2.6, -2.6, 0.8][k % 3]); r.laps.teleport?.(r.contact.hit.index); });
  const p = g.rm.player; p.contact.place(p.car, at); p.laps.teleport?.(p.contact.hit.index);
  g.views.update(0, 0); g.syncView(true); g.paused = true;
  return at;
}, { spot: c.spot, close: c.kind === 'close' });

// Close view: a frame callback registered last overrides the chase camera with a fixed 3/4 front-left pose.
const closeCam = (page) => page.evaluate(() => {
  const g = window.__rbGame, e = g.d.engine, cam = e.camera;
  e.onFrame(() => {
    const v = g.views.views[0], h = v.heading, fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h), y = v.holder.position.y;
    cam.position.set(v.x + fx * 3.6 + lx * 2.8, y + 1.15, v.z + fz * 3.6 + lz * 2.8);
    cam.lookAt(v.x + fx * 0.3, y + 0.55, v.z + fz * 0.3);
    cam.fov = 42; cam.updateProjectionMatrix();
  });
});

const hookRender = (page) => page.evaluate(() => {
  const e = window.__rbGame.d.engine, r = e.renderer, orig = r.render.bind(r);
  window.__gfx = { calls: 0, tris: 0, dts: [], last: performance.now(), rec: false };
  r.render = (s, c) => { orig(s, c); if (s === e.scene) { window.__gfx.calls = r.info.render.calls; window.__gfx.tris = r.info.render.triangles; } };
  const tick = (t) => { if (window.__gfx.rec) window.__gfx.dts.push(t - window.__gfx.last); window.__gfx.last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});

async function shoot(browser, tier, c) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.route('**/api/*.php*', (r) => r.fulfill({ json: { keys: {}, now: 1 } }));
  await ctx.addInitScript((q) => {
    localStorage.setItem('rb-lang', 'en');
    localStorage.setItem('racers-blood-save-v1', JSON.stringify({ settings: { quality: q, autoQuality: false, lang: 'en', muted: true, tod: 'night', look: 'neon', raceIntro: false } }));
  }, tier);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const row = { case: c.name, tier, ok: false };
  try {
    await page.goto(url(c), { waitUntil: 'load', timeout: 120000 });
    if (c.kind === 'garage') {
      await page.waitForFunction(() => window.__rbGame?.state === 'MENU', null, { timeout: 120000 });
      await page.evaluate(() => { window.__rbGame.showroomCam.fixedAngle = 0.5 + 0.7; });
      await frames(page, 10); await page.waitForTimeout(5000); // car GLB and environment
    } else if (c.kind === 'roam') {
      await page.waitForFunction(() => window.__rbGame?.state === 'FREEROAM' && ((window.__rbGame.paused = true), true), null, { timeout: 120000, polling: 'raf' });
      await page.waitForTimeout(7000); // the city is generated and primed
      await page.evaluate(() => { const g = window.__rbGame; g.weatherIntensity = 1; g.paused = false; g.fastForward(3); g.paused = true; });
      await frames(page, 10); await page.waitForTimeout(2500);
    } else {
      await page.waitForFunction(() => window.__rbGame?.state === 'RACING', null, { timeout: 120000 });
      row.sample = await placeRace(page, c);
      if (c.kind === 'close') await closeCam(page);
      await frames(page, 10); await page.waitForTimeout(3000); // camera settles, rain/snow particles fill in
    }
    if (EVAL) { await page.evaluate(EVAL); await frames(page, 5); }
    await hookRender(page);
    await frames(page, 5);
    await page.evaluate(() => { window.__gfx.rec = true; });
    await page.waitForTimeout(3000);
    const m = await page.evaluate(() => { const d = window.__gfx.dts.slice().sort((a, b) => a - b); return { calls: window.__gfx.calls, tris: window.__gfx.tris, ms: d[Math.floor(d.length / 2)] ?? 0, n: d.length, dyn: window.__rbGame.d.engine.dynScale, q: JSON.parse(localStorage.getItem('racers-blood-save-v1') ?? '{}').settings?.quality }; });
    await page.screenshot({ path: `${OUT}/${tier}/${c.name}.png`, timeout: 120000 });
    Object.assign(row, { ok: true, calls: m.calls, tris: m.tris, frameMs: +m.ms.toFixed(1), frames: m.n, dynScale: m.dyn, savedTier: m.q });
    if (m.q !== tier) row.note = `tier in save is ${m.q}`;
  } catch (e) { row.error = String(e.message ?? e).split('\n')[0]; }
  if (errors.length) row.pageErrors = errors.slice(0, 3);
  await ctx.close();
  return row;
}

async function sheet(browser, tier, rows) {
  const done = rows.filter((r) => r.tier === tier && r.ok && existsSync(`${OUT}/${tier}/${r.case}.png`));
  if (!done.length) return;
  const COLS = 4, TW = 480, TH = 270;
  const fig = (r) => `<figure><img src="data:image/png;base64,${readFileSync(`${OUT}/${tier}/${r.case}.png`).toString('base64')}"><figcaption>${r.case} · ${tier.toUpperCase()} · ${r.calls} calls · ${(r.tris / 1000).toFixed(0)}k tris · ${r.frameMs} ms</figcaption></figure>`;
  const html = `<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(${COLS},${TW}px)"><style>figure{margin:0;position:relative}img{width:${TW}px;height:${TH}px;display:block}figcaption{position:absolute;left:0;top:0;padding:2px 6px;background:rgba(0,0,0,.65);color:#fff;font:12px monospace}</style>${done.map(fig).join('')}</body>`;
  const page = await browser.newPage({ viewport: { width: COLS * TW, height: TH * Math.ceil(done.length / COLS) } });
  await page.setContent(html);
  await page.screenshot({ path: `${OUT}/${tier}-sheet.png`, fullPage: true });
  await page.close();
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const metricsFile = `${OUT}/metrics.json`;
const prev = existsSync(metricsFile) ? JSON.parse(readFileSync(metricsFile, 'utf8')) : [];
const rows = [];
for (const tier of TIERS) {
  mkdirSync(`${OUT}/${tier}`, { recursive: true });
  for (const c of CASES) {
    const r = await shoot(browser, tier, c);
    rows.push(r);
    console.log(`${tier.padEnd(4)} ${c.name.padEnd(24)} ${r.ok ? `calls ${String(r.calls).padStart(4)}  tris ${(r.tris / 1000).toFixed(0).padStart(5)}k  frame ${String(r.frameMs).padStart(6)} ms${r.sample !== undefined ? `  @${r.sample}` : ''}` : `FAILED ${r.error}`}${r.pageErrors ? `  pageErrors: ${r.pageErrors[0]}` : ''}`);
  }
}
// keep rows of cases/tiers not re-run (e.g. --only), replace the re-run ones
const merged = [...prev.filter((p) => !rows.some((r) => r.case === p.case && r.tier === p.tier)), ...rows];
writeFileSync(metricsFile, JSON.stringify(merged, null, 1));
for (const tier of TIERS) await sheet(browser, tier, merged);
await browser.close();
console.log(`\n| case | tier | draw calls | tris | frame ms |\n|---|---|---|---|---|`);
for (const r of rows) console.log(`| ${r.case} | ${r.tier.toUpperCase()} | ${r.ok ? r.calls : '-'} | ${r.ok ? `${(r.tris / 1000).toFixed(0)}k` : '-'} | ${r.ok ? r.frameMs : r.error} |`);
console.log(`\nwrote ${OUT}/ (${rows.filter((r) => r.ok).length}/${rows.length} captured)`);
process.exit(rows.every((r) => r.ok) ? 0 : 1);
