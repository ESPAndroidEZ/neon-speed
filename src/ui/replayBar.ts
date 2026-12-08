import type { Game } from '../game/game';
import type { Engine } from '../core/engine';
import { openPhoto } from './photoMode';
import { ReplayPlayer } from '../game/replayPlayer';
import { lastReplay } from '../game/replayRec';
import { t } from '../i18n';
import { h } from './uiKit';
import { RESULT_ACTIONS, reopenResults } from './results';
import { clipMime, deliverClip, recordClip } from './clipExport';
import { replayFileOf } from './replayUpload';

const SPEEDS = [0.25, 0.5, 1, 2] as const;
const CAM_KEY = { chase: 'rp.cam.chase', tv: 'rp.cam.tv', heli: 'rp.cam.heli', bumper: 'rp.cam.bumper', photo: 'rp.photo' } as const;
const CSS = `body.rb-replay #hud,body.rb-replay .rb-tc,body.rb-replay .rb-combo,body.rb-replay .rb-cg,body.rb-replay .rb-results{display:none!important}
.rb-rp{position:fixed;left:50%;bottom:max(10px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;width:min(960px,calc(100cqw - 20px));box-sizing:border-box;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 12px;border-radius:14px;background:#0a0d1cdd;border:1px solid #18d8ff44;box-shadow:0 0 30px #18d8ff22;color:#e8f6ff;font:600 14px system-ui,sans-serif}
.rb-rp input[type=range]{flex:1 1 200px;min-width:140px;accent-color:#ff2a9d;height:32px}
.rb-rp .rb-btn{min-width:44px;min-height:44px;padding:0 14px;letter-spacing:1px}.rb-rp .spd .rb-btn{padding:0 10px}.rb-rp .grow{flex:1 1 auto}.rb-rp .on{outline:2px solid var(--cyan);border-color:var(--cyan);box-shadow:var(--glow-cyan)}.rb-rp .tm{min-width:92px;text-align:center;font-variant-numeric:tabular-nums}
.rb-rp .spd{display:flex;gap:4px}.rb-rp.rec>*:not(.tag){opacity:.35;pointer-events:none}.rb-rp.rec .tag{color:#ff3b3b}.rb-rp .tag{position:absolute;left:12px;top:-30px;font-size:12px;letter-spacing:.2em;color:#ff2a9d;text-shadow:0 0 8px #ff2a9d}`;
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * Post-race replay screen: "Watch replay" on the results opens it; a bar with play/pause, scrub, 0.25x-2x, camera,
 * followed car and Back. Keys: Space pause, Left/Right 5 s, C camera, V car, Esc back (taken before the podium's own
 * Enter/Esc keys). The HUD and touch controls hide while it is open.
 */
export function installReplay(game: Game, engine: Engine): void {
  if (import.meta.env.DEV) Object.assign(window, { __rbReplay: () => open(game, engine), __rbReplayFile: () => replayFileOf(lastReplay()) }); // labs: tests/lab/replay.mjs
  RESULT_ACTIONS.push({ label: () => t('rp.watch'), show: () => (lastReplay()?.log.length ?? 0) > 120 && !game.replay, action: () => open(game, engine) });
}

