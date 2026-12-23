import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildAjaxTextures } from '../scripts/ajax-textures.mjs';
import { buildAjaxParts, X, Y } from '../scripts/make-ajax.mjs';
import { buildMoronLabeParts } from '../scripts/make-moron-labe.mjs';
import { buildPitBullParts } from '../scripts/make-pit-bull.mjs';
import { buildMoronLabeTextures } from '../scripts/moron-labe-textures.mjs';
import { buildPitBullTextures } from '../scripts/pit-bull-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const ajax = buildAjaxParts();
const moronLabe = buildMoronLabeParts();
const pitBull = buildPitBullParts();
const pick = (parts, name) => parts.find((item) => item.name === name);

describe('아약스', () => {
  it('개머리판이 뒤로, 총열이 앞으로 뻗고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of ajax) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 2);
    expect(size.y).toBeGreaterThan(size.z * 4);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(pick(ajax, 'pad').geometry).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(pick(ajax, 'barrel').geometry).max.x).toBeCloseTo(whole.max.x, 3);
    expect(boxOf(pick(ajax, 'blocks').geometry).min.y).toBeCloseTo(whole.min.y, 3);
  });

  it('방아쇠울이 옆으로 뚫려 있다', () => {
    const ray = new THREE.Raycaster(new THREE.Vector3(X(152), Y(80), 2), new THREE.Vector3(0, 0, -1));
    const hits = ajax.flatMap(({ name, geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
    expect(hits).toEqual([]);
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    for (const parts of [ajax, moronLabe, pitBull]) {
      let triangles = 0;
      for (const { geometry } of parts) {
        for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
        triangles += geometry.getAttribute('position').count / 3;
      }
      expect(triangles).toBeLessThan(100000);
    }
  });
});

describe('아약스 변형', () => {
  it('모론 라베는 탄창 양쪽 옆면에 그림이 붙는다', () => {
    const { min, max } = boxOf(pick(moronLabe, 'decals').geometry);
    expect(min.y).toBeLessThan(Y(150));
    expect(max.z).toBeCloseTo(-min.z, 3);
  });

  it('핏불은 가늠자가 없고, 칠한 부품의 질감 좌표가 그림 한 장 안에 든다', () => {
    expect(pick(pitBull, 'sight')).toBeUndefined();
    const coated = pitBull.filter(({ material }) => material.surface === 'coat');
    expect(coated.length).toBeGreaterThan(5);
    for (const { geometry } of coated) expect(geometry.getAttribute('uv').array.every((v) => v > 0 && v < 1)).toBe(true);
  });

  it.each([
    ['아약스', ajax, buildAjaxTextures], ['모론 라베', moronLabe, buildMoronLabeTextures], ['핏불', pitBull, buildPitBullTextures],
  ])('%s: 부품마다 칠할 질감이 있다', async (_, parts, buildTextures) => {
    const surfaces = new Set(parts.map((item) => item.material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    expect(Object.keys(await buildTextures())).toEqual(expect.arrayContaining([...surfaces]));
  }, 60000);
});
