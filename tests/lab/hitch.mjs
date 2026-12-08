// Hitch hunt (owner 2026-12-08: "lagging for less than a second when drifting and cornering at high speed"). Drives a
// race with full throttle, nitro and handbrake drifts and records, per rendered frame: frame time, NEW shader programs
// (a first-use compile is a real-GPU hitch), geometry/texture counts (uploads), heap drops (GC). A CPU profile of the
// drive lists the hottest functions. Needs `npm run dev`. Usage: node tests/lab/hitch.mjs [low|high] [track]
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:5173';
const tier = process.argv[2] === 'high' ? 'high' : 'low', track = process.argv[3] ?? 'kestrel';
const SECS = Number(process.env.SECS ?? 40);
mkdirSync('logs/hitch', { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.route('**/api/*.php*', (r) => r.fulfill({ json: { keys: {}, now: 1 } }));
await page.addInitScript((q) => { localStorage.setItem('rb-lang', 'en'); localStorage.setItem('racers-blood-save-v1', JSON.stringify({ settings: { quality: q, autoQuality: false, lang: 'en', muted: true, raceIntro: false } })); }, tier);
await page.goto(`${BASE}/?skip&probe&soak&track=${track}&ai=3&lang=en`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__rbGame?.state === 'RACING' && window.__rbGame.rm.phase === 'RACING', null, { timeout: 120000 });
await page.evaluate(() => {
  const g = window.__rbGame, r = g.d.engine.renderer, log = (window.__hitch = []);
  let last = performance.now(), progs = r.info.programs?.length ?? 0, heap = performance.memory?.usedJSHeapSize ?? 0;
  const f = () => {
    const now = performance.now(), p = r.info.programs?.length ?? 0, h = performance.memory?.usedJSHeapSize ?? 0;
    const s = g.rm.player.car.state;
    if (p > progs) (window.__progNames ??= []).push(...r.info.programs.slice(progs).map((x) => `${x.name}|${String(x.cacheKey).slice(0, 160)}@${g.rm.raceTime.toFixed(1)}`));
    log.push({ t: g.rm.raceTime, dt: now - last, newProg: p - progs, geo: r.info.memory.geometries, tex: r.info.memory.textures, gc: h < heap - 2e6 ? (heap - h) / 1e6 : 0, kph: Math.abs(s.speed) * 3.6, slip: Math.abs(s.slipAngle), work: g.d.engine.workMs });
    last = now; progs = p; heap = h;
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
});
const cdp = await page.context().newCDPSession(page);
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
await cdp.send('Profiler.start');
await cdp.send('HeapProfiler.enable');
await cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
await page.evaluate(() => { const ids = (window.__geoIds = new Set()); window.__rbGame.d.engine.scene.traverse((o) => { if (o.geometry) ids.add(o.geometry.uuid); }); });
await page.keyboard.down('KeyW');
const t0 = await page.evaluate(() => window.__rbGame.rm.raceTime);
for (let i = 0; ; i++) {
  if ((await page.evaluate(() => window.__rbGame.rm.raceTime)) - t0 > SECS) break;
  const k = ['KeyA', 'KeyD'][i % 2];
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down(k); await page.keyboard.down('Space'); await page.waitForTimeout(500); await page.keyboard.up('Space'); await page.waitForTimeout(700); await page.keyboard.up(k);
  await page.keyboard.up('ShiftLeft');
}
await page.keyboard.up('KeyW');
const { profile } = await cdp.send('Profiler.stop');
const { profile: heapProf } = await cdp.send('HeapProfiler.getSamplingProfile');
const newGeo = await page.evaluate(() => { const out = {}; window.__rbGame.d.engine.scene.traverse((o) => { if (o.geometry && !window.__geoIds.has(o.geometry.uuid)) { let p = o, path = []; while (p && path.length < 4) { path.push(p.name || p.type); p = p.parent; } const k = path.join(' < '); out[k] = (out[k] ?? 0) + 1; } }); return out; });
const log = await page.evaluate(() => window.__hitch);
console.log('new programs:', JSON.stringify(await page.evaluate(() => window.__progNames ?? [])));
await browser.close();
// hot functions by self time
const self = new Map(), byId = new Map(profile.nodes.map((n) => [n.id, n]));
const dts = profile.timeDeltas;
profile.samples.forEach((id, i) => { const n = byId.get(id), cf = n.callFrame, key = `${cf.functionName || '(anon)'} ${cf.url.split('/').pop()}:${cf.lineNumber + 1}`; self.set(key, (self.get(key) ?? 0) + (dts[i] ?? 0) / 1000); });
const total = [...self.values()].reduce((a, b) => a + b, 0);
const hot = [...self.entries()].filter(([k]) => !/^\((idle|program|garbage collector)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 18);
const gcMs = self.get('(garbage collector) :0') ?? 0;
const med = log.map((x) => x.dt).sort((a, b) => a - b)[Math.floor(log.length / 2)];
const spikes = log.filter((x) => x.dt > med * 2.2);
console.log(`${tier} ${track}: ${log.length} frames, median ${med.toFixed(0)} ms, spikes (>2.2x) ${spikes.length}, new shader programs during the drive ${log.reduce((a, x) => a + Math.max(0, x.newProg), 0)} at t=${log.filter((x) => x.newProg > 0).map((x) => x.t.toFixed(1)).join(',')}`);
console.log(`GC: ${(gcMs).toFixed(0)} ms of ${total.toFixed(0)} ms sampled; heap drops > 2 MB: ${log.filter((x) => x.gc).length} (${log.filter((x) => x.gc).map((x) => x.gc.toFixed(0)).join(',')} MB); geometries ${log[0]?.geo} -> ${log.at(-1)?.geo}, textures ${log[0]?.tex} -> ${log.at(-1)?.tex}`);
console.log('spikes: ' + spikes.slice(0, 12).map((x) => `t${x.t.toFixed(1)} ${x.dt.toFixed(0)}ms${x.newProg ? ` +${x.newProg}prog` : ''}${x.gc ? ` gc${x.gc.toFixed(0)}MB` : ''} ${x.kph.toFixed(0)}kph slip${x.slip.toFixed(2)}`).join(' | '));
console.log('hot (self ms):'); for (const [k, v] of hot) console.log(`  ${v.toFixed(0).padStart(6)}  ${k}`);
const alloc = new Map();
const walk = (n) => { const cf = n.callFrame, k = `${cf.functionName || '(anon)'} ${cf.url.split('/').pop().split('?')[0]}:${cf.lineNumber + 1}`; alloc.set(k, (alloc.get(k) ?? 0) + n.selfSize); for (const c of n.children) walk(c); };
walk(heapProf.head);
console.log('allocations (sampled, KB):'); for (const [k, v] of [...alloc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log(`  ${(v / 1024).toFixed(0).padStart(7)}  ${k}`);
console.log('meshes with NEW geometry during the drive:', JSON.stringify(newGeo));
writeFileSync(`logs/hitch/${tier}-${track}.json`, JSON.stringify({ log, hot }, null, 1));
