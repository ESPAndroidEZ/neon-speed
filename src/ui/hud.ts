import type { RaceTelemetry, Weather } from '../types/game';
import { ArcGauge } from './gauge';
import { onLangChange, t } from '../i18n';
import { DriftHud } from './driftHud';
import type { DriftScorer } from '../physics/driftScorer';

const CSS = `
#hud{position:fixed;inset:0;pointer-events:none;font:700 14px/1.1 system-ui,sans-serif;color:#e8f6ff;text-shadow:0 0 8px #18d8ff;--mr:max(18px,env(safe-area-inset-right),2.5cqw);--ml:max(18px,env(safe-area-inset-left),2.5cqw);--mt:max(14px,env(safe-area-inset-top),2cqh);--mb:max(16px,env(safe-area-inset-bottom),2.5cqh)}
#hud .br{position:absolute;right:var(--mr);bottom:var(--mb);text-align:right}
#hud .spd{font-size:clamp(44px,7cqw,64px);font-style:italic;letter-spacing:-2px}
#hud .bar{height:8px;width:clamp(140px,18cqw,220px);margin:6px 0 0 auto;background:#ffffff1f;border-radius:4px;overflow:hidden}
#hud .bar i{display:block;height:100%;width:0;background:#18d8ff}
#hud .nit i{background:#ff2a9d}
#hud .tl{position:absolute;left:var(--ml);top:var(--mt);font-size:13px;opacity:.85;max-width:48cqw}
#hud .tl small{display:block;opacity:.7;font-size:11px;margin-top:3px}
#hud .info{position:absolute;right:var(--mr);top:var(--mt);text-align:right;font-size:clamp(14px,2cqw,20px);line-height:1.5;white-space:nowrap}
#hud .ban{position:absolute;left:50%;width:max-content;translate:-50% 0;top:28%;text-align:center;font-size:clamp(70px,12cqw,120px);font-style:italic;color:#fff;text-shadow:0 0 24px #ff2a9d,0 0 60px #18d8ff}
#hud .ban.go{animation:rb-ban .55s var(--ease,ease-out) both}
#hud .info.pu{animation:rb-pu 1.1s ease-out}#hud .info.pd{animation:rb-pd 1.1s ease-out}
@keyframes rb-pu{0%,35%{color:var(--green);text-shadow:0 0 14px var(--green);scale:1.12}100%{scale:1}}@keyframes rb-pd{0%,35%{color:var(--red);text-shadow:0 0 14px var(--red);scale:1.12}100%{scale:1}}
@keyframes rb-ban{0%{opacity:0;scale:1.7}25%{opacity:1}100%{opacity:1;scale:1}}
#hud .lights{position:absolute;left:0;right:0;top:calc(28% + clamp(84px,14cqw,140px));display:flex;gap:clamp(10px,2cqw,22px);justify-content:center}
#hud .lights i{width:clamp(16px,3cqw,30px);aspect-ratio:1;border-radius:50%;background:#ffffff22;border:2px solid #ffffff44}
#hud .lights i.r{background:var(--red);border-color:#ff9aa8;box-shadow:0 0 18px var(--red)}#hud .lights i.g{background:var(--green);border-color:#d8ffe0;box-shadow:0 0 22px var(--green)}
@media (prefers-reduced-motion:reduce){#hud .ban.go{animation:none}}
#hud .ds{position:absolute;left:50%;top:var(--mt);transform:translateX(-50%);font-size:clamp(20px,3cqw,34px);white-space:nowrap;font-style:italic;color:#ff2a9d;text-shadow:0 0 12px #ff2a9d;opacity:0;transition:opacity .2s}
#hud .hb-fs{position:absolute;left:var(--ml);top:calc(var(--mt) + 40px)}
@media (pointer:coarse){#hud .hb-fs{left:calc(max(14px,env(safe-area-inset-left)) + 112px);top:calc(max(10px,env(safe-area-inset-top)) + 34px)}}
@container rb (max-width:760px){#hud .tl small{display:none}}
#hud{zoom:var(--hud-k,1)}@container rb (min-width:1900px) and (min-height:1000px){#hud{zoom:calc(var(--hud-k,1) * 1.3)}}@container rb (min-width:2800px) and (min-height:1500px){#hud{zoom:calc(var(--hud-k,1) * 1.9)}}
@media (pointer:coarse){#hud{--u:clamp(64px,min(15cqmin,19cqw),118px)}#hud .br{right:calc(max(14px,env(safe-area-inset-right)) + var(--u) * 2.1 + 34px);bottom:calc(var(--mb) - 6px);transform:scale(.7);transform-origin:right bottom}#hud .tl small{display:none}}
@media (pointer:coarse){@container rb (orientation:portrait){#hud .br{right:auto;left:var(--ml);bottom:auto;top:calc(var(--mt) + 84px);transform:scale(.55);transform-origin:left top;text-align:left}}}
`;

