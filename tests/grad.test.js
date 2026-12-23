import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildBorzayaParts } from '../scripts/make-borzaya.mjs';
import { buildGradParts, X, Y } from '../scripts/make-grad.mjs';
import { buildOFiveParts } from '../scripts/make-o-five.mjs';
import { buildOverwatchParts } from '../scripts/make-overwatch.mjs';
import { buildSparkyParts } from '../scripts/make-sparky.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const grad = buildGradParts();
const overwatch = buildOverwatchParts();
const oFive = buildOFiveParts();
const sparky = buildSparkyParts();
const borzaya = buildBorzayaParts();
const pick = (parts, name) => parts.find((item) => item.name === name);

/** 옆에서 [화소 x, 화소 y] 를 꿰뚫어 볼 때 걸리는 부품 이름 */
function lookThrough(parts, px, py) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  return parts.flatMap(({ name, geometry }) => ray.intersectObject(new THREE.Mesh(geometry, material)).map(() => name));
}

describe('그라드', () => {
  it('어깨받이가 뒤로, 총구가 앞으로 뻗은 긴 총이고 좌우가 거의 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of grad) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 4);
    expect(size.y).toBeGreaterThan(size.z * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(pick(grad, 'pad').geometry).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(pick(grad, 'muzzle').geometry).max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('조준경 다리 밑, 앞 손잡이 안쪽, 총구 마개의 창이 옆으로 뚫려 있다', () => {
    for (const [px, py] of [[115, 81.4], [190, 99.8], [204, 106.2], [329.4, 90.2], [336.2, 90.2]]) expect(lookThrough(grad, px, py)).toEqual([]);
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    for (const parts of [grad, overwatch, oFive, sparky, borzaya]) {
      let triangles = 0;
      for (const { geometry } of parts) {
        for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
        triangles += geometry.getAttribute('position').count / 3;
      }
      expect(triangles).toBeLessThan(100000);
    }
  });
});

describe('그라드 변형', () => {
  it('오버워치는 총구 마개 대신 총열보다 훨씬 굵은 소음기를 끼운다', () => {
    const width = (parts, name) => boxOf(pick(parts, name).geometry).getSize(new THREE.Vector3()).z;
    expect(width(overwatch, 'muzzle')).toBeGreaterThan(width(overwatch, 'barrel') * 2);
    expect(width(grad, 'muzzle')).toBeLessThan(width(grad, 'barrel') * 1.5);
  });

  it('오’파이브와 스파키의 조준경은 그라드보다 짧고, 스파키에만 전선이 있다', () => {
    const length = (parts) => boxOf(pick(parts, 'scope').geometry).getSize(new THREE.Vector3()).x;
    expect(length(oFive)).toBeLessThan(length(grad) * 0.7);
    expect(length(sparky)).toBeLessThan(length(grad) * 0.7);
    expect([grad, overwatch, oFive, sparky, borzaya].map((parts) => Boolean(pick(parts, 'cables')))).toEqual([false, false, false, true, false]);
  });

  it('보르자야는 조준경 대신 낮은 가늠자를 단다', () => {
    expect(pick(borzaya, 'scope')).toBeUndefined();
    expect(boxOf(pick(borzaya, 'sight').geometry).max.y).toBeLessThan(boxOf(pick(grad, 'scope').geometry).max.y);
  });

  // 질감을 다시 구우면 배포 서버에서 오래 걸리므로, 저장된 모델의 머리말만 읽어 견준다
  it.each([['grad', grad], ['overwatch', overwatch], ['o-five', oFive], ['sparky', sparky], ['borzaya', borzaya]])('%s.glb: 저장된 모델이 지금 부품과 같고 표면마다 질감이 있다', (id, parts) => {
    const file = readFileSync(new URL(`../models/${id}.glb`, import.meta.url));
    const { nodes, meshes, materials } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    const saved = nodes.filter(({ mesh }) => mesh !== undefined).map(({ name, mesh }) => [name, materials[meshes[mesh].primitives[0].material]]);
    expect(saved.map(([name, material]) => [name, material.name])).toEqual(parts.map(({ name, material }) => [name, material.surface]));
    for (const [, material] of saved) if (material.name !== 'void') expect(material.pbrMetallicRoughness.baseColorTexture).toBeDefined();
  });
});
