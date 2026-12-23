import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildElectricBatonParts, ROD, STAGES, X, Y } from '../scripts/make-electric-baton.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildElectricBatonParts();
const pick = (name) => boxOf(parts.find((part) => part.name === name).geometry);
const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());

/** 옆에서 본 화소 자리에서 처음 닿는 부품 이름. side 가 -1 이면 반대쪽에서 본다 */
function seen(px, py, side = 1) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2 * side), new THREE.Vector3(0, 0, -side));
  const hits = parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial())).map(({ distance }) => ({ name, distance })));
  return hits.sort((a, b) => a.distance - b.distance)[0]?.name;
}

describe('일렉트릭 배턴', () => {
  it('그림에서 잰 테두리와 맞는다', () => {
    expect(whole.min.x).toBeCloseTo(X(32), 1);
    expect(whole.max.x).toBeCloseTo(X(352), 1);
    expect(whole.max.y).toBeCloseTo(Y(85), 1);
    expect(whole.min.y).toBeCloseTo(Y(108), 1);
  });

  it('봉은 네 단이 끊김 없이 이어지고 끝으로 갈수록 가늘다', () => {
    const boxes = STAGES.map((_, i) => pick(`rod-${i + 1}`));
    for (let i = 1; i < boxes.length; i += 1) {
      expect(STAGES[i].at[0]).toBe(STAGES[i - 1].at.at(-1));
      expect(boxes[i].max.y).toBeLessThan(boxes[i - 1].max.y);
    }
    expect(boxes.at(-1).max.x).toBeCloseTo(X(ROD.right), 2);
  });

  it('손잡이 끝과 가드에 뚫린 구멍으로 뒤가 보인다', () => {
    for (const [px, py] of [[47.4, 96.5], [124, 96.5]]) expect(seen(px, py)).toBeUndefined();
  });

  it('면이 바깥을 향하고 양쪽 옆모습이 같다', () => {
    const spots = [[40, 88], [36, 96.5], [47.4, 89], [55, 88], [60, 96.5], [75, 100.5], [104, 96.5], [128, 87], [129, 96.5], [156, 96.5], [208, 96.5], [264, 96.5], [318, 96.5]];
    const names = ['pommel', 'pommel', 'loop', 'grip', 'latch', 'panel', 'grip', 'guard', 'ribs', 'rod-1', 'rod-2', 'rod-3', 'rod-4'];
    for (const side of [1, -1]) expect(spots.map(([px, py]) => seen(px, py, side))).toEqual(names);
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
