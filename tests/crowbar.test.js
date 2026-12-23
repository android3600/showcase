import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildCrowbarParts, X, Y } from '../scripts/make-crowbar.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildCrowbarParts();
const pick = (name) => boxOf(parts.find((part) => part.name === name).geometry);
const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());

/** 광선이 처음 닿는 부품 이름 */
function firstHit(origin, direction) {
  const ray = new THREE.Raycaster(origin, direction);
  const hits = parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial())).map(({ distance }) => ({ name, distance })));
  return hits.sort((a, b) => a.distance - b.distance)[0]?.name;
}
const seen = (px, py, z = 0) => firstHit(new THREE.Vector3(X(px), Y(py), z + 2), new THREE.Vector3(0, 0, -1));

describe('크로우바', () => {
  it('그림에서 잰 테두리와 맞는다', () => {
    expect(whole.min.x).toBeCloseTo(X(32.5), 1);
    expect(whole.max.x).toBeCloseTo(X(352), 1);
    expect(whole.max.y).toBeCloseTo(Y(69), 1);
    expect(whole.min.y).toBeCloseTo(Y(123), 1);
  });

  it('갈고리는 오른쪽에서 아래로, 납작한 끝은 왼쪽에서 위로 휜다', () => {
    expect(pick('hook').min.y).toBeCloseTo(whole.min.y, 3);
    expect(pick('tail').max.y).toBeGreaterThan(Y(74));
    expect(seen(320, 110)).toBeUndefined();
  });

  it('갈고리 끝이 두 갈래로 갈라져 있다', () => {
    const across = (z) => firstHit(new THREE.Vector3(X(400), Y(119), z), new THREE.Vector3(-1, 0, 0));
    expect(across(0)).toBeUndefined();
    expect([across(0.055), across(-0.055)]).toEqual(['hook', 'hook']);
  });

  it('면이 바깥을 향하고 손잡이가 자루를 감싼다', () => {
    expect([[45, 77], [100, 84.5], [160, 84.5], [250, 84.5], [337.5, 74], [347, 90]].map(([px, py]) => seen(px, py)))
      .toEqual(['tail', 'tail', 'grip', 'hook', 'hook', 'hook']);
    expect(pick('grip').max.z).toBeGreaterThan(pick('hook').max.z);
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
