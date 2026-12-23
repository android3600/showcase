import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildTireIronParts, neckAt, X, Y } from '../scripts/make-tire-iron.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildTireIronParts();
const pick = (name) => boxOf(parts.find((part) => part.name === name).geometry);
const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());

/** 광선이 처음 닿는 부품과 거리 */
function firstHit(origin, direction) {
  const ray = new THREE.Raycaster(origin, direction);
  const hits = parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial())).map(({ distance }) => ({ name, distance })));
  return hits.sort((a, b) => a.distance - b.distance)[0];
}
const seen = (px, py) => firstHit(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1))?.name;

describe('타이어 아이언', () => {
  it('그림에서 잰 테두리와 맞는다', () => {
    expect(whole.min.x).toBeCloseTo(X(41), 1);
    expect(whole.max.x).toBeCloseTo(X(361.5), 1);
    expect(whole.max.y).toBeCloseTo(Y(71), 1);
    expect(whole.min.y).toBeCloseTo(Y(128.8), 1);
  });

  it('왼쪽 끝은 얇고 넓은 판이고, 오른쪽 목은 아래로 꺾인다', () => {
    expect(pick('tail').max.z).toBeGreaterThan(pick('neck').max.z);
    expect(seen(50, 77)).toBeUndefined();
    expect(seen(340, 80)).toBeUndefined();
    expect(pick('socket').min.y).toBeCloseTo(whole.min.y, 3);
  });

  it('소켓 입구에 너트를 끼우는 깊은 구멍이 있다', () => {
    const [px, py] = neckAt(74.5); // 입구에서 20화소 떨어진 자리
    const inward = new THREE.Vector3(-0.6, 0.8, 0);
    const { name, distance } = firstHit(new THREE.Vector3(X(px), Y(py), 0), inward);
    expect(name).toBe('socket');
    expect(distance).toBeCloseTo(0.295, 2); // 구멍 깊이 9.5화소
    expect(firstHit(new THREE.Vector3(X(px), Y(py), 0.082), inward).distance).toBeCloseTo(0.2, 2);
  });

  it('면이 바깥을 향하고 손잡이가 자루를 감싼다', () => {
    expect([[60, 79.5], [110, 80], [165, 80], [250, 80], [335.2, 98.5], [350, 118]].map(([px, py]) => seen(px, py)))
      .toEqual(['tail', 'tail', 'grip', 'neck', 'neck', 'socket']);
    expect(pick('grip').max.z).toBeGreaterThan(pick('neck').max.z);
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
