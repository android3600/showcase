import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildNekomataParts, X, Y } from '../scripts/make-nekomata.mjs';
import { DECALS } from '../scripts/nekomata-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildNekomataParts();
const pick = (name) => parts.find((part) => part.name === name).geometry;

/** 옆에서 곧게 들여다봤을 때 닿는 부품 이름 */
function lookThrough(px, py) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
  return parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
}

describe('쓰나미 네코마타', () => {
  it('어깨판이 뒤로, 총구가 앞으로 길게 뻗고 좌우가 대칭이다', () => {
    const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 4);
    expect(size.y).toBeGreaterThan(size.z * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(pick('pad')).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(pick('muzzle')).max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('개머리와 앞쪽 레일 사이가 옆으로 뚫려 있고, 방아쇠가 보인다', () => {
    expect(lookThrough(50, 107)).toEqual([]);
    expect(lookThrough(325, 101.5)).toEqual([]);
    expect(lookThrough(131.2, 107)).toContain('trigger');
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
