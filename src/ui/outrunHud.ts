import { h } from './uiKit';
import { t } from '../i18n';

export interface OutrunHud { show(name: string): void; update(youLead: boolean, lead: number, gap: number, arrow: number | null): void; hide(): void }

/**
 * The in-city outrun's bar under the Free Drive top bar: rival name, pull away / close the gap, and a lead gauge
 * (centre = level; right = you lead toward the outrun distance, left = they pull away).
 */
export function outrunHud(): OutrunHud {
  const root = h('div', 'rb-panel');
  root.style.cssText = 'position:fixed;left:50%;top:calc(max(12px,env(safe-area-inset-top)) + 54px);transform:translateX(-50%);z-index:13;display:none;flex-direction:column;align-items:center;gap:4px;padding:6px 14px;min-width:min(300px,80cqw);font:700 13px var(--font,system-ui);color:#ffd1ea;pointer-events:none';
  const line = h('div', '');
  const bar = h('div', '');
  bar.style.cssText = 'position:relative;width:100%;height:8px;border-radius:4px;background:#ffffff22;overflow:hidden';
  const fill = h('i', '');
  fill.style.cssText = 'position:absolute;top:0;bottom:0;left:50%;width:0;background:#3ddc97';
  const mid = h('i', '');
  mid.style.cssText = 'position:absolute;top:-2px;bottom:-2px;left:calc(50% - 1px);width:2px;background:#fff';
  bar.append(fill, mid);
  // the arrow toward the rival when you are behind (screen up = the car's nose; +angle = left, CSS rotates clockwise)
  const arrowEl = h('div', '', '<svg viewBox="0 0 24 24" width="34" height="34"><path d="M12 2 L21 20 L12 15 L3 20 Z" fill="#ffb020" stroke="#05060d" stroke-width="1.5"/></svg>');
  arrowEl.style.cssText = 'position:absolute;left:50%;top:100%;margin-top:6px;display:none;transform-origin:50% 50%';
  root.append(line, bar, arrowEl);
  document.body.appendChild(root);
  const css = h('style', '', 'body.rb-outrun .rb-mission,body.rb-outrun .rb-city-offer{display:none!important}'); // the job card and offers wait during the race
  document.head.appendChild(css);
  let who = '';
  return {
    show: (name) => { who = name; root.style.display = 'flex'; document.body.classList.add('rb-outrun'); },
    update: (youLead, lead, gap, arrow) => {
      line.textContent = t('run.hud', { name: who, state: t(youLead ? 'run.loseThem' : 'run.catchThem'), lead: `${lead >= 0 ? '+' : ''}${Math.round(lead)}` });
      arrowEl.style.display = arrow === null ? 'none' : 'block';
      if (arrow !== null) arrowEl.style.transform = `translateX(-50%) rotate(${(-arrow * 180) / Math.PI}deg)`;
      const f = lead >= 0 ? Math.min(1, lead / gap) : Math.max(-1, lead / gap);
      fill.style.left = f >= 0 ? '50%' : `${50 + f * 50}%`;
      fill.style.width = `${Math.abs(f) * 50}%`;
      fill.style.background = f >= 0 ? '#3ddc97' : '#ff5470';
    },
    hide: () => { root.style.display = 'none'; document.body.classList.remove('rb-outrun'); },
  };
}
