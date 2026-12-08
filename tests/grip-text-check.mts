// The grip percentages in the weather-physics hints (EN and ES) must match physics/weatherLevels; the weather blurbs carry none (the card chip shows the live value).
// (Snow went 0.45 -> 0.63 on 2026-11-17 and the menus kept saying 45 %.)
import { gripFor, LEVELS } from '../src/physics/weatherLevels.ts';
import { EN_MENU } from '../src/i18n/enMenu.ts';
import { ES_MENU } from '../src/i18n/esMenu.ts';

let failed = 0;
const pc = (v: number): number => Math.round(v * 100);
for (const [lang, d] of [['en', EN_MENU], ['es', ES_MENU]] as const) {
  const dict = d as Record<string, string>;
  const nums = (k: string): number[] => (dict[k].match(/\d+/g) ?? []).map(Number);
  for (const [i, lv] of LEVELS.entries()) {
    const n = nums(`hint.wphys.${lv}`), want = [pc(gripFor('RAIN', lv)), pc(gripFor('SNOW', lv))];
    const ok = n[0] === want[0] && n[1] === want[1];
    if (!ok) failed++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${lang} hint.wphys.${lv}  text ${n.slice(0, 2).join('/')}  physics ${want.join('/')}${i ? '' : ''}`);
  }
  for (const w of ['RAIN', 'SNOW'] as const) {
    // since 2026-12-08 the blurb carries no number: the card's grip chip shows gripFor(w, the player's weather-physics level), so the two can never disagree
    const n = nums(`weather.${w}.blurb`), ok = n.length === 0;
    if (!ok) failed++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${lang} weather.${w}.blurb has no grip number (the chip shows the live one)  ${n.join('/') || '-'}`);
  }
}
if (failed) { console.log(`${failed} FAILED`); process.exit(1); }
console.log('ALL PASS');
