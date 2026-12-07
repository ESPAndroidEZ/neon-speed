import type { DriftScorer } from '../physics/driftScorer';
import { t, type StringKey } from '../i18n';

/** Labels for one big banked drift (our own words), lowest first: points needed, string key, colour. */
export const DRIFT_LABELS: readonly (readonly [number, StringKey, string])[] = [
  [1000, 'drift.l1', '#18d8ff'], [2500, 'drift.l2', '#3ddc97'], [5000, 'drift.l3', '#ffc23d'], [10000, 'drift.l4', '#ff8a3d'], [20000, 'drift.l5', '#ff2a9d'],
];

/** The label index for a banked drift, or -1 under the first step. */
export function driftLabel(points: number): number {
  let k = -1;
  for (let i = 0; i < DRIFT_LABELS.length; i++) if (points >= DRIFT_LABELS[i][0]) k = i;
  return k;
}

const CSS = `#hud .ds{display:flex;flex-direction:column;align-items:center;gap:2px}
#hud .ds b{font-weight:900}#hud .ds em{font-style:normal;color:#ffc23d;margin-left:.3em}
#hud .ds small{font-size:.45em;font-style:normal;color:#e8f6ff;opacity:.85;text-shadow:0 0 6px #000}`;

/**
 * The drift line under the top of the HUD: the drift in progress with its multiplier, and a small line with the best
 * drift and the total against the event's target. Pop-ups for a rising multiplier, a banked drift (with a label when
 * it is big) and a lost chain. DOM writes happen only when a shown number changes.
 */
export class DriftHud {
  private readonly main = document.createElement('div');
  private readonly sub = document.createElement('small');
  private live = -1;
  private mult = 1;
  private seq = 0;
  private lost = 0;
  private subKey = -1;
  private src: DriftScorer | null = null;
  private shown = '';
  readonly el: HTMLElement;
  private readonly pop: (text: string, color: string) => void;

  constructor(el: HTMLElement, pop: (text: string, color: string) => void) {
    this.el = el;
    this.pop = pop;
    const st = document.createElement('style');
    st.textContent = CSS;
    el.append(st, this.main, this.sub);
  }

  /** Re-render the words (language switch). */
  invalidate(): void {
    this.live = -1;
    this.subKey = -1;
  }

  /** Call every HUD update with the player's scorer (null hides it) and the event's drift target (0 = none). */
  step(d: DriftScorer | null, target: number): void {
    if (d !== this.src) { this.src = d; if (d) { this.seq = d.seq; this.lost = d.lost; this.mult = d.mult; } this.invalidate(); }
    if (!d) { this.show('0'); return; }
    if (d.seq !== this.seq) {
      const up = d.seq > this.seq; // a reset (new race) goes back to 0 without a pop-up
      this.seq = d.seq;
      const k = driftLabel(d.last);
      if (!up) { /* reset */ } else if (k >= 0) this.pop(`${t(DRIFT_LABELS[k][1])}  +${Math.round(d.last).toLocaleString()}`, DRIFT_LABELS[k][2]);
      else if (d.last > 300) this.pop(t('hud.banked', { n: Math.round(d.last) }), 'var(--green)');
    }
    if (d.lost !== this.lost) { if (d.lost > this.lost) this.pop(t('drift.lost'), '#ff5c7a'); this.lost = d.lost; }
    if (d.mult > this.mult) this.pop(`x${d.mult}`, '#ffc23d');
    const live = Math.floor(d.live);
    if (live !== this.live || d.mult !== this.mult) {
      this.live = live;
      this.main.innerHTML = live > 0 ? `${t('hud.drift')} <b>${live.toLocaleString()}</b>${d.mult > 1 ? `<em>x${d.mult}</em>` : ''}` : '';
    }
    this.mult = d.mult;
    const total = Math.floor(d.bank + d.live), best = Math.floor(d.best);
    const sk = target > 0 ? total * 1e7 + best : best > 0 ? best : -2;
    if (sk !== this.subKey) {
      this.subKey = sk;
      const parts = target > 0 ? t('drift.total', { n: total.toLocaleString(), target: target.toLocaleString() }) : '';
      this.sub.textContent = best > 0 ? `${parts}${parts ? ' · ' : ''}${t('drift.best', { n: best.toLocaleString() })}` : parts;
    }
    this.show(live > 0 || target > 0 ? '1' : '0');
  }

  private show(o: string): void {
    if (o !== this.shown) this.el.style.opacity = this.shown = o;
  }
}
