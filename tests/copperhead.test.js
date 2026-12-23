import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildCopperheadTextures } from '../scripts/copperhead-textures.mjs';
import { buildCopperheadParts, X, Y } from '../scripts/make-copperhead.mjs';
import { buildPsalmParts } from '../scripts/make-psalm.mjs';
import { buildPsalmTextures } from '../scripts/psalm-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('코퍼헤드', () => {
  const parts = buildCopperheadParts();
  const psalm = buildPsalmParts();
  const part = (name) => parts.find((item) => item.name === name);

  it('개머리판이 뒤로, 총열이 앞으로 뻗고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 3);
    expect(size.y).toBeGreaterThan(size.z * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('butt').geometry).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(part('muzzle').geometry).max.x).toBeCloseTo(whole.max.x, 3);
    expect(boxOf(part('magazine-base').geometry).min.y).toBeCloseTo(whole.min.y, 3);
  });

  it.each([
    ['개머리판 구멍', 65.2, 71.2], ['경첩', 114, 72], ['방아쇠울', 163, 87], ['가늠자', 145.5, 55], ['가늠쇠', 292, 55.5], ['탄창 밑 고리', 157, 138.8],
  ])('%s: 옆으로 뚫려 있다', (_, px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
    const hits = parts.flatMap(({ name, geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
    expect(hits).toEqual([]);
  });

  it.each([
    ['코퍼헤드', parts, buildCopperheadTextures], ['시편 11:6', psalm, buildPsalmTextures],
  ])('%s: 부품마다 칠할 질감이 있다', async (_, built, buildTextures) => {
    const surfaces = new Set(built.map((item) => item.material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    expect(Object.keys(await buildTextures())).toEqual(expect.arrayContaining([...surfaces]));
  }, 60000);

  it.each([['코퍼헤드', parts], ['시편 11:6', psalm]])('%s: 값이 정상이고 면 수가 지나치게 많지 않다', (_, built) => {
    let triangles = 0;
    for (const { geometry } of built) {
      for (const key of ['position', 'normal', 'uv']) {
        expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      }
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});
