import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildApparitionParts } from '../scripts/make-apparition.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('애퍼리션', () => {
  const parts = buildApparitionParts();

  it('총열이 앞으로, 손잡이가 아래로 향하고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.4);
    expect(size.y).toBeGreaterThan(size.z * 2.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    const grip = parts.find((part) => part.name === 'grip');
    expect(boxOf(grip.geometry).max.x).toBeLessThan(0);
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

  it('제조사 이름과 문양은 한쪽 면에만 새긴다', () => {
    const p = parts.find((part) => part.name === 'decals').geometry.getAttribute('position');
    const triangles = { front: 0, back: 0 };
    for (let i = 0; i < p.count; i += 3) triangles[p.getZ(i) > 0 ? 'front' : 'back'] += 1;
    expect(triangles.front - triangles.back).toBe(4); // 각인 두 장
  });
});
