import { chromium } from 'playwright';
const BASE = 'http://localhost:5173/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const shots = (process.env.SHOTS ? JSON.parse(process.env.SHOTS) : [[844, 390, 'main', ''], [1366, 768, 'main', ''], [360, 640, 'maps', 'maps'], [844, 390, 'maps', 'maps']]);
for (const [w, h, name, screen] of shots) {
  const p = await b.newPage({ viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900 });
  await p.route('**/api/*.php*', (r) => r.fulfill({ json: { keys: {}, now: 1 } }));
  await p.addInitScript(() => { localStorage.setItem('rb-lang', 'en'); localStorage.setItem('racers-blood-save-v1', JSON.stringify({ cash: 12500, settings: { quality: 'low', autoQuality: false, lang: 'en', muted: true } })); localStorage.setItem('rb-howto', '1'); localStorage.setItem('rb-controls', JSON.stringify({ v: 1, scheme: 'wheel', autoGas: true, chosen: true, seen: [], layout: {}, btnScale: 1 })); });
  await p.goto(`${BASE}?${screen ? `screen=${screen}&` : ''}lang=en${process.env.ROT ? '&rotlab' : ''}`, { timeout: 120000 });
  await p.waitForTimeout(9000);
  if (name === 'main') { await p.keyboard.press('Enter'); await p.waitForTimeout(2500); }
  if (name === 'maps') {
    await p.screenshot({ path: `logs/ui-fix/${w}x${h}-maps.png` });
    const card = p.locator('.rb-pick').first(); await card.click(); await p.waitForTimeout(2500);
    await p.screenshot({ path: `logs/ui-fix/${w}x${h}-weather.png` });
  } else await p.screenshot({ path: `logs/ui-fix/${w}x${h}-${name}.png` });
  await p.close();
}
await b.close();
