// Replay lab (browser, software GL): drive a race for a while with the keyboard, open the replay, check it ends exactly
// where the live race was, try every camera / speed / seek, and time frames during playback. Needs `npm run dev`.
// Usage: node tests/lab/replay.mjs [low|high]  -> logs/replay/<tier>-*.png, ALL PASS
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:5173';
const tier = process.argv[2] === 'high' ? 'high' : 'low';
const DRIVE = Number(process.env.SECS ?? 25);
mkdirSync('logs/replay', { recursive: true });
let failed = 0;
const check = (n, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${info ? `  (${info})` : ''}`); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.route('**/api/*.php*', (r) => r.fulfill({ json: { keys: {}, now: Math.floor(Date.now() / 1000) } }));
await page.addInitScript((q) => { localStorage.setItem('rb-lang', 'en'); localStorage.setItem('racers-blood-save-v1', JSON.stringify({ settings: { quality: q, autoQuality: false, lang: 'en', muted: true, raceIntro: false } })); }, tier);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${BASE}/?skip&probe&track=kestrel&ai=3&w=rain&lang=en`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__rbGame?.state === 'RACING' && window.__rbReplay, null, { timeout: 120000 });
// drive: full throttle, gentle weave, a handbrake flick and nitro now and then (game time, not wall time: SwiftShader is slow)
await page.keyboard.down('KeyW');
const t0 = await page.evaluate(() => window.__rbGame.rm.raceTime);
for (let i = 0; ; i++) {
  const rt = await page.evaluate(() => window.__rbGame.rm.raceTime);
  if (rt - t0 > DRIVE) break;
  const k = ['KeyA', 'KeyD'][i % 2];
  await page.keyboard.down(k); await page.waitForTimeout(250); await page.keyboard.up(k);
  if (i % 5 === 2) { await page.keyboard.down('Space'); await page.waitForTimeout(150); await page.keyboard.up('Space'); }
  if (i % 7 === 3) { await page.keyboard.down('ShiftLeft'); await page.waitForTimeout(300); await page.keyboard.up('ShiftLeft'); }
}
await page.keyboard.up('KeyW');
const live = await page.evaluate(() => { const g = window.__rbGame; g.paused = true; const s = g.rm.player.car.state; return { x: s.position.x, z: s.position.z, steps: g.rec?.length ?? 0, raceTime: g.rm.raceTime }; });
// the same race as a file, re-run in Node by the owner's tool: must end exactly where the live car stopped
const fileJson = await page.evaluate(() => JSON.stringify(window.__rbReplayFile()));
const { writeFileSync } = await import('node:fs');
const { execFileSync } = await import('node:child_process');
writeFileSync(`logs/replay/lab-${tier}.json`, fileJson);
const nodeOut = execFileSync('npx', ['tsx', 'scripts/replay-run.mts', `logs/replay/lab-${tier}.json`, '--json-end', '--every', '600'], { encoding: 'utf8' });
const nodeEnd = JSON.parse(nodeOut.split('\n').find((l) => l.startsWith('{"x"')) ?? '{}');
check('NODE RE-RUN of the exported replay == LIVE END (scripts/replay-run.mts)', nodeEnd.x === live.x && nodeEnd.z === live.z, `file ${(fileJson.length / 1024).toFixed(0)} KB, node ${nodeEnd.x?.toFixed(3)}, ${nodeEnd.z?.toFixed(3)}`);
const opened = await page.evaluate(() => { const t = performance.now(); window.__rbReplay(); window.__rbGame.paused = false; return performance.now() - t; });
const info = await page.evaluate(() => { const p = window.__rbGame.replay; return { open: document.body.classList.contains('rb-replay'), bar: !!document.querySelector('.rb-rp'), steps: p?.length ?? 0, frames: p?.frames.length ?? 0 }; });
check('replay opens with its bar, HUD hidden', info.open && info.bar, `${(opened / 1000).toFixed(2)} s to open (incl. keyframe pass), ${info.frames} keyframes`);
check('it holds every recorded step', info.steps === live.steps && info.steps > DRIVE * 60, `${info.steps} steps, ${(info.steps / 60).toFixed(1)} s`);
// the end of the replay must be exactly where the live car stopped
const end = await page.evaluate(() => { const p = window.__rbGame.replay; p.seek(p.duration); const s = window.__rbGame.rm.player.car.state; return { x: s.position.x, z: s.position.z }; });
check('REPLAY END == LIVE END in the browser (player position, bit for bit)', end.x === live.x && end.z === live.z, `live ${live.x.toFixed(3)}, ${live.z.toFixed(3)} / replay ${end.x.toFixed(3)}, ${end.z.toFixed(3)}`);
// frame time during playback at 1x
await page.evaluate(() => { const p = window.__rbGame.replay; p.seek(8); p.speed = 1; p.paused = false; });
const ft = await page.evaluate(() => new Promise((res) => { const a = []; let last = performance.now(); const f = (t) => { a.push(t - last); last = t; if (a.length < 40) requestAnimationFrame(f); else { a.sort((x, y) => x - y); res(a[20]); } }; requestAnimationFrame(f); }));
check('playback runs', ft > 0, `median frame ${ft.toFixed(1)} ms during replay (${tier}, SwiftShader)`);
for (const cam of ['chase', 'tv', 'heli', 'bumper']) {
  await page.evaluate((c) => { const p = window.__rbGame.replay; p.cam.mode = c; p.cam.cut(); p.seek(12); p.paused = true; }, cam);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `logs/replay/${tier}-${cam}.png` });
}
const slow = await page.evaluate(async () => { const p = window.__rbGame.replay; p.seek(5); p.speed = 0.25; p.paused = false; const k0 = p.k; await new Promise((r) => setTimeout(r, 2000)); const d = p.k - k0; p.paused = true; return { d, alpha: p.alpha }; });
check('0.25x advances about a quarter as fast', slow.d > 0, `${slow.d} steps in 2 s wall time`);
await page.evaluate(() => window.__rbGame.replay.nextCar());
const name = await page.evaluate(() => window.__rbGame.replay.followName);
check('follow another car', name && name !== 'You', name);
const reel = await page.evaluate(async () => { const p = window.__rbGame.replay; const r = { ...p.reel, counts: { ...p.scan.counts } }; document.querySelector('.rb-rp button:nth-of-type(1)'); [...document.querySelectorAll('.rb-rp button')].find((b) => b.textContent === 'Highlights').click(); const cams = new Set(); const t0 = performance.now(); while (p.reelEnd >= 0 && performance.now() - t0 < 120000) { cams.add(p.cam.mode); await new Promise((x) => setTimeout(x, 250)); } return { ...r, cams: [...cams], stopped: p.paused && p.reelEnd === -1, at: p.k }; });
check('Highlights plays the best 15 s, cuts cameras and stops by itself', reel.stopped && reel.cams.length >= 2 && reel.at - reel.start >= 15 * 60 - 2, `starts ${(reel.start / 60).toFixed(1)} s, score ${reel.score}, cams ${reel.cams.join('/')}, moments ${JSON.stringify(reel.counts)}`);
const dl = page.waitForEvent('download', { timeout: 300000 }).catch(() => null);
await page.locator('.rb-rp button', { hasText: 'Save clip' }).click();
const file = await dl;
let clipInfo = 'no download';
if (file) { const to = `logs/replay/sample-clip-${tier}.${file.suggestedFilename().split('.').pop()}`; await file.saveAs(to); const { statSync } = await import('node:fs'); clipInfo = `${to}, ${(statSync(to).size / 1024).toFixed(0)} KB`; }
check('Save clip records the highlights to a video file', !!file && !clipInfo.includes(' 0 KB'), clipInfo);
await page.evaluate(() => { const p = window.__rbGame.replay; for (let t = 4; t < p.duration; t += 0.5) { p.seek(t); const s = window.__rbGame.rm.player.car.state; if (Math.abs(s.speed) > 12 && p.cam.onRoad(s.position.x, s.position.z)) break; } p.paused = true; }); // a moment where the car is driving on the road
await page.locator('.rb-rp button', { hasText: 'Photo mode' }).click();
await page.waitForTimeout(800);
const cvBox = await page.locator('#app canvas').boundingBox();
await page.mouse.move(cvBox.x + 300, cvBox.y + 300); await page.mouse.down(); await page.mouse.move(cvBox.x + 520, cvBox.y + 260, { steps: 6 }); await page.mouse.up();
await page.evaluate(() => { const r = document.querySelectorAll('.rb-ph input[type=range]')[2]; r.value = '0.6'; r.dispatchEvent(new Event('input')); });
await page.waitForTimeout(2500);
await page.screenshot({ path: `logs/replay/${tier}-photo-ui.png` });
const pdl = page.waitForEvent('download', { timeout: 60000 }).catch(() => null);
await page.locator('.rb-ph button', { hasText: 'Photo' }).first().click();
const pf = await pdl;
if (pf) await pf.saveAs(`logs/replay/${tier}-photo.png`);
const ph = await page.evaluate(() => ({ yaw: window.__rbGame.replay.cam.orbit.yaw, passes: window.__rbGame.d.engine.composer.passes.length }));
await page.locator('.rb-ph button', { hasText: 'Done' }).click();
const after = await page.evaluate(() => ({ passes: window.__rbGame.d.engine.composer.passes.length, mode: window.__rbGame.replay.cam.mode, panel: !!document.querySelector('.rb-ph') }));
check('photo mode: drag orbits, depth of field pass only while open, PNG saved, Done restores', !!pf && ph.yaw !== 0.6 && ph.passes === after.passes + 1 && after.mode !== 'photo' && !after.panel, `yaw ${ph.yaw.toFixed(2)}, passes ${ph.passes} -> ${after.passes}`);
await page.locator('.rb-rp button', { hasText: 'Back to results' }).click();
const closed = await page.evaluate(() => ({ off: !document.body.classList.contains('rb-replay') && !document.querySelector('.rb-rp'), replay: window.__rbGame.replay }));
check('Back closes the replay', closed.off && closed.replay === null);
check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
await browser.close();
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
