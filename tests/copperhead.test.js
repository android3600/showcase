import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildCopperheadTextures } from '../scripts/copperhead-textures.mjs';
import { buildDividedTextures } from '../scripts/divided-textures.mjs';
import { buildCopperheadParts, X, Y } from '../scripts/make-copperhead.mjs';
import { buildDividedParts } from '../scripts/make-divided.mjs';
import { buildPsalmParts } from '../scripts/make-psalm.mjs';
import { buildSidewinderParts } from '../scripts/make-sidewinder.mjs';
import { buildPsalmTextures } from '../scripts/psalm-textures.mjs';
import { buildSidewinderTextures } from '../scripts/sidewinder-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('코퍼헤드', () => {
  const parts = buildCopperheadParts();
  const psalm = buildPsalmParts();
  const sidewinder = buildSidewinderParts();
  const divided = buildDividedParts();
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
    ['코퍼헤드 개머리판', parts, 65.2, 71.2], ['코퍼헤드 경첩', parts, 114, 72], ['코퍼헤드 방아쇠울', parts, 163, 87], ['코퍼헤드 가늠자', parts, 145.5, 55],
    ['코퍼헤드 가늠쇠', parts, 292, 55.5], ['코퍼헤드 탄창 밑 고리', parts, 157, 138.8],
    ['사이드와인더 개머리판', sidewinder, 65.2, 71.2], ['사이드와인더 방아쇠울', sidewinder, 163, 87], ['사이드와인더 탄창 밑 고리', sidewinder, 157, 138.8],
  ])('%s: 옆으로 뚫려 있다', (_, built, px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
    const hits = built.flatMap(({ name, geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
    expect(hits).toEqual([]);
  });

  it.each([
    ['코퍼헤드', parts, buildCopperheadTextures], ['시편 11:6', psalm, buildPsalmTextures],
    ['사이드와인더', sidewinder, buildSidewinderTextures], ['디바이디드 위 스탠드', divided, buildDividedTextures],
  ])('%s: 부품마다 칠할 질감이 있다', async (_, built, buildTextures) => {
    const surfaces = new Set(built.map((item) => item.material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    expect(Object.keys(await buildTextures())).toEqual(expect.arrayContaining([...surfaces]));
  }, 60000);

  it.each([['코퍼헤드', parts], ['시편 11:6', psalm], ['사이드와인더', sidewinder], ['디바이디드 위 스탠드', divided]])('%s: 값이 정상이고 면 수가 지나치게 많지 않다', (_, built) => {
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
