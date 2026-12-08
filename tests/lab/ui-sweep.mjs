// UI sweep: screenshots + DOM audit of every menu / HUD screen at many viewports (EN or ES).
// node tests/lab/ui-sweep.mjs --base http://localhost:5176/ --tag before [--vps 360x640,844x390] [--lang es] [--only main,garage] [--jobs 3]
// Viewport "390x844r" = 390x844 with ?rotlab (the turned landscape page). Shots: logs/ui-fable/<tag>/<vp>[-es]/<screen>.png (<= 1280 px wide),
// audit lines: logs/ui-fable/<tag>/audit[-es].txt (out of screen, small touch targets, tiny text, clipped text, overlaps).
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { mkdirSync, appendFileSync, writeFileSync } from 'node:fs';
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const BASE = arg('--base', 'http://localhost:5176/');
const TAG = arg('--tag', 'now');
const LANG = arg('--lang', 'en');
const ONLY = arg('--only', '');
const VPS = arg('--vps', '360x640,390x844,390x844r,740x360,844x390,932x430,768x1024,1024x768,1366x768,1920x1080,2560x1080,3840x2160').split(',');
const ROOT = `logs/ui-fable/${TAG}`;
const L = (en, es) => new RegExp(`^\\s*(${en}|${es})`, 'i');
const click = (re, wait = 1200) => async (p) => { await p.getByRole('button', { name: re }).first().click({ timeout: 20000 }); await p.waitForTimeout(wait); };
const bottom = async (p) => { await p.evaluate(() => { for (const e of document.querySelectorAll('.rb-layer,.rb-layer *')) if (e.scrollHeight > e.clientHeight + 5 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) e.scrollTop = 1e6; }); await p.waitForTimeout(500); };
const seq = (...fs) => async (p) => { for (const f of fs) await f(p); };
const RACE = '?skip&ai=3&probe&ff=3';
const SCREENS = [
  { name: 'title', q: '?probe' },
  { name: 'chooser', q: '?chooser', fresh: true },
  { name: 'main', q: '?screen=main' },
  { name: 'story', q: '?screen=story' },
  { name: 'story-bottom', q: '?screen=story', act: bottom },
  { name: 'maps', q: '?screen=maps' },
  { name: 'maps-city', q: '?screen=maps', act: seq(click(L('City circuits', 'Circuitos de la ciudad'), 4000), bottom) },
  { name: 'weather', q: '?screen=maps', act: async (p) => { await p.locator('.rb-card.rb-pick').first().click(); await p.waitForTimeout(1200); } },
  { name: 'duels', q: '?screen=maps', act: click(L('Rival duels', 'Duelos de rivales')) },
  { name: 'events', q: '?screen=main', act: click(L('Street events', 'Eventos callejeros'), 2500) },
  { name: 'garage', q: '?screen=garage' },
  { name: 'garage-look', q: '?screen=garage', act: click(L('Look & details', 'Aspecto y detalles')) },
  { name: 'garage-look-bottom', q: '?screen=garage', act: seq(click(L('Look & details', 'Aspecto y detalles')), bottom) },
  { name: 'tune', q: '?screen=tune' },
  { name: 'tune-bottom', q: '?screen=tune', act: bottom },
  { name: 'settings', q: '?screen=settings' },
  { name: 'settings-bottom', q: '?screen=settings', act: bottom },
  { name: 'settings-adv', q: '?screen=settings', act: click(L('Advanced$', 'Avanzado$')) },
  { name: 'settings-adv-bottom', q: '?screen=settings', act: seq(click(L('Advanced$', 'Avanzado$')), bottom) },
  { name: 'layout-editor', q: '?screen=settings', touch: true, act: async (p) => { const b = p.getByRole('button', { name: L('Move buttons', 'Mover botones') }).first(); if (!(await b.isVisible().catch(() => false))) await click(L('Advanced$', 'Avanzado$'))(p); await click(L('Move buttons', 'Mover botones'), 2000)(p); } },
  { name: 'crew', q: '?screen=crew' },
  { name: 'crew-bottom', q: '?screen=crew', act: bottom },
  { name: 'howto', q: '?screen=crew', act: click(L('How to play', 'Cómo se juega'), 1500) },
  { name: 'feedback', q: '?screen=crew', act: click(L('Feedback & support', 'Opiniones y apoyo'), 1500) },
  { name: 'online', q: '?screen=online', wait: 3000 },
  { name: 'load', q: '?skip&ai=1&pause=load&ff=1&probe', race: true },
  { name: 'pause', q: '?skip&ai=1&pause=menu&ff=1&probe', race: true },
  { name: 'results', q: '?skip&ai=1&results&ff=1&probe', race: true },
  { name: 'race', q: RACE, race: true, wait: 1500 },
  { name: 'race-tilt', q: RACE, race: true, scheme: 'tilt', touch: true, wait: 1500 },
  { name: 'race-buttons', q: RACE, race: true, scheme: 'buttons', touch: true, wait: 1500 },
  { name: 'replay', q: '?skip&ai=1&results&ff=4&probe', race: true, act: click(L('Watch replay', 'Ver repetición'), 4000) },
  { name: 'photo', q: '?skip&ai=1&results&ff=4&probe', race: true, act: seq(click(L('Watch replay', 'Ver repetición'), 3000), click(L('Photo mode', 'Modo foto'), 3000)) },
  { name: 'dialogue', q: '?event=warmup&probe', wait: 5000 },
  { name: 'roam', q: '?roam=downtown&probe', wait: 14000 },
  { name: 'roam-map', q: '?roam=downtown&probe', wait: 14000, act: async (p) => { await p.keyboard.press('KeyM'); await p.waitForTimeout(1500); } },
];

