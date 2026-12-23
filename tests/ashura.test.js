import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { DECALS } from '../scripts/ashura-textures.mjs';
import { buildAshuraParts, X, Y } from '../scripts/make-ashura.mjs';
import { buildYashaParts } from '../scripts/make-yasha.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildAshuraParts();
const pick = (name) => boxOf(parts.find((part) => part.name === name).geometry);

/** 옆에서 곧게 들여다봤을 때 닿는 부품 이름 */
function lookThrough(px, py) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
  return parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
}

describe('쓰나미 아슈라', () => {
  it('어깨판이 뒤로, 총구가 앞으로 길게 뻗고 좌우가 대칭이다', () => {
    const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 3.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(pick('pad').min.x).toBeCloseTo(whole.min.x, 3);
    expect(pick('muzzle').max.x).toBeCloseTo(whole.max.x, 3);
  });

  it.each([
    ['개머리와 어깨판 사이', 51, 106], ['개머리 고리', 81.7, 115], ['방아쇠 앞', 143.5, 109.5], ['앞덮개와 다리 사이', 288, 98.2],
  ])('%s: 옆으로 뚫려 있다', (_, px, py) => {
    expect(lookThrough(px, py)).toEqual([]);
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

describe('야샤', () => {
  it('아슈라와 같은 몸체에 붉은 칠만 다르다', () => {
    const variant = buildYashaParts();
    expect(variant.map(({ name }) => name)).toEqual(parts.map(({ name }) => name));
    const surfaceOf = (name) => variant.find((part) => part.name === name).material.surface;
    for (const name of ['body', 'barrel', 'sensor', 'label']) expect(surfaceOf(name), name).toBe('red');
    for (const name of ['lower', 'fore', 'stock']) expect(surfaceOf(name), name).toBe(parts.find((part) => part.name === name).material.surface);
  });
});
