import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildPalicaParts, X, Y } from '../scripts/make-palica.mjs';
import { DECALS } from '../scripts/palica-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildPalicaParts();
const pick = (name) => boxOf(parts.find((part) => part.name === name).geometry);
/** 옆에서 들여다봤을 때 처음 닿는 자리 */
const firstHit = (px, py) => {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
  return parts.flatMap(({ geometry }) => ray.intersectObject(new THREE.Mesh(geometry)))[0];
};

describe('로스토빅 DB-4 팔리카', () => {
  it('어깨판이 맨 뒤에, 총열 덮개가 맨 앞에 있고 좌우가 대칭이다', () => {
    const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(pick('stock-cap').min.x).toBeCloseTo(whole.min.x, 3);
    expect(pick('shroud').max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('이글라의 개머리판을 그림 크기에 맞춰 키웠다', () => {
    const box = pick('stock');
    expect(box.min.y).toBeCloseTo(Y(156), 1);
    expect(box.max.y).toBeCloseTo(Y(54.5), 1);
    expect(pick('grip-panel').min.y).toBeCloseTo(Y(118.4), 1);
  });

  it('방아쇠울과 앞 손잡이, 조준 장치 밑이 옆으로 뚫려 있다', () => {
    for (const [px, py] of [[245, 88], [291.5, 85], [334, 45.4]]) expect(firstHit(px, py), `${px}, ${py}`).toBeUndefined();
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
