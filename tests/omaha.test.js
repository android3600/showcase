import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildOmahaParts } from '../scripts/make-omaha.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('오마하', () => {
  const parts = buildOmahaParts();
  const part = (name) => parts.find((item) => item.name === name);

  it('총열이 앞으로, 손잡이가 아래로 향하고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.15);
    expect(size.y).toBeGreaterThan(size.z * 2.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('grip').geometry).max.x).toBeLessThan(whole.getCenter(new THREE.Vector3()).x);
    expect(boxOf(part('magazine').geometry).min.y).toBeCloseTo(whole.min.y, 3);
  });

  it('방아쇠울은 손가락이 들어가게 옆으로 뚫려 있다', () => {
    const ray = new THREE.Raycaster(new THREE.Vector3((1920 - 1900) / 540, (900 - 770) / 540, 2), new THREE.Vector3(0, 0, -1));
    const hits = parts.flatMap(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))));
    expect(hits).toHaveLength(0);
  });

  it('변형 모델은 표면 이름만 바꿔 만들 수 있다', () => {
    const variant = buildOmahaParts({ frame: 'gold', grip: 'wood' });
    const surfaceOf = (name) => variant.find((item) => item.name === name).material.surface;
    expect(['frame', 'nose', 'rail', 'magazine', 'grip'].map(surfaceOf)).toEqual(['gold', 'gold', 'gold', 'gold', 'wood']);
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
