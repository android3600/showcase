import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { DECALS } from '../scripts/carnage-textures.mjs';
import { buildCarnageParts, X, Y } from '../scripts/make-carnage.mjs';
import { buildGutsParts } from '../scripts/make-guts.mjs';
import { buildMoxParts } from '../scripts/make-mox.mjs';
import { DECALS as MOX_DECALS } from '../scripts/mox-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildCarnageParts();
const find = (list, name) => list.find((part) => part.name === name);
const pick = (name) => boxOf(find(parts, name).geometry);

/** 옆에서 곧게 들여다봤을 때 닿는 부품 이름 */
function lookThrough(px, py) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
  return parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
}

describe('버짓 암즈 카니지', () => {
  it('어깨받이가 뒤로, 총구가 앞으로 길게 뻗고 좌우가 대칭이다', () => {
    const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 3.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(pick('butt').min.x).toBeCloseTo(whole.min.x, 3);
    expect(pick('muzzle').max.x).toBeCloseTo(whole.max.x, 3);
  });

  it.each([
    ['개머리판 고리', 100, 106], ['방아쇠 앞', 166, 103], ['윗판 구멍', 221.2, 65], ['어깨받이 안쪽', 41, 110],
  ])('%s: 옆으로 뚫려 있다', (_, px, py) => {
    expect(lookThrough(px, py)).toEqual([]);
  });

  it('총열 덮개의 면이 바깥을 향한다', () => {
    const hood = new THREE.Mesh(find(parts, 'hood').geometry);
    for (const [from, to] of [[[300, 75, 2], [0, 0, -1]], [[300, 75, -2], [0, 0, 1]], [[300, 0, 0], [0, -1, 0]], [[400, 83, 0.07], [-1, 0, 0]], [[200, 72, 0], [1, 0, 0]]]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(X(from[0]), Y(from[1]), from[2]), new THREE.Vector3(...to));
      const [hit] = ray.intersectObject(hood);
      expect(hit, `${from}`).toBeDefined();
      expect(hit.distance, `${from}`).toBeLessThan(2);
    }
  });

  it('각인이 그림 안의 자리를 쓴다', () => {
    for (const sheet of [DECALS, MOX_DECALS]) {
      for (const [name, [left, top, width, height]] of Object.entries(sheet).filter(([key]) => key !== 'size')) {
        expect(left + width, name).toBeLessThanOrEqual(sheet.size);
        expect(top + height, name).toBeLessThanOrEqual(sheet.size);
      }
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

describe('카니지 변형', () => {
  it('목스의 그림은 왼쪽 면에만 있다', () => {
    const { min, max } = boxOf(find(buildMoxParts(), 'decals').geometry);
    expect(max.z).toBeLessThan(0);
    expect(min.z).toBeLessThan(max.z);
  });

  it('거츠는 같은 몸체에 칠만 다르다', () => {
    const variant = buildGutsParts();
    const names = (list) => list.map(({ name }) => name).filter((name) => name !== 'decals');
    expect(names(variant)).toEqual(names(parts));
    for (const name of ['stock', 'hood', 'pump']) expect(find(variant, name).material.surface, name).toBe('coat');
    expect(boxOf(find(variant, 'hood').geometry)).toEqual(pick('hood'));
  });
});
