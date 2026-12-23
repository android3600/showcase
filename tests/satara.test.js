import { readFile } from 'node:fs/promises';
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildOrderParts } from '../scripts/make-order.mjs';
import { buildSataraParts, COILS, X, Y } from '../scripts/make-satara.mjs';
import { DECALS } from '../scripts/satara-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildSataraParts();
const pick = (name) => boxOf(parts.find((part) => part.name === name).geometry);

/** 옆에서 곧게 들여다봤을 때 처음 닿는 부품 */
function fromSide(px, py, side = 1) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), side * 2), new THREE.Vector3(0, 0, -side));
  return parts.flatMap(({ name, geometry }) => ray.intersectObject(new THREE.Mesh(geometry)).map(({ distance }) => ({ name, distance })))
    .toSorted((a, b) => a.distance - b.distance)[0]?.name;
}

describe('로스토빅 DB-2 사타라', () => {
  it('어깨판이 뒤로, 총열 덮개가 앞으로 길게 뻗고 좌우가 대칭이다', () => {
    const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 4);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(pick('stock-cap').min.x).toBeCloseTo(whole.min.x, 3);
    expect(pick('shroud').max.x).toBeCloseTo(whole.max.x, 3);
    expect(pick('barrels').max.x).toBeLessThan(whole.max.x);
  });

  it('전자석 세 덩어리가 양쪽 옆에서 보이고 그 사이로 총열이 드러난다', () => {
    for (const side of [1, -1]) {
      for (const at of COILS) expect(fromSide(at + 11, 63, side)).toBe('coils');
      for (const px of [231, 294]) expect(fromSide(px, 72, side)).toBe('barrels');
    }
  });

  it('방아쇠울이 옆으로 뚫려 있고 전지 상자는 전자석보다 아래로 내려온다', () => {
    expect(fromSide(166, 92)).toBeUndefined();
    expect(pick('box').min.y).toBeLessThan(pick('coil-base').min.y);
  });

  it('각인이 그림 안의 자리를 쓴다', () => {
    for (const [name, [left, top, width, height]] of Object.entries(DECALS).filter(([key]) => key !== 'size')) {
      expect(left + width, name).toBeLessThanOrEqual(DECALS.size);
      expect(top + height, name).toBeLessThanOrEqual(DECALS.size);
    }
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(120000);
  });
});

describe('오더', () => {
  const variant = buildOrderParts();
  const surfaceOf = (name) => variant.find((part) => part.name === name).material.surface;

  it('사타라와 같은 모양에 나무 개머리판과 놋쇠 기관부를 달았다', () => {
    expect(variant.map(({ name }) => name)).toEqual(parts.map(({ name }) => name));
    expect(surfaceOf('stock')).toBe('wood');
    expect(surfaceOf('receiver')).toBe('brass');
    expect(surfaceOf('coils')).toBe('coil');
  });

  it.each([['satara', parts], ['order', variant]])('%s.glb: 부품마다 쓸 질감이 있고 남는 질감이 없다', async (id, list) => {
    const file = await readFile(new URL(`../models/${id}.glb`, import.meta.url));
    const { materials } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
    const used = new Set(list.map(({ material }) => material.surface));
    expect(materials.map(({ name }) => name).toSorted()).toEqual([...used].toSorted());
  });
});
