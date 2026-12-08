import type { ControlStore } from '../input/controlPrefs';
import type { TouchControls } from './touchControls';
import { presetLayout, type LayoutPreset } from './touchLayout';
import { button, h } from './uiKit';
import { t } from '../i18n';

/**
 * "Edit buttons" screen for phones: the real touch buttons stay on screen and can be dragged anywhere (saved per scheme),
 * with one-tap presets that put the handbrake (and nitro) on the right under the gas thumb, and a size slider.
 */
export function openLayoutEditor(touch: TouchControls, prefs: ControlStore): void {
  const c = prefs.data;
  const root = h('div', 'rb-layer');
  root.style.cssText += ';z-index:2500;background:#05060df0;pointer-events:none'; // under the touch buttons (2600 while editing): they stay bright above the dark backdrop
  const bar = h('section', 'rb-panel rb-led'); // one compact card in the middle, clear of the buttons at the screen edges (fitCss)
  const set = (next: typeof c.layout): void => {
    for (const k of Object.keys(c.layout)) delete c.layout[k]; // same object: the drag handler keeps writing to it
    Object.assign(c.layout, next);
    prefs.commit();
  };
  const preset = (label: string, p: LayoutPreset): HTMLElement => button(label, () => set(presetLayout(p, touch.layer, c.scheme, c.layout)));
  const size = h('input') as HTMLInputElement;
  size.type = 'range';
  size.min = '0.8';
  size.max = '1.4';
  size.step = '0.05';
  size.value = String(c.btnScale);
  size.addEventListener('input', () => {
    c.btnScale = parseFloat(size.value);
    prefs.commit();
  });
  const done = button(t('ctl.done'), () => {
    touch.setEditing(false);
    root.remove();
    prefs.commit();
  }, 'hot');
  const presets = h('div', 'rb-row'), sizeRow = h('div', 'rb-row');
  presets.append(preset(t('ctl.presetHb'), 'hb-right'), preset(t('ctl.presetBoth'), 'both-right'));
  sizeRow.append(h('span', 'rb-lbl', t('ctl.btnSize')), size, button(t('ctl.presetReset'), () => {
    size.value = '1';
    c.btnScale = 1;
    set({});
  }));
  bar.append(h('h3', '', t('ctl.editTitle')), h('div', 'rb-sub', t('ctl.editHelp')), presets, sizeRow, done);
  root.append(bar);
  document.body.append(root);
  touch.setEditing(true, c.layout, () => prefs.commit());
}
