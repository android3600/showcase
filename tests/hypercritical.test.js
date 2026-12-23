import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildHypercriticalParts, X, Y } from '../scripts/make-hypercritical.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('하이퍼크리티컬', () => {
  const parts = buildHypercriticalParts();
  const box = (name) => boxOf(parts.find((item) => item.name === name).geometry);

  /** 그림의 화소 위치를 옆에서 곧게 꿰뚫었을 때 닿는 부품들 */
  const pierce = (px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
    return parts.filter(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).length > 0).map(({ name }) => name);
  };

  it('탄창이 손잡이 뒤에 있고 총구가 가장 앞에 있으며 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(box('magazine').max.x).toBeLessThan(X(173));
    expect(box('foregrip').min.x).toBeGreaterThan(X(212));
    expect(box('barrel').max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('방아쇠울, 두 손잡이 사이, 총열 덮개 아래, 소염기의 구멍은 옆으로 뚫려 있다', () => {
    for (const [px, py] of [[203, 93], [215, 100], [220, 80], [334, 65.4], [343.7, 67.9]]) expect(pierce(px, py)).toEqual([]);
    expect(pierce(180, 105)).toContain('frame');
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(150000);
  });

  it('변형은 부품의 표면만 바꿔도 모양이 같다', () => {
    const variant = buildHypercriticalParts({ stock: 'other' });
    const surfaceOf = (list, name) => list.find((item) => item.name === name).material.surface;
    expect(surfaceOf(variant, 'receiver')).toBe('other');
    expect(variant.map(({ geometry }) => geometry.getAttribute('position').count)).toEqual(parts.map(({ geometry }) => geometry.getAttribute('position').count));
  });
});
