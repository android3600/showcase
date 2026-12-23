import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildSteelPipeParts, X, Y } from '../scripts/make-steel-pipe.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildSteelPipeParts();
const pick = (name) => boxOf(parts.find((part) => part.name === name).geometry);
const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());

/** 광선이 처음 닿는 부품 이름 */
function firstHit(origin, direction) {
  const ray = new THREE.Raycaster(origin, direction);
  const hits = parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial())).map(({ distance }) => ({ name, distance })));
  return hits.sort((a, b) => a.distance - b.distance)[0]?.name;
}

describe('강철 파이프', () => {
  it('길쭉하고, 덮개가 왼쪽 끝, 엘보가 오른쪽 끝에 있다', () => {
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 5);
    expect(pick('cap').min.x).toBeCloseTo(whole.min.x, 3);
    expect(pick('elbow').max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('가지는 위로, 엘보는 아래로 뻗는다', () => {
    expect(pick('plug-head').max.y).toBeCloseTo(whole.max.y, 3);
    expect(pick('elbow').min.y).toBeCloseTo(whole.min.y, 3);
    expect(whole.min.y).toBeCloseTo(Y(123.1), 2);
  });

  it('엘보는 아래로 열려 있고 속이 어둡게 막혀 있다', () => {
    const mouth = (pick('elbow').max.x + X(325.7)) / 2;
    expect(firstHit(new THREE.Vector3(mouth, -2, 0), new THREE.Vector3(0, 1, 0))).toBe('void');
  });

  it('면이 바깥을 향한다', () => {
    const seen = (px, py) => firstHit(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
    expect([[50, 100.7], [130, 100.7], [207, 100.7], [280, 100.7], [223.9, 81], [320, 100.7], [336, 104]].map(([px, py]) => seen(px, py)))
      .toEqual(['cap', 'handle', 'tee', 'shaft', 'branch', 'elbow', 'elbow']);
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