function open(game: Game, engine: Engine): void {
  const rep = lastReplay();
  if (!rep) return;
  const state = game.state;
  let p: ReplayPlayer;
  try { p = new ReplayPlayer(game, rep); } catch { reopenResults(); return; } // a replay that no longer fits (never expected): stay on the results
  game.state = 'PODIUM'; // hotkeys and race-only HUD stay quiet; the replay flips to RACING only inside its physics steps
  game.replay = p;
  if (!document.getElementById('rb-rp-css')) document.head.appendChild(Object.assign(h('style', ''), { id: 'rb-rp-css', textContent: CSS }));
  document.body.classList.add('rb-replay');
  const bar = h('div', 'rb-rp');
  bar.setAttribute('role', 'toolbar');
  const tag = h('div', 'tag', t('rp.title'));
  const play = h('button', 'rb-btn', '') as HTMLButtonElement;
  const range = Object.assign(document.createElement('input'), { type: 'range', min: '0', max: String(p.duration), step: '0.05' });
  range.setAttribute('aria-label', t('rp.scrub'));
  const tm = h('span', 'tm', '');
  const spd = h('div', 'spd');
  const sb = SPEEDS.map((s) => { const b = h('button', 'rb-btn', `${s}x`); b.addEventListener('click', () => { p.speed = s; sync(); }); spd.append(b); return b; });
  const cam = h('button', 'rb-btn', '');
  const car = h('button', 'rb-btn', '');
  const back = h('button', 'rb-btn hot', t('rp.back'));
  const reel = h('button', 'rb-btn', t('rp.reel'));
  reel.title = t('rp.reelHint', { o: p.scan.counts.overtake, n: p.scan.counts.nearMiss, c: p.scan.counts.crash });
  reel.addEventListener('click', () => { p.playReel(); sync(); });
  const photo = h('button', 'rb-btn', t('rp.photo'));
  photo.addEventListener('click', () => { window.removeEventListener('keydown', onKey, true); openPhoto(p, engine, () => { window.addEventListener('keydown', onKey, true); sync(); }); });
  const clip = h('button', 'rb-btn', t('rp.clip'));
  if (!clipMime()) clip.hidden = true; // no MediaRecorder (old Safari): no button
  let recording = false;
  clip.addEventListener('click', async () => {
    const cv = document.querySelector('#app canvas') as HTMLCanvasElement | null;
    if (!cv || recording) return;
    recording = true;
    bar.classList.add('rec');
    tag.textContent = t('rp.recording');
    const blob = await recordClip(cv, () => p.playReel(), () => p.reelEnd < 0);
    recording = false;
    bar.classList.remove('rec');
    tag.textContent = blob ? t(await deliverClip(blob) === 'shared' ? 'rp.shared' : 'rp.saved') : t('rp.clipFail');
    window.setTimeout(() => { tag.textContent = t('rp.title'); }, 4000);
    sync();
  });
  const gap = h('span', 'grow');
  bar.append(tag, play, range, tm, spd, cam, car, reel, clip, photo, gap, back);
  document.body.appendChild(bar);
  let dragging = false;
  const sync = (): void => {
    play.textContent = p.paused ? '▶' : '❚❚';
    play.setAttribute('aria-label', t(p.paused ? 'rp.play' : 'rp.pause'));
    if (!dragging) range.value = String(p.time);
    tm.textContent = `${clock(p.time)} / ${clock(p.duration)}`;
    sb.forEach((b, i) => b.classList.toggle('on', SPEEDS[i] === p.speed));
    cam.textContent = t(CAM_KEY[p.cam.mode]);
    car.textContent = p.followName;
  };
  const toggle = (): void => { if (p.paused && p.k >= p.length) p.seek(0); p.reelEnd = -1; p.paused = !p.paused; sync(); };
  play.addEventListener('click', toggle);
  range.addEventListener('pointerdown', () => { dragging = true; });
  range.addEventListener('input', () => { p.reelEnd = -1; p.seek(Number(range.value)); sync(); });
  range.addEventListener('change', () => { dragging = false; sync(); });
  cam.addEventListener('click', () => { p.nextCam(); sync(); });
  car.addEventListener('click', () => { p.nextCar(); sync(); });
  const timer = window.setInterval(sync, 120);
  const onKey = (e: KeyboardEvent): void => {
    const k = e.code;
    if (k === 'Space') toggle();
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { p.seek(p.time + (k === 'ArrowLeft' ? -5 : 5)); sync(); }
    else if (k === 'KeyC') { p.nextCam(); sync(); }
    else if (k === 'KeyV') { p.nextCar(); sync(); }
    else if (k === 'KeyH') { p.playReel(); sync(); }
    else if (k === 'Escape' || k === 'Backspace') close();
    else if (k !== 'Enter' && k !== 'KeyR' && k !== 'KeyP') return;
    e.preventDefault();
    e.stopImmediatePropagation(); // the podium's Enter (race again) and Esc (menu) must not fire under the replay
  };
  window.addEventListener('keydown', onKey, true);
  const close = (): void => {
    window.removeEventListener('keydown', onKey, true);
    window.clearInterval(timer);
    bar.remove();
    document.body.classList.remove('rb-replay');
    p.close();
    game.replay = null;
    game.state = state === 'RACING' ? 'PODIUM' : state;
    reopenResults();
  };
  back.addEventListener('click', close);
  sync();
}
