import type { Camera, Object3D, Scene, WebGLRenderer } from 'three';

/**
 * Compiles every material in the scene now, hidden ones included (tyre smoke, skid marks, sparks, splashes, nitro):
 * otherwise each compiles the first time it appears, mid-race, which on a phone GPU is a visible hitch at the first
 * drift or scrape (owner 2026-12-08). One call per race load; three caches programs, so repeats cost only new ones.
 */
export function warmShaders(renderer: WebGLRenderer, scene: Scene, camera: Camera): void {
  const shown: Object3D[] = [];
  scene.traverse((o) => { if (!o.visible) { o.visible = true; shown.push(o); } });
  try {
    renderer.compile(scene, camera);
  } finally {
    for (const o of shown) o.visible = false;
  }
}
