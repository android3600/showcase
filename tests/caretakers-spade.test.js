import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildCaretakersSpadeParts, X, Y } from '../scripts/make-caretakers-spade.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildCaretakersSpadeParts();
const pick = (name) => boxOf(parts.find((part) => part.name === name).geometry);
const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());

/** 옆에서 본 화소 자리에서 처음 닿는 부품 이름. side 가 -1 이면 반대쪽에서 본다 */
function seen(px, py, side = 1) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2 * side), new THREE.Vector3(0, 0, -side));
  const hits = parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial())).map(({ distance }) => ({ name, distance })));
  return hits.sort((a, b) => a.distance - b.distance)[0]?.name;
}

describe('관리인의 삽', () => {
  it('그림에서 잰 테두리와 맞는다', () => {
    expect(whole.min.x).toBeCloseTo(X(32.5), 1);
    expect(whole.max.x).toBeCloseTo(X(352), 1);
    expect(whole.max.y).toBeCloseTo(Y(69), 1);
    expect(whole.min.y).toBeCloseTo(Y(122.5), 1);
  });

  it('D 자 손잡이는 뚫려 있고, 삽날의 아래 앞쪽은 부서져 없다', () => {
    for (const [px, py] of [[55, 93], [50, 82], [320, 112], [340, 110]]) expect(seen(px, py)).toBeUndefined();
  });

  it('면이 바깥을 향하고 양쪽에서 같은 부품이 보인다', () => {
    const spots = [[34.6, 93], [57, 78], [80, 91], [180, 94.5], [268, 95], [300, 80], [340, 95], [293, 112]];
    const names = ['frame', 'frame', 'sockets', 'shaft', 'sockets', 'blade', 'blade', 'blade'];
    for (const side of [1, -1]) expect(spots.map(([px, py]) => seen(px, py, side))).toEqual(names);
    expect(seen(39.5, 93)).toBe('handle');
  });

  it('자루를 끼운 목이 삽날 앞으로 솟고, 삽날은 휘어 있다', () => {
    expect(seen(295, 95)).toBe('sockets');
    const { min, max } = pick('blade');
    expect(max.z - min.z).toBeGreaterThan(0.08);
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      expect(geometry.index).toBeNull();
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});
