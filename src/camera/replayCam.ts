import { MathUtils, type PerspectiveCamera, Vector3 } from 'three';
import type { TrackSample } from '../types/game';

export type ReplayCamMode = 'chase' | 'tv' | 'heli' | 'bumper' | 'photo';
export const REPLAY_CAMS: readonly ReplayCamMode[] = ['chase', 'tv', 'heli', 'bumper'];

/** Trackside posts: one every POST_GAP metres, on a pole leaning just over the road edge (street circuits have facades at the kerb). */
const POST_GAP = 90, POST_IN = 0.8, POST_H = 6.5;

/**
 * Replay cameras around one followed car (pose given each frame): chase (soft spring behind), trackside TV (fixed posts
 * along the road that zoom to keep the car a steady size, cutting to the next post as the car passes), heli (high and
 * behind, looking down), bumper (low on the nose). Allocation free per frame.
 */
export class ReplayCam {
  mode: ReplayCamMode = 'chase';
  private readonly cam: PerspectiveCamera;
  private readonly posts: Float32Array; // x, y, z per post
  private readonly pos = new Vector3();
  private readonly look = new Vector3();
  private readonly want = new Vector3();
  private post = -1;
  private snap = true;
  /** Photo mode's free orbit around the car: yaw (rad, 0 = behind), pitch (rad above the horizon), distance (m), field of view. */
  readonly orbit = { yaw: 0.6, pitch: 0.18, dist: 7, fov: 45 };

  private readonly track: readonly TrackSample[];

  constructor(cam: PerspectiveCamera, track: readonly TrackSample[]) {
    this.cam = cam;
    this.track = track;
    let len = 0;
    for (let i = 1; i < track.length; i++) len += Math.hypot(track[i].position.x - track[i - 1].position.x, track[i].position.z - track[i - 1].position.z);
    const step = Math.max(1, Math.round((track.length * POST_GAP) / Math.max(1, len))), n = Math.floor(track.length / step);
    this.posts = new Float32Array(n * 3);
    for (let p = 0; p < n; p++) {
      const s = track[p * step], side = p % 2 ? 1 : -1, off = Math.max(1, s.width / 2 - POST_IN); // alternate sides of the road
      this.posts[p * 3] = s.position.x - s.tangent.z * off * side;
      this.posts[p * 3 + 1] = s.position.y + POST_H;
      this.posts[p * 3 + 2] = s.position.z + s.tangent.x * off * side;
    }
  }

  /** Jump instead of easing on the next frame (after a seek, a camera or car change). */
  cut(): void {
    this.snap = true;
    this.post = -1;
  }

  update(dt: number, x: number, y: number, z: number, h: number, speed: number): void {
    const fx = Math.sin(h), fz = Math.cos(h), c = this.cam;
    let fov = 60, ease = 6;
    if (this.mode === 'photo') {
      const o = this.orbit, a = h + Math.PI + o.yaw, cp = Math.cos(o.pitch);
      // street circuits have facades at the kerb: pull the camera in until it stands over the road (or above the roofs)
      let d = o.dist;
      for (let i = 0; i < 10 && d > 2 && o.pitch < 0.9 && this.onRoad(x, z) && !this.onRoad(x + Math.sin(a) * d * cp, z + Math.cos(a) * d * cp); i++) d *= 0.85;
      this.want.set(x + Math.sin(a) * d * cp, y + 0.7 + Math.sin(o.pitch) * d, z + Math.cos(a) * d * cp);
      this.look.set(x, y + 0.7, z);
      fov = o.fov;
      ease = 1000;
    } else if (this.mode === 'tv') {
      let best = -1, bd = Infinity;
      for (let p = 0; p < this.posts.length / 3; p++) {
        const dx = this.posts[p * 3] - x, dz = this.posts[p * 3 + 2] - z, d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = p; }
      }
      if (best !== this.post) { this.post = best; this.snap = true; } // a TV cut, never a swoop
      this.want.set(this.posts[best * 3], this.posts[best * 3 + 1], this.posts[best * 3 + 2]);
      fov = MathUtils.clamp(MathUtils.radToDeg(2 * Math.atan(5.5 / Math.max(1, Math.sqrt(bd)))), 8, 55);
      ease = 50;
      this.look.set(x, y + 0.6, z);
    } else if (this.mode === 'heli') {
      this.want.set(x - fx * 22, y + 26, z - fz * 22);
      this.look.set(x + fx * 8, y, z + fz * 8);
      fov = 50;
      ease = 2.5;
    } else if (this.mode === 'bumper') {
      this.want.set(x + fx * 2.3, y + 0.55, z + fz * 2.3);
      this.look.set(x + fx * 30, y + 0.4, z + fz * 30);
      fov = 75;
      ease = 1000;
    } else {
      const back = 6.4 + Math.min(2, speed / 30);
      this.want.set(x - fx * back, y + 2.3, z - fz * back);
      this.look.set(x + fx * 4, y + 1, z + fz * 4);
      fov = 62 + Math.min(14, speed / 4);
    }
    if (this.snap) this.pos.copy(this.want);
    else this.pos.lerp(this.want, 1 - Math.exp(-ease * dt));
    this.snap = false;
    c.position.copy(this.pos);
    c.lookAt(this.look);
    if (Math.abs(c.fov - fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
  }

  /** Is (x, z) over the road (centre line +- half width + 1 m)? Photo mode only: a plain search over the samples. */
  private onRoad(x: number, z: number): boolean {
    let best = 0, bd = Infinity;
    for (let i = 0; i < this.track.length; i++) { const p = this.track[i].position, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = i; } }
    const s = this.track[best];
    return Math.abs((x - s.position.x) * -s.tangent.z + (z - s.position.z) * s.tangent.x) <= s.width / 2 + 1;
  }
}
