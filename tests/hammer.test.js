import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildHammerParts, HEAD, X, Y } from '../scripts/make-hammer.mjs';
import { SASQUATCH } from '../scripts/make-sasquatchs-hammer.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildHammerParts();
const pick = (name) => boxOf(parts.find((part) => part.name === name).geometry);
const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());

/** 광선이 처음 닿는 부품과 거리 */
function firstHit(origin, direction) {
  const ray = new THREE.Raycaster(origin, direction);
  const hits = parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial())).map(({ distance }) => ({ name, distance })));
  return hits.sort((a, b) => a.distance - b.distance)[0];
}
/** 옆에서 본 화소 자리에서 처음 닿는 부품 이름. side 가 -1 이면 반대쪽에서 본다 */
const seen = (px, py, side = 1) => firstHit(new THREE.Vector3(X(px), Y(py), 2 * side), new THREE.Vector3(0, 0, -side))?.name;

describe('해머', () => {
  it('그림에서 잰 테두리와 맞는다', () => {
    expect(whole.min.x).toBeCloseTo(X(32), 1);
    expect(whole.max.x).toBeCloseTo(X(352), 1);
    expect(whole.max.y).toBeCloseTo(Y(50), 1);
    expect(whole.min.y).toBeCloseTo(Y(142), 1);
  });

  it('면이 바깥을 향하고 양쪽 옆모습이 같다', () => {
    const spots = [[36, 89.3], [60, 90], [150, 94], [240, 90], [276, 94], [310, 80], [328, 55], [333, 78], [328, 85], [328, 105], [345, 100], [315, 124], [342, 136]];
    const names = ['shaft', 'grips', 'shaft', 'grips', 'neck', 'housing', 'cap', 'piston', 'brass', 'piston', 'housing', 'head', 'head'];
    for (const side of [1, -1]) expect(spots.map(([px, py]) => seen(px, py, side))).toEqual(names);
  });

  it('자루 끝의 고리는 뚫려 있다', () => {
    expect(seen(35.6, 94)).toBeUndefined();
  });

  it('때리는 면은 막혀 있고, 머리 위에는 뚜껑이 있다', () => {
    const under = firstHit(new THREE.Vector3(X(315), Y(HEAD.bottom) - 1, 0), new THREE.Vector3(0, 1, 0));
    expect(under.name).toBe('head');
    expect(under.distance).toBeCloseTo(1, 3);
    expect(firstHit(new THREE.Vector3(X(326), 2, 0.01), new THREE.Vector3(0, -1, 0)).name).toBe('cap');
  });

  it('머리가 몸통보다 앞뒤로 넓거나 비슷하고 자루는 가늘다', () => {
    expect(pick('head').max.z).toBeGreaterThan(pick('housing').max.z - 0.01);
    expect(pick('shaft').max.z).toBeLessThan(pick('head').max.z / 3);
  });

  it('사스콰치의 해머는 같은 몸체에서 등과 글자만 뺀 것이다', () => {
    const names = buildHammerParts(SASQUATCH).map(({ name }) => name);
    expect(names).toEqual(parts.map(({ name }) => name).filter((name) => !['lamp', 'label'].includes(name)));
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      expect(geometry.index).toBeNull(); // 색인이 있으면 GLB 로 저장할 때 면이 깨진다
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});
