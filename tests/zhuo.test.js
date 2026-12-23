import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { DECALS } from '../scripts/zhuo-textures.mjs';
import { buildBaXingChongParts } from '../scripts/make-ba-xing-chong.mjs';
import { BARREL_ROWS, BARREL_Z, buildZhuoParts, X, Y } from '../scripts/make-zhuo.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildZhuoParts();
const pick = (name) => boxOf(parts.find((part) => part.name === name).geometry);
const meshes = parts.map(({ name, geometry }) => {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  return Object.assign(mesh, { name });
});

/** 한 점에서 곧게 들여다봤을 때 닿는 부품. 가까운 것부터 */
const look = (from, direction) => new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...direction))
  .intersectObjects(meshes).map(({ object, distance }) => ({ name: object.name, distance }));

describe('캉 타오 L-69 주오', () => {
  it('어깨판이 뒤로, 총열이 앞으로 뻗고 좌우가 대칭이다', () => {
    const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 3.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(pick('pad').min.x).toBeCloseTo(whole.min.x, 1);
    expect(pick('barrels').max.x).toBeCloseTo(whole.max.x, 3);
  });

  it.each([
    ['어깨판과 개머리 사이', 50.4, 118], ['엄지 구멍', 142, 92], ['방아쇠 앞', 185, 85], ['손잡이 앞', 178, 104],
  ])('%s: 옆으로 뚫려 있다', (_, px, py) => {
    expect(look([X(px), Y(py), 2], [0, 0, -1])).toEqual([]);
  });

  it.each(BARREL_ROWS.flatMap((row) => [[row, BARREL_Z], [row, -BARREL_Z]]))('높이 %s, 좌우 %s 의 총구가 안쪽 깊은 곳까지 뚫려 있다', (row, z) => {
    const front = pick('barrels').max.x;
    const [first] = look([front + 1, Y(row) + 0.002, z + 0.003], [-1, 0, 0]);
    expect(first.name).toBe('void');
    expect(first.distance - 1).toBeGreaterThan(0.12);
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
    expect(triangles).toBeLessThan(100000);
  });
});

describe('바 싱 총', () => {
  it('주오와 같은 몸체에 붉은 조준 장치, 노란 띠, 경고 표지만 다르다', () => {
    const variant = buildBaXingChongParts();
    const surfaceOf = (list, name) => list.find((part) => part.name === name).material.surface;
    expect(variant.map(({ name }) => name)).toEqual(parts.map(({ name }) => name));
    expect(surfaceOf(variant, 'scope')).toBe('crimson');
    expect(surfaceOf(variant, 'mark')).toBe('yellow');
    for (const name of ['frame', 'shroud', 'barrels']) expect(surfaceOf(variant, name), name).toBe(surfaceOf(parts, name));
    const count = (list) => list.find(({ name }) => name === 'decals').geometry.getAttribute('position').count;
    expect(count(variant)).toBeGreaterThan(count(parts));
  });
});
