/* Free Drive traffic with a point: close passes, a traffic hit wipes the combo, the Traffic and Police settings. */
import { readFileSync } from 'node:fs';
import { generateRoads } from '../src/world/roads/generate.ts';
import { RoamTraffic } from '../src/physics/roamTraffic.ts';
import { CityStyle, CITY_STYLE } from '../src/core/cityStyle.ts';
import { ROAM_PREFS, setRoamPrefs, TRAFFIC_COUNT, TRAFFIC_LEVELS, TRAFFIC_POOL, trafficMask } from '../src/core/roamPrefs.ts';
import { defaultSave, parseSave } from '../src/core/save.ts';

let failed = 0;
const check = (n: string, ok: boolean, i = ''): void => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${i ? `  (${i})` : ''}`); };
const D = 1 / 60;

// --- settings: defaults, old saves, bad values
const CARS = ['civic', '350z', 'supra'];
const base = defaultSave();
check('defaults: normal traffic, police on', base.settings.traffic === 'NORMAL' && base.settings.roamPolice === 'ON');
const old = JSON.parse(JSON.stringify(base)) as { settings: Record<string, unknown> };
delete old.settings.traffic; delete old.settings.roamPolice;
const o = parseSave(JSON.stringify(old), base, CARS).settings;
check('an old save without the fields loads the defaults', o.traffic === 'NORMAL' && o.roamPolice === 'ON');
const set = parseSave(JSON.stringify({ ...base, settings: { ...base.settings, traffic: 'HEAVY', roamPolice: 'OFF' } }), base, CARS).settings;
check('saved choices survive', set.traffic === 'HEAVY' && set.roamPolice === 'OFF');
const bad = parseSave(JSON.stringify({ ...base, settings: { ...base.settings, traffic: 'JAM', roamPolice: 1 } }), base, CARS).settings;
check('bad values fall back to the defaults', bad.traffic === 'NORMAL' && bad.roamPolice === 'ON');

// --- traffic amount per level (the challengers always drive, so street chases exist at every level)
const flow = readFileSync(new URL('../src/game/roamFlow.ts', import.meta.url), 'utf8');
const keep = (flow.match(/CHALLENGERS: readonly number\[\] = \[([\d, ]+)\]/)?.[1] ?? '').split(',').map(Number);
check('challenger slots found and inside the pool', keep.length === 3 && keep.every((k) => k >= 0 && k < TRAFFIC_POOL), keep.join(','));
const mask = new Uint8Array(TRAFFIC_POOL), counts: string[] = [];
let mono = true, prev = -1;
for (const lv of TRAFFIC_LEVELS) { const n = trafficMask(TRAFFIC_COUNT[lv], keep, mask); counts.push(`${lv} ${n}`); if (n <= prev) mono = false; prev = n; }
check('more cars at every level, normal = 40 as before, heavy = the whole pool', mono && trafficMask(TRAFFIC_COUNT.NORMAL, keep, mask) === 40 && trafficMask(TRAFFIC_COUNT.HEAVY, keep, mask) === TRAFFIC_POOL, counts.join(' / '));
check('none keeps only the challengers', trafficMask(0, keep, mask) === keep.length && keep.every((k) => mask[k] === 1));
const fr = readFileSync(new URL('../src/game/freeRoam.ts', import.meta.url), 'utf8');
const buf = Number(fr.match(/const cars = new Float32Array\(2 \* (\d+)\)/)?.[1] ?? 0);
check('the people buffer holds the player + the whole traffic pool', buf >= TRAFFIC_POOL + 1, `${buf}`);

const g = generateRoads(7), tr = new RoamTraffic(g);
check('the traffic pool is the heavy level', tr.agents.length === TRAFFIC_POOL);
tr.scatter(0, 0);
trafficMask(TRAFFIC_COUNT.LIGHT, keep, tr.on);
for (let k = 0; k < 60; k++) tr.step(D, 0, 0, 1);
let parked = 0, near = 0;
for (let i = 0; i < TRAFFIC_POOL; i++) { if (tr.on[i]) { if (Math.hypot(tr.x[i], tr.z[i]) < 500) near++; } else if (tr.x[i] > 5e4) parked++; }
check('switched-off cars are parked far away, the rest drive near the player', parked === TRAFFIC_POOL - 21 && near === 21, `${parked} parked, ${near} near`);
trafficMask(TRAFFIC_COUNT.HEAVY, keep, tr.on);
for (let k = 0; k < 30; k++) tr.step(D, 0, 0, 1);
let back = 0;
for (let i = 0; i < TRAFFIC_POOL; i++) if (Math.hypot(tr.x[i], tr.z[i]) < 500) back++;
check('switched back on, every car comes back near the player', back === TRAFFIC_POOL, `${back}`);

setRoamPrefs('NONE', false);
check('setRoamPrefs stores the choice and bumps seq', ROAM_PREFS.traffic === 'NONE' && !ROAM_PREFS.police && ROAM_PREFS.seq > 0);
setRoamPrefs('NORMAL', true);
const heat = readFileSync(new URL('../src/game/roamHeat.ts', import.meta.url), 'utf8');
check('police off: no stars and a running chase ends', /cool > 0 \|\| !ROAM_PREFS\.police/.test(heat) && /!ROAM_PREFS\.police && this\.heat\.level > 0\) this\.leave\(\)/.test(heat));

// --- close passes and traffic hits (pure, one traffic car passed on the left at 25 m/s)
const tx = new Float32Array(1), tz = new Float32Array(1), on = Uint8Array.of(1);
const pass = (st: CityStyle, lat: number, speed: number, hit = -1, impact = 0): number => {
  let ev = 0;
  for (let z = -20; z <= 20; z += speed * D) { tx[0] = lat; tz[0] = 10; const e = st.step(D, 0, z, 0, speed, tx, tz, on, hit, impact, 0, false); if (e === 1) ev++; }
  return ev;
};
const st = new CityStyle(1);
check('a close pass at speed counts once', pass(st, 1.8, 25) === 1 && st.passes === 1 && st.combo.mult === 2);
check('a second close pass chains the multiplier', pass(st, -2, 25) === 1 && st.combo.mult === 3 && st.combo.chain > CITY_STYLE.points);
const wide = new CityStyle(1), slow = new CityStyle(1), touch = new CityStyle(1);
check('a wide pass does not count', pass(wide, 4, 25) === 0);
check('a slow pass does not count', pass(slow, 1.8, 10) === 0);
check('a pass while touching the car does not count', pass(touch, 1.8, 25, 0, 1) === 0);
const chain = st.combo.chain;
const ev = st.step(D, 0, 0, 0, 20, tx, tz, on, 0, CITY_STYLE.hit + 2, 0, false);
check('a hard traffic hit wipes the running combo', ev === 2 && st.combo.chain === 0 && st.combo.mult === 1 && chain > 0);
const soft = new CityStyle(1);
pass(soft, 1.8, 25);
check('a light touch keeps the combo', soft.step(D, 0, 0, 0, 20, tx, tz, on, 0, CITY_STYLE.hit - 1, 0, false) !== 2 && soft.combo.chain > 0);
const bank = new CityStyle(1);
pass(bank, 1.8, 25);
let banked = false;
for (let k = 0; k < 60 * 4 && !banked; k++) banked = bank.step(D, 0, 500, 0, 0, tx, tz, on, -1, 0, 0, false) === 3;
check('the chain banks into the style score after the window', banked && bank.combo.score >= CITY_STYLE.points);
const off = new CityStyle(1);
on[0] = 0;
check('a switched-off car is never passed', pass(off, 1.8, 25) === 0);

console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
