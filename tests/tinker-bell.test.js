import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildTinkerBellParts, RIDGES, ROD, X, Y } from '../scripts/make-tinker-bell.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildTinkerBellParts();
const pick = (name) => boxOf(parts.find((part) => part.name === name).geometry);
const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());

/** 옆에서 본 화소 자리에서 처음 닿는 부품 이름과 깊이. side 가 -1 이면 반대쪽에서 본다 */
function hit(px, py, side = 1) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2 * side), new THREE.Vector3(0, 0, -side));
  const hits = parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial())).map(({ distance }) => ({ name, distance })));
  return hits.sort((a, b) => a.distance - b.distance)[0];
}

describe('팅커벨', () => {
  it('그림에서 잰 테두리와 맞는다', () => {
    expect(whole.min.x).toBeCloseTo(X(32), 2);
    expect(whole.max.x).toBeCloseTo(X(352), 1);
    expect(whole.max.y).toBeCloseTo(Y(82), 2);
    expect(whole.min.y).toBeCloseTo(Y(110), 1);
  });

  it('손잡이에 주름이 지고 목에는 골이 파여 있다', () => {
    const at = (i, t) => hit(RIDGES.left + (i + t) * RIDGES.pitch, 94).distance;
    for (const i of [2, 12, 22]) expect(at(i, 0.98) - at(i, 0.5)).toBeGreaterThan(0.005);
    expect(hit(67, 90.9).distance - hit(67, 93.5).distance).toBeGreaterThan(0.02);
  });

  it('막대가 물림쇠에서 침 머리까지 끊김 없이 이어진다', () => {
    const [chuck, rod, sleeve, spike] = ['chuck', 'rod', 'sleeve', 'spike'].map(pick);
    expect(rod.min.x).toBeLessThan(chuck.max.x + 0.02);
    expect(rod.max.x).toBeGreaterThan(sleeve.min.x);
    for (let px = ROD.left; px < 350; px += 1.3) expect(hit(px, 95.4)).toBeDefined();
    expect(spike.max.x).toBeCloseTo(X(349), 2);
  });

  it('면이 바깥을 향하고 양쪽 옆모습이 같다', () => {
    const spots = [[33, 95], [42, 95], [42, 101.6], [48.5, 95], [55, 95], [100, 95], [142, 87], [145, 95], [150, 95], [166, 95], [180, 95], [193, 95], [195.4, 95.5], [294, 95], [310, 95.5], [319, 95.5], [322, 95.5], [322, 90.5], [328, 95.5], [340, 95.5], [350.5, 95.5]];
    const names = ['end', 'cap', 'holes', 'clamp-ring', 'grip', 'grip', 'washer', 'guard', 'chuck', 'nut', 'rod', 'joint', 'joint-rings', 'sleeve', 'barrel', 'barrel-rings', 'housing', 'claws', 'spike', 'spike', 'point'];
    for (const side of [1, -1]) expect(spots.map(([px, py]) => hit(px, py, side)?.name)).toEqual(names);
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
