import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildBlackwallParts } from '../scripts/make-blackwall.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('블랙월 건', () => {
  const parts = buildBlackwallParts();
  const part = (name) => parts.find((item) => item.name === name);
  /** 그림의 화소 위치에서 옆으로 쏜 빛이 닿는 곳들 */
  const through = (list, px, py, side = THREE.DoubleSide) => {
    const ray = new THREE.Raycaster(new THREE.Vector3((px - 756) / 270, (330 - py) / 270, 2), new THREE.Vector3(0, 0, -1));
    return list.flatMap(({ geometry }) => ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side }))));
  };

  it('총열이 앞으로, 손잡이가 아래로 향하고 좌우 폭이 같다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.4);
    expect(size.y).toBeGreaterThan(size.z * 2.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('muzzle').geometry).max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('방아쇠울, 앞손잡이, 전선 안쪽은 옆으로 뚫려 있다', () => {
    for (const [px, py] of [[780, 430], [1154, 400], [360, 430]]) expect(through(parts, px, py)).toHaveLength(0);
  });

  it('총열 덮개의 구멍으로 안쪽 총열이 보인다', () => {
    const depth = (px, py) => through([part('muzzle')], px, py, THREE.FrontSide).sort((a, b) => a.distance - b.distance)[0].point.z;
    expect(depth(1165, 220)).toBeLessThan(0.075); // 구멍 속
    expect(depth(1144, 220)).toBeGreaterThan(0.12); // 구멍 사이
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) {
        expect([...geometry.getAttribute(key).array].every(Number.isFinite)).toBe(true);
      }
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});
