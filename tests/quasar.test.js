import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildGrisGrisParts } from '../scripts/make-gris-gris.mjs';
import { buildQuasarParts, SCALE, X, Y } from '../scripts/make-quasar.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe.each([['DR-12 퀘이사', buildQuasarParts], ['그리스-그리스', buildGrisGrisParts]])('%s', (_, build) => {
  const parts = build();
  const part = (name) => boxOf(parts.find((item) => item.name === name).geometry);

  it('총열이 앞으로, 손잡이가 아래로 향하고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(283 / SCALE, 1);
    expect(size.x).toBeGreaterThan(size.y * 1.3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 2);
    expect(part('grip').min.y).toBeLessThan(part('slide').min.y - 1);
  });

  it('원반 탄창이 몸체보다 넓고, 덮개 위로는 나오지 않는다', () => {
    expect(part('drum').max.z).toBeGreaterThan(part('frame').max.z * 1.5);
    expect(part('drum').max.y).toBeLessThan(part('hood').max.y);
    expect(part('drum').max.x).toBeLessThan(part('grip').min.x);
  });

  /** 옆에서 그림의 화소 자리를 곧게 꿰뚫어 봤을 때 닿는 면 */
  const hitsAt = (px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
    return parts.flatMap(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))));
  };

  it.each([['방아쇠울', 295, 104], ['탄창과 손잡이 사이', 165, 95]])('%s은 옆으로 뚫려 있다', (_name, px, py) => {
    expect(hitsAt(px, py)).toHaveLength(0);
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) {
        expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      }
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});

it('표면 이름만 바꿔 퀘이사 변형을 만들 수 있다', () => {
  const variant = buildQuasarParts({ frame: 'gold', slide: 'white' });
  const surfaceOf = (name) => variant.find((item) => item.name === name).material.surface;
  expect(['frame', 'hood', 'cradle', 'strut', 'slide'].map(surfaceOf)).toEqual(['gold', 'gold', 'gold', 'gold', 'white']);
});
