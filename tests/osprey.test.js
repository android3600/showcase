import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildOspreyTextures } from '../scripts/osprey-textures.mjs';
import { buildOspreyParts, X, Y } from '../scripts/make-osprey.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildOspreyParts();
const pick = (name) => boxOf(parts.find((item) => item.name === name).geometry);

/** 옆에서 곧게 봤을 때 걸리는 부품의 이름 */
function through(px, py) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
  return parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
}

describe('오스프레이', () => {
  it('총열이 앞으로 길게 뻗고, 탄창이 손잡이 뒤에 있으며, 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(pick('barrel').max.x).toBeCloseTo(whole.max.x, 3);
    expect(pick('receiver').min.x).toBeCloseTo(whole.min.x, 3);
    expect(pick('magazine').max.x).toBeLessThan(pick('grip').min.x);
  });

  it.each([
    ['방아쇠울', 213, 113], ['가늠쇠', 265.7, 78], ['총열과 윗틀 사이', 250, 80], ['총구의 옆 구멍', 353, 88.5],
  ])('%s: 옆으로 뚫려 있다', (_, px, py) => {
    expect(through(px, py)).toEqual([]);
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });

  it('부품마다 칠할 질감이 있다', async () => {
    const surfaces = new Set(parts.map((item) => item.material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    expect(Object.keys(await buildOspreyTextures())).toEqual(expect.arrayContaining([...surfaces]));
  }, 60000);
});
