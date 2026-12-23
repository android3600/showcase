import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildRazorParts, HOLES, SHEET, X, Y } from '../scripts/make-razor.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildRazorParts();
const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());

/** 옆에서 본 화소 자리에서 처음 닿는 곳. side 가 -1 이면 반대쪽에서 본다 */
function hit(px, py, side = 1) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2 * side), new THREE.Vector3(0, 0, -side));
  const hits = parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial())).map(({ distance }) => ({ name, depth: 2 - distance })));
  return hits.sort((a, b) => b.depth - a.depth)[0];
}

describe('레이저와 볼코다프의 몸체', () => {
  it('그림에서 잰 테두리와 맞는다', () => {
    expect(whole.min.x).toBeCloseTo(X(32.5), 1);
    expect(whole.max.x).toBeCloseTo(X(352), 2);
    expect(whole.max.y).toBeCloseTo(Y(81), 2);
    expect(whole.min.y).toBeCloseTo(Y(111), 2);
  });

  it('판에 뚫린 구멍과 손가락 홈으로 뒤가 보인다', () => {
    for (const [px, py] of [...HOLES, [97, 105], [350, 109]]) expect(hit(px, py)).toBeUndefined();
  });

  it('면이 바깥을 향하고 양쪽 옆모습이 같다', () => {
    const spots = [[50, 95], [90, 97], [130, 90], [143.6, 83.5], [200, 100], [345, 90], [342, 108]];
    const names = ['grip', 'plate', 'blade', 'teeth', 'blade', 'tip', 'tip'];
    for (const side of [1, -1]) expect(spots.map(([px, py]) => hit(px, py, side)?.name)).toEqual(names);
  });

  it('날로 갈수록 얇아지고, 옆면의 칸은 파여 있다', () => {
    const depths = [94, 100, 106, 109, 110.8].map((py) => hit(200, py).depth);
    for (let i = 1; i < depths.length; i += 1) expect(depths[i]).toBeLessThan(depths[i - 1]);
    expect(depths.at(-1)).toBeLessThan(0.002);
    expect(hit(200, 90.5).depth).toBeLessThan(hit(161, 90.5).depth);
  });

  it('톱니 사이는 이보다 깊이 파였다', () => {
    expect(hit(146.6, 83.2).depth).toBeLessThan(hit(143.8, 83.2).depth);
  });

  it('질감 자리가 한 장 안에 들고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      const uv = geometry.getAttribute('uv').array;
      expect(uv.every((v) => v > -0.02 && v < 1.02)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(SHEET.right).toBeGreaterThan(352);
    expect(triangles).toBeLessThan(100000);
  });
});
