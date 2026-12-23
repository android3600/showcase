import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { DECALS } from '../scripts/hercules-textures.mjs';
import { buildHerculesParts, X, Y } from '../scripts/make-hercules.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildHerculesParts();
const pick = (name) => parts.find((part) => part.name === name).geometry;

/** 옆에서 곧게 들여다봤을 때 닿는 부품 이름 */
function lookThrough(px, py) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
  return parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
}

describe('헤라클레스 3AX', () => {
  it('어깨판이 뒤로, 굵은 총열이 앞으로 뻗고 좌우가 대칭이다', () => {
    const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 2);
    expect(size.y).toBeGreaterThan(size.z * 4);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(pick('pad')).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(pick('sleeve')).max.x).toBeCloseTo(whole.max.x, 3);
    expect(boxOf(pick('magazine')).min.y).toBeCloseTo(whole.min.y, 3);
  });

  it('방아쇠 틀과 앞손잡이의 구멍이 옆으로 뚫려 있고, 방아쇠가 보인다', () => {
    expect(lookThrough(172, 130)).toEqual([]);
    expect(lookThrough(323, 125)).toEqual([]);
    expect(lookThrough(161.4, 125)).toContain('trigger');
  });

  it('총열 칠과 각인이 그림 안의 자리를 쓴다', () => {
    const uv = pick('sleeve').getAttribute('uv').array;
    expect(uv.every((value) => value >= 0 && value <= 1)).toBe(true);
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