/** Plain-DOM HUD. Only touches the DOM when a value actually changes. */
export class Hud {
  private readonly root = document.createElement('div');
  private readonly drift = document.createElement('div');
  private readonly weather = document.createElement('div');
  private readonly info = document.createElement('div');
  private readonly banner = document.createElement('div');
  private readonly lights = document.createElement('div');
  private readonly lamps: HTMLElement[] = [];
  private readonly gauge = new ArcGauge();
  private readonly lines = document.createElement('div');
  private readonly pop = document.createElement('div');
  private lastInfoKey = -1;
  private readonly driftHud: DriftHud;
  /** The player's drift scorer and the event's drift target (set every frame by game/raceFeedback; 0 = no target). */
  driftSrc: DriftScorer | null = null;
  driftTarget = 0;
  private weatherNow: Weather | null = null;

  /** Add a small HUD button (full screen) in the top-left button row; null is ignored. */
  mount(el: HTMLElement | null): void {
    if (!el) return;
    el.classList.add('hb-fs');
    this.root.append(el);
  }

  /** HUD size 0.8 .. 1.3 (graphics settings). */
  setScale(s: number): void {
    this.root.style.setProperty('--hud-k', String(s)); // zoom = this x the big-screen factor (CSS below)
  }

  constructor(parent: HTMLElement) {
    const style = document.createElement('style');
    style.textContent = CSS + ArcGauge.css();
    this.root.id = 'hud';
    this.drift.className = 'ds';
    this.weather.className = 'tl';
    this.info.className = 'info';
    this.banner.className = 'ban';
    const br = document.createElement('div');
    br.className = 'br';
    br.append(this.gauge.el);
    this.lines.className = 'rb-lines';
    this.pop.className = 'rb-pop';
    this.pop.setAttribute('role', 'status'); // screen readers announce pop-ups and the countdown
    this.pop.setAttribute('aria-live', 'polite');
    this.banner.setAttribute('role', 'status');
    this.banner.setAttribute('aria-live', 'polite');
    this.lights.className = 'lights';
    this.lights.style.display = 'none';
    for (let i = 0; i < 3; i++) { const d = document.createElement('i'); this.lamps.push(d); this.lights.append(d); }
    this.root.append(style, this.lines, this.weather, this.info, this.banner, this.lights, this.drift, this.pop, br);
    parent.appendChild(this.root);
    this.driftHud = new DriftHud(this.drift, (text, color) => this.popUp(text, color));
    onLangChange(() => {
      this.lastInfoKey = -1;
      this.driftHud.invalidate(); // labels re-render on the next update
      if (this.weatherNow) this.setWeather(this.weatherNow);
    });
  }

  setWeather(w: Weather): void {
    this.weatherNow = w;
    this.weather.innerHTML = `${t(`weather.${w}`).toUpperCase()}<small>${t(import.meta.env.DEV ? 'hud.keysDev' : 'hud.keys')}</small>`;
  }

  /** Centre banner: countdown digits and GO. Empty string hides it. */
  /** A short floating message above the HUD (drift tiers, banked points). */
  popUp(text: string, color: string): void {
    this.pop.textContent = text;
    this.pop.style.color = color;
    this.pop.style.textShadow = `0 0 14px ${color}`;
    this.pop.classList.remove('go');
    void this.pop.offsetWidth;
    this.pop.classList.add('go');
  }

  /** Brief green (gained) or red (lost) glow on the lap / position block. */
  flashPosition(gained: boolean): void {
    this.info.classList.remove('pu', 'pd');
    void this.info.offsetWidth;
    this.info.classList.add(gained ? 'pu' : 'pd');
  }

  setBanner(text: string): void {
    if (this.banner.textContent === text) return;
    this.banner.textContent = text;
    this.banner.classList.remove('go');
    if (text) { void this.banner.offsetWidth; this.banner.classList.add('go'); }
    // start light bar: one red lamp per second left (3 = all three), green on GO
    const n = Number(text), go = text === 'GO!';
    for (let i = 0; i < 3; i++) this.lamps[i].className = go ? 'g' : n > 0 && i >= 3 - n ? 'r' : '';
    this.lights.style.display = go || n > 0 ? '' : 'none';
  }

  setVisible(v: boolean): void {
    this.root.style.display = v ? '' : 'none';
  }

  private lastLines = -1;

  update(tel: RaceTelemetry): void {
    const tenths = Math.floor(tel.raceTime * 10);
    const ik = tenths + 1e7 * tel.lap + 1e9 * tel.position + 1e11 * tel.racerCount + 1e13 * tel.totalLaps; // numeric key: the string is built only when it changes
    if (ik !== this.lastInfoKey) {
      this.lastInfoKey = ik;
      const secs = tenths / 10;
      this.info.innerHTML = `${t('hud.lap')} ${tel.lap}/${tel.totalLaps}<br>${t('hud.pos')} ${tel.position}/${tel.racerCount}<br>${Math.floor(secs / 60)}:${(secs % 60).toFixed(1).padStart(4, '0')}`;
    }
    this.gauge.update(tel.speedKph, tel.rpm / tel.redlineRpm, tel.gear, tel.nitroLevel, tel.nitroActive);
    // edge speed lines fade in between 110 and 220 km/h
    const lo = Math.round(Math.max(0, Math.min(1, (tel.speedKph - 110) / 110)) * 85) / 100;
    if (lo !== this.lastLines) this.lines.style.opacity = String((this.lastLines = lo)); // style write (and string) only on change
    this.driftHud.step(this.driftSrc, this.driftTarget);
  }
}
