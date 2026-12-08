import type { Object3D } from 'three';

/**
 * Compile an object's shaders before it is shown (set by the engine: renderer.compileAsync, which uses the GPU's
 * parallel compile where it exists). Used when a loaded car model replaces the placeholder mid-race: swapping only once
 * its shaders are ready means no frame waits on a compile (owner 2026-12-08: hitches). Null in tests: swap at once.
 */
export const SHADERS: { ready: ((o: Object3D) => Promise<unknown>) | null } = { ready: null };
