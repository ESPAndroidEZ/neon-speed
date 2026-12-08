// UI probe: open a screen, run optional clicks, then evaluate an expression in the page and print it.
// node tests/lab/ui-probe.mjs --base http://localhost:5176/ --vp 844x390 --q '?screen=main' --click 'Street events' --eval 'getComputedStyle(document.querySelector(".rb-events")).background'
import { chromium } from 'playwright';
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const [w, h] = arg('--vp', '844x390').replace('r', '').split('x').map(Number);
const touch = w < 1100;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch && w < 1000 });
await ctx.route('**/api/*.php*', (r) => r.fulfill({ json: { keys: {}, now: 1 } }));
await ctx.addInitScript((lang) => {
  localStorage.setItem('rb-lang', lang); localStorage.setItem('rb-howto', '1');
  localStorage.setItem('racers-blood-save-v1', JSON.stringify({ cash: 12500, settings: { quality: 'low', autoQuality: false, lang, muted: true } }));
  localStorage.setItem('rb-controls', JSON.stringify({ v: 1, scheme: 'wheel', autoGas: true, chosen: true, tutorialSeen: true, seen: ['tilt', 'wheel', 'buttons'], layout: {}, btnScale: 1 }));
}, arg('--lang', 'en'));
const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 200)));
await p.goto(arg('--base', 'http://localhost:5176/') + arg('--q', '?screen=main') + (arg('--vp', '').endsWith('r') ? '&rotlab' : ''), { timeout: 120000 });
await p.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 90000 });
await p.waitForTimeout(Number(arg('--wait', 2500)));
for (const c of (arg('--click', '') || '').split('|').filter(Boolean)) { await p.getByRole('button', { name: new RegExp(c, 'i') }).first().click({ timeout: 20000 }); await p.waitForTimeout(1500); }
const ev = arg('--eval', '');
if (ev) console.log(JSON.stringify(await p.evaluate(ev), null, 1));
const shot = arg('--shot', '');
if (shot) await p.screenshot({ path: shot });
await b.close();
