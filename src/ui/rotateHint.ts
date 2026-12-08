import { isNative, lockLandscape } from '../core/fullscreen';
import { ROT_CSS, VIEW } from '../core/viewRotation';
import { screenAngle } from '../input/tiltInput';
import { t } from '../i18n';
import { toast } from './uiKit';

/**
 * Landscape only on phones, like a real game. Where the browser allows it the orientation is locked (installed app /
 * full screen on Android, manifest "orientation"). Where it cannot (iPhone Safari, or the OS flips the page during tilt
 * steering), the game is drawn rotated (core/viewRotation): it never shows sideways-up, nothing pauses, and a one-time
 * tip suggests the phone's rotation lock. The side kept is the landscape the player last held. Dev: `?rotlab` forces it.
 */
export function installRotateHint(): void {
  const lab = location.search.includes('rotlab');
  if (!lab && (typeof matchMedia !== 'function' || !matchMedia('(pointer: coarse)').matches || isNative() || navigator.webdriver)) return;
  const st = document.createElement('style');
  st.textContent = ROT_CSS;
  document.head.append(st);
  let last: 90 | -90 = 90, tipped = false, updating = false;
  const update = (): void => {
    const portrait = window.innerHeight > window.innerWidth * 1.05;
    const a = screenAngle();
    if (!portrait) { last = a === 270 ? -90 : 90; lockLandscape(); } // remember which way the phone was held
    const rot = portrait ? last : 0;
    if (rot === VIEW.rot) return;
    VIEW.rot = rot;
    const html = document.documentElement;
    html.classList.toggle('rb-rot90', rot === 90);
    html.classList.toggle('rb-rot-90', rot === -90);
    window.dispatchEvent(new Event('resize')); // the canvas, the HUD and the touch layout re-measure for the turned page
    if (rot && !tipped) { tipped = true; window.setTimeout(() => toast(t('rotate.tip')), 400); }
  };
  window.addEventListener('resize', () => { if (!updating) { updating = true; update(); updating = false; } });
  window.addEventListener('pointerdown', lockLandscape, { once: true, capture: true }); // some browsers allow the lock after the first tap
  screen.orientation?.addEventListener?.('change', update);
  update();
}
