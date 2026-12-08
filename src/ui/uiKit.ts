import { THEME_CSS } from './theme';
import { MENU_CSS } from './menuCss';
import { PHONE_CSS } from './phoneCss';
import { POLISH_CSS } from './polishCss';
import { FIT_CSS } from './fitCss';
import { getLang, t } from '../i18n';

let injected = false;

/** Marks a main-menu button as a featured mode (cyan, one step below the magenta primary). */
export const feat = (b: HTMLButtonElement): HTMLButtonElement => { b.classList.add('feat'); return b; };

export function injectCss(): void {
  if (injected) return;
  injected = true;
  const s = document.createElement('style');
  s.textContent = THEME_CSS + MENU_CSS + PHONE_CSS + POLISH_CSS + FIT_CSS;
  document.head.appendChild(s);
}

/** The NEON SPEED title treatment (styles in ui/theme). */
export function wordmark(): HTMLElement {
  return h('h1', 'rb-wm', '<em>NEON</em> <strong>SPEED</strong>');
}

export function h(tag: string, cls = '', html = ''): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  if (html && /\brb-(sub|hint)\b/.test(cls) && html.replace(/<[^>]*>/g, '').length > 44) e.classList.add('rb-prose'); // a sentence, not a label: sentence case (ui-style)
  return e;
}

export function button(label: string, onClick: () => void, cls = ''): HTMLButtonElement {
  const b = h('button', `rb-btn ${cls}${label === t('common.back') ? ' rb-back' : ''}`.trim(), label) as HTMLButtonElement; // Back sticks to the bottom of long screens (polishCss)
  b.addEventListener('click', onClick);
  return b;
}

export const money = (n: number): string => (getLang() === 'es' ? `${n.toLocaleString('de-DE')} $` : `$${n.toLocaleString('en-US')}`); // Spanish: 1.200 $
export const lapText = (t: number | null): string => (t === null ? '--' : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`);

/** Small transient message at the bottom centre. */
export function toast(text: string, ms = 3500): void {
  injectCss();
  const t = h('div', 'rb-toast', text);
  document.body.appendChild(t);
  window.setTimeout(() => t.remove(), ms);
}

/** Touch screens have no keyboard: drop a trailing key hint such as " (Esc)" or " (M)" from a label there. */
export const keyless = (s: string): string => (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? s.replace(/\s*\((?:Esc|Enter|Intro|M|R)\)$/, '') : s);
