import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildAchillesTextures } from '../scripts/achilles-textures.mjs';
import { buildAchillesXmod2Textures } from '../scripts/achilles-xmod2-textures.mjs';
import { buildAchillesParts, X, Y } from '../scripts/make-achilles.mjs';
import { buildAchillesXmod2Parts } from '../scripts/make-achilles-xmod2.mjs';
import { buildWidowMakerParts } from '../scripts/make-widow-maker.mjs';
import { buildWidowMakerTextures } from '../scripts/widow-maker-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const achilles = buildAchillesParts();
const pick = (name) => boxOf(achilles.find((item) => item.name === name).geometry);

describe('아킬레스', () => {
  it('개머리판이 뒤로, 총구가 앞으로 뻗고 좌우가 대칭이다', () => {
    const whole = achilles.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 4);
    expect(size.y).toBeGreaterThan(size.z * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(pick('pad').min.x).toBeCloseTo(whole.min.x, 3);
    expect(pick('muzzle-rim').max.x).toBeCloseTo(whole.max.x, 3);
    expect(pick('foregrip').min.y).toBeCloseTo(whole.min.y, 3);
  });

  it.each([['뼈대', 110, 100], ['방아쇠울', 155, 99.6], ['앞손잡이', 192, 112]])('%s 안쪽이 옆으로 뚫려 있다', (_, px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
    const hits = achilles.flatMap(({ name, geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
    expect(hits).toEqual([]);
  });
});

describe('아킬레스 계열', () => {
  it.each([
    ['아킬레스', () => achilles, buildAchillesTextures],
    ['위도우 메이커', buildWidowMakerParts, buildWidowMakerTextures],
    ['아킬레스 X-MOD2', buildAchillesXmod2Parts, buildAchillesXmod2Textures],
  ])('%s: 값이 정상이고 부품마다 칠할 질감이 있다', async (_, build, buildTextures) => {
    const parts = build();
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
    const surfaces = new Set(parts.map(({ material }) => material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    expect(Object.keys(await buildTextures())).toEqual(expect.arrayContaining([...surfaces]));
  }, 60000);
});
