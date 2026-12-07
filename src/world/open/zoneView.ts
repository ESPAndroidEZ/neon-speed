import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial } from 'three';
import { heightAt } from '../roads/height';

/**
 * Glowing rings on the ground (drift zones, race starts, shops): every ring in one mesh (one draw call). A ring with its
 * own `color` (core/eventColors) is tinted per vertex; the others take `color`.
 */
export function zoneMesh(zones: readonly { x: number; z: number; r: number; color?: number }[], color = 0x18d8ff): Mesh {
  const pos: number[] = [], idx: number[] = [], col: number[] = [], SEG = 48, W = 1.6, tint = new Color();
  const own = zones.some((z) => z.color !== undefined);
  for (const z of zones) {
    const y = heightAt(z.x, z.z) + 0.08, b = pos.length / 3;
    tint.set(z.color ?? color);
    if (own) for (let k = 0; k <= SEG * 2 + 1; k++) col.push(tint.r, tint.g, tint.b);
    for (let k = 0; k <= SEG; k++) {
      const a = (k / SEG) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(z.x + c * z.r, y, z.z + s * z.r, z.x + c * (z.r - W), y, z.z + s * (z.r - W));
      if (k < SEG) { const i = b + k * 2; idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  if (own) geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  const mesh = new Mesh(geo, new MeshBasicMaterial({ color: new Color(own ? 0xffffff : color), vertexColors: own, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false, side: 2 }));
  mesh.name = 'drift-zones';
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 2;
  return mesh;
}
