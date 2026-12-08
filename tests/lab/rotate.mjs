// Forced landscape lab: a phone held upright (390x844 portrait) with the turned page forced on (?rotlab). The race must
// stay landscape (canvas wider than tall), keep running (no pause), steer the right way from a drag in the game's own
// space, and show the touch-wheel layout with the handbrake next to the gas. Needs `npm run dev`.
// Usage: node tests/lab/rotate.mjs  -> logs/rotate/*.png, ALL PASS
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:5173';
mkdirSync('logs/rotate', { recursive: true });
let failed = 0;
const check = (n, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${info ? `  (${info})` : ''}`); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await page.route('**/api/*.php*', (r) => r.fulfill({ json: { keys: {}, now: 1 } }));
await page.addInitScript(() => {
  localStorage.setItem('rb-lang', 'en'); localStorage.setItem('rb-howto', '1');
  localStorage.setItem('racers-blood-save-v1', JSON.stringify({ settings: { quality: 'low', autoQuality: false, lang: 'en', muted: true, raceIntro: false } }));
  localStorage.setItem('rb-controls', JSON.stringify({ v: 1, scheme: 'wheel', autoGas: true, chosen: true, seen: ['wheel'], layout: {}, btnScale: 1 }));
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${BASE}/?skip&probe&rotlab&track=kestrel&lang=en`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__rbGame?.state === 'RACING', null, { timeout: 120000 });
await page.waitForTimeout(4000);
const st = await page.evaluate(() => { const c = document.querySelector('#app canvas'); return { cls: document.documentElement.className, w: c.width, h: c.height, paused: window.__rbGame.paused, state: window.__rbGame.state }; });
check('portrait phone: the page is drawn turned (landscape for the player)', /rb-rot(90|-90)/.test(st.cls), st.cls);
check('the canvas is landscape (wider than tall)', st.w > st.h, `${st.w}x${st.h}`);
check('the race keeps running (no pause, no rotate card)', st.state === 'RACING' && !st.paused, `${st.state}, paused ${st.paused}`);
await page.screenshot({ path: 'logs/rotate/portrait-turned.png' });
// the touch wheel: a drag to the player's RIGHT must steer right (steer < 0), to the left steer left (> 0)
const z = await page.locator('.rb-tc .zone').boundingBox();
const rot = st.cls.includes('rb-rot-90') ? -90 : 90;
const cx = z.x + z.width / 2, cy = z.y + z.height / 2;
// in the turned page "right" for the player is +y on the screen for +90, -y for -90
const right = rot === 90 ? [0, 45] : [0, -45];
const steerAt = async (dx, dy) => {
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + dx, cy + dy, { steps: 5 });
  await page.waitForTimeout(300);
  const s = await page.evaluate(() => window.__rbGame.ctl.steer);
  await page.mouse.up(); await page.waitForTimeout(200);
  return s;
};
const sR = await steerAt(right[0], right[1]), sL = await steerAt(-right[0], -right[1]);
check('drag right in the game = steer right, drag left = steer left', sR < -0.3 && sL > 0.3, `right ${sR.toFixed(2)}, left ${sL.toFixed(2)}`);
// touch-wheel layout: handbrake next to the gas (right side of the game), brake on the left
const pos = await page.evaluate((r) => {
  const c = (id) => { const b = document.querySelector(`.rb-tc [data-id="${id}"]`).getBoundingClientRect(); const x = b.left + b.width / 2, y = b.top + b.height / 2; return r === 90 ? { x: y, y: innerWidth - x } : { x: innerHeight - y, y: x }; };
  return { gas: c('gas'), hb: c('hb'), brake: c('brake'), w: innerHeight };
}, rot);
check('touch wheel: handbrake on the right next to the gas, brake on the left', pos.hb.x > pos.w / 2 && pos.gas.x > pos.w / 2 && pos.brake.x < pos.w / 2, `gas ${pos.gas.x.toFixed(0)}, hb ${pos.hb.x.toFixed(0)}, brake ${pos.brake.x.toFixed(0)} of ${pos.w}`);
// turning the phone to real landscape undoes the turn
await page.setViewportSize({ width: 844, height: 390 });
await page.waitForTimeout(1500);
const back = await page.evaluate(() => ({ cls: document.documentElement.className, w: document.querySelector('#app canvas').width, h: document.querySelector('#app canvas').height }));
check('real landscape: no turn, canvas landscape', !/rb-rot/.test(back.cls) && back.w > back.h, `${back.cls || 'none'} ${back.w}x${back.h}`);
await page.screenshot({ path: 'logs/rotate/landscape.png' });
check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
await browser.close();
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