function downscale(buf, max = 1280) {
  const src = PNG.sync.read(buf);
  if (src.width <= max) return buf;
  const k = src.width / max, w = max, h = Math.round(src.height / k), dst = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const si = (Math.floor(y * k) * src.width + Math.floor(x * k)) * 4, di = (y * w + x) * 4;
    for (let c = 0; c < 4; c++) dst.data[di + c] = src.data[si + c];
  }
  return PNG.sync.write(dst);
}

/** In-page audit: text or buttons outside the screen, touch targets < 44 px, text < 11 px on screen, clipped text, overlapping buttons. */
function audit(touch) {
  const W = innerWidth, H = innerHeight, out = [], small = [], tiny = [], clip = [], overlap = [], caps = [];
  const name = (el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${(el.textContent || el.value || '').trim().slice(0, 24)}"`;
  const vis = (el) => { for (let p = el; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return false; } return true; };
  const zoomOf = (el) => { let z = 1; for (let p = el; p && p !== document.documentElement; p = p.parentElement) z *= Number(getComputedStyle(p).zoom) || 1; return z; };
  const clickables = [];
  for (const el of document.body.querySelectorAll('*')) {
    if (/^(CANVAS|STYLE|SCRIPT|svg|path)$/i.test(el.tagName)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || !vis(el)) continue;
    const cs = getComputedStyle(el);
    let clipped = false;
    for (let c = el.parentElement; c && c !== document.body; c = c.parentElement) { const s = getComputedStyle(c); if (/(auto|scroll|hidden)/.test(s.overflow + s.overflowX + s.overflowY)) { clipped = true; break; } }
    const txt = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
    const isClick = el.tagName === 'BUTTON' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type !== 'hidden') || el.matches('.rb-pick,[role=button],.rb-tc .b') || (cs.cursor === 'pointer' && !el.parentElement?.closest('button,label,.rb-pick') && getComputedStyle(el.parentElement ?? el).cursor !== 'pointer');
    if ((txt || isClick) && !clipped && (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1)) out.push(`${name(el)} [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}]`);
    if (txt) {
      const px = parseFloat(cs.fontSize) * zoomOf(el);
      if (px < 11.5) tiny.push(`${name(el).slice(0, 34)} ${px.toFixed(1)}px`);
      if (cs.textTransform === 'uppercase' && txt.length > 44 && parseFloat(cs.letterSpacing) >= 1.5) caps.push(`${name(el).slice(0, 34)} (${txt.length} ch)`);
      if (el.scrollWidth > el.clientWidth + 2 && /(hidden|clip)/.test(cs.overflowX + cs.overflow) && el.clientWidth > 0 && cs.textOverflow !== 'ellipsis') clip.push(`${name(el).slice(0, 34)} ${el.clientWidth}<${el.scrollWidth}`);
    }
    if (isClick && el.type !== 'checkbox') {
      if (touch && (r.width < 43.5 || r.height < 43.5) && !(el.tagName === 'INPUT' && el.type === 'range' && r.height >= 30)) small.push(`${name(el).slice(0, 34)} ${Math.round(r.width)}x${Math.round(r.height)}`);
      clickables.push([el, r]);
    }
  }
  for (let i = 0; i < clickables.length; i++) for (let j = i + 1; j < clickables.length; j++) {
    const [a, ra] = clickables[i], [b, rb] = clickables[j];
    if (a.contains(b) || b.contains(a)) continue;
    const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    if (ix > 4 && iy > 4) overlap.push(`${name(a).slice(0, 26)} x ${name(b).slice(0, 26)}`);
  }
  const u = (a, n = 6) => [...new Set(a)].slice(0, n);
  return { scroll: document.scrollingElement.scrollWidth > W + 1 ? 'H' : '', out: u(out), small: u(small, 8), tiny: u(tiny, 8), caps: u(caps, 4), clip: u(clip, 4), overlap: u(overlap, 4) };
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
mkdirSync(ROOT, { recursive: true });
const LOG = `${ROOT}/audit${LANG === 'es' ? '-es' : ''}.txt`;
async function run(vp) {
  const rot = vp.endsWith('r');
  const [width, height] = vp.replace('r', '').split('x').map(Number);
  const touch = width < 1100 || rot;
  const dir = `${ROOT}/${vp}${LANG === 'es' ? '-es' : ''}`;
  mkdirSync(dir, { recursive: true });
  for (const s of SCREENS) {
    if (ONLY && !ONLY.split(',').includes(s.name)) continue;
    if (s.touch && !touch) continue;
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch && width < 1000, deviceScaleFactor: 1 });
    await ctx.route('**/api/*.php*', (r) => r.fulfill({ json: { keys: {}, now: 1 } }));
    await ctx.addInitScript(([lang, scheme, fresh]) => {
      localStorage.setItem('rb-lang', lang); localStorage.setItem('rb-howto', '1');
      localStorage.setItem('racers-blood-save-v1', JSON.stringify({ cash: 12500, settings: { quality: 'low', autoQuality: false, lang, muted: true } }));
      if (!fresh) localStorage.setItem('rb-controls', JSON.stringify({ v: 1, scheme, autoGas: true, chosen: true, tutorialSeen: true, seen: ['tilt', 'wheel', 'buttons'], layout: {}, btnScale: 1 }));
    }, [LANG, s.scheme ?? 'wheel', !!s.fresh]);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 140)));
    let a = null, note = '';
    try {
      const q = `${s.q}&lang=${LANG}${rot ? '&rotlab' : ''}`;
      const t0 = Date.now();
      await page.goto(BASE + q, { waitUntil: 'load', timeout: 120000 });
      await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 90000 });
      if (s.race) for (let t = 0; t < 60; t++) { if (await page.evaluate(() => !!window.__rbProbe && window.__rbProbe().state !== 'MENU').catch(() => false)) break; await page.waitForTimeout(500); }
      await page.waitForTimeout(s.wait ?? 2200);
      if (s.act) await s.act(page);
      a = await page.evaluate(audit, touch);
      writeFileSync(`${dir}/${s.name}.png`, downscale(await page.screenshot({ timeout: 120000 })));
      note = `${((Date.now() - t0) / 1000).toFixed(0)}s`;
    } catch (e) { note = 'FAILED ' + String(e).split('\n')[0].slice(0, 140); }
    const bits = a ? Object.entries(a).filter(([, v]) => v && v.length).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join('; ') : v}`) : [];
    const line = `${vp.padEnd(10)} ${s.name.padEnd(19)} ${note.padEnd(5)} ${bits.join(' | ')}${errors.length ? ' | ERR ' + errors[0] : ''}`;
    console.log(line);
    appendFileSync(LOG, line + '\n');
    await ctx.close();
  }
}
const queue = [...VPS];
await Promise.all(Array.from({ length: Number(arg('--jobs', 3)) }, async () => { while (queue.length) await run(queue.shift()); }));
await browser.close();
