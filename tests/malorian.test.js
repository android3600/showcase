import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildMalorianParts } from '../scripts/make-malorian.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('말로리안 암즈 3516', () => {
  const parts = buildMalorianParts();

  it('총열이 앞으로, 손잡이가 아래로 향하고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.4);
    expect(size.y).toBeGreaterThan(size.z * 2.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    const grip = boxOf(parts.find((part) => part.name === 'grip').geometry);
    expect(grip.max.x).toBeLessThan(whole.getCenter(new THREE.Vector3()).x);
    expect(grip.min.y).toBeCloseTo(whole.min.y, 3);
  });

  it('손잡이에 구멍 두 개가 옆으로 뚫려 있다', () => {
    const solid = parts.filter(({ name }) => name !== 'void').map(({ geometry }) =>
      new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
    for (const [px, py] of [[415, 805], [380, 915]]) {
      const ray = new THREE.Raycaster(new THREE.Vector3((px - 1130) / 542, (200 - py) / 542, 2), new THREE.Vector3(0, 0, -1));
      expect(ray.intersectObjects(solid)).toHaveLength(0);
    }
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) {
        expect([...geometry.getAttribute(key).array].every(Number.isFinite)).toBe(true);
      }
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});
