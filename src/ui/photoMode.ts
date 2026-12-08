import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import type { Engine } from '../core/engine';
import { look, LOOK_IDS, LOOKS, setLook, type LookId } from '../core/looks';
import type { ReplayPlayer } from '../game/replayPlayer';
import { t, tx } from '../i18n';
import { takePhoto } from './photo';
import { h } from './uiKit';

const CSS = `.rb-ph{position:fixed;right:max(10px,env(safe-area-inset-right));top:50%;transform:translateY(-50%);z-index:31;width:min(260px,calc(100cqw - 20px));display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:14px;background:#0a0d1cdd;border:1px solid #18d8ff44;color:#e8f6ff;font:600 13px system-ui,sans-serif}
.rb-ph label{display:flex;flex-direction:column;gap:2px}.rb-ph input{accent-color:#ff2a9d;height:28px}.rb-ph .rb-btn{min-width:0;min-height:44px;padding:0 12px}.rb-ph .row{display:flex;gap:6px}.rb-ph .row .rb-btn{flex:1 1 0}
.rb-ph .on{outline:2px solid var(--cyan);border-color:var(--cyan)}body.rb-photo .rb-rp{display:none!important}
.rb-ph{max-height:calc(100cqh - 20px);overflow-y:auto;overscroll-behavior:contain;box-sizing:border-box}.rb-ph .row .rb-btn{font-size:11px;letter-spacing:.5px;padding:0 4px;line-height:1.15}
@container rb (max-height:480px){.rb-ph{width:min(300px,calc(100cqw - 20px));gap:6px;padding:10px}.rb-ph label{flex-direction:row;align-items:center;justify-content:space-between;gap:8px}.rb-ph label input{width:58%}}`; // short screens: the panel scrolls, sliders sit beside their labels

/**
 * Photo mode inside a replay: the replay pauses, the camera orbits the followed car (drag to turn, wheel / pinch to
 * zoom), sliders for height, zoom (field of view) and depth of field, the three looks, then Take photo (PNG without
 * any UI). The depth-of-field pass exists only while photo mode is open, so racing never pays for it.
 */
export function openPhoto(p: ReplayPlayer, engine: Engine, done: () => void): void {
  if (!document.getElementById('rb-ph-css')) document.head.appendChild(Object.assign(h('style', ''), { id: 'rb-ph-css', textContent: CSS }));
  const was = { mode: p.cam.mode, paused: p.paused, look: look.id };
  p.paused = true;
  p.reelEnd = -1;
  p.cam.mode = 'photo';
  p.cam.cut();
  document.body.classList.add('rb-photo');
  const comp = engine.composer, bokeh = new BokehPass(engine.scene, engine.camera, { focus: 7, aperture: 0, maxblur: 0.012 });
  comp.insertPass(bokeh, comp.passes.length - 1);
  const o = p.cam.orbit;
  const panel = h('div', 'rb-ph');
  const slider = (key: Parameters<typeof t>[0], min: number, max: number, val: number, on: (v: number) => void): HTMLLabelElement => {
    const l = h('label', '', t(key)) as HTMLLabelElement, r = Object.assign(document.createElement('input'), { type: 'range', min: String(min), max: String(max), step: 'any', value: String(val) });
    r.addEventListener('input', () => on(Number(r.value)));
    l.append(r);
    return l;
  };
  const looks = h('div', 'row');
  const lb = LOOK_IDS.map((id) => { const b = h('button', 'rb-btn', tx(LOOKS[id].name)); b.addEventListener('click', () => { setLook(id); p.game.setWeather(p.game.weather); mark(id); }); looks.append(b); return [id, b] as const; });
  const mark = (id: LookId): void => { for (const [k, b] of lb) b.classList.toggle('on', k === id); };
  const shot = h('button', 'rb-btn hot', t('pause.photo'));
  shot.addEventListener('click', () => {
    shot.textContent = takePhoto({ canvas: engine.renderer.domElement, render: () => engine.composer.render(0.016) }) ? t('pause.photoSaved') : t('pause.photoFail');
    window.setTimeout(() => { shot.textContent = t('pause.photo'); }, 1800);
  });
  const close = h('button', 'rb-btn', t('rp.photoDone'));
  panel.append(
    h('div', '', t('rp.photoHint')),
    slider('rp.height', -0.05, 1.3, o.pitch, (v) => { o.pitch = v; }),
    slider('rp.zoom', 18, 80, 98 - o.fov, (v) => { o.fov = 98 - v; }),
    slider('rp.blur', 0, 1, 0, (v) => { const u = bokeh.uniforms as Record<string, { value: number }>; u.aperture.value = v * v * 0.00006; }),
    looks, shot, close,
  );
  document.body.appendChild(panel);
  mark(was.look);
  // drag to orbit, wheel / pinch to zoom: on the canvas only, so the panel stays usable
  const cv = engine.renderer.domElement, pts = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  const down = (e: PointerEvent): void => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent): void => {
    const q = pts.get(e.pointerId);
    if (!q) return;
    if (pts.size === 1) { o.yaw -= (e.clientX - q.x) * 0.008; o.pitch = Math.min(1.3, Math.max(-0.05, o.pitch + (e.clientY - q.y) * 0.006)); }
    q.x = e.clientX; q.y = e.clientY;
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) o.dist = Math.min(30, Math.max(2.5, o.dist * (pinch / d))); pinch = d; }
  };
  const up = (e: PointerEvent): void => { pts.delete(e.pointerId); pinch = 0; };
  const wheel = (e: WheelEvent): void => { e.preventDefault(); o.dist = Math.min(30, Math.max(2.5, o.dist * (1 + Math.sign(e.deltaY) * 0.1))); };
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', wheel, { passive: false });
  // focus follows the orbit distance (the car is the subject)
  const focus = window.setInterval(() => { (bokeh.uniforms as Record<string, { value: number }>).focus.value = o.dist; }, 100);
  close.addEventListener('click', () => {
    window.clearInterval(focus);
    cv.removeEventListener('pointerdown', down);
    cv.removeEventListener('pointermove', move);
    cv.removeEventListener('pointerup', up);
    cv.removeEventListener('pointercancel', up);
    cv.removeEventListener('wheel', wheel);
    comp.removePass(bokeh);
    bokeh.dispose();
    setLook(was.look);
    p.game.setWeather(p.game.weather);
    panel.remove();
    document.body.classList.remove('rb-photo');
    p.cam.mode = was.mode;
    p.cam.cut();
    p.paused = was.paused;
    done();
  });
}
