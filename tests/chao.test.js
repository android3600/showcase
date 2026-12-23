import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { BARREL_Y, buildChaoParts, X, Y } from '../scripts/make-chao.mjs';
import { buildOgouParts } from '../scripts/make-ogou.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const chao = buildChaoParts();
const ogou = buildOgouParts();

/** 옆에서 그림의 화소 자리를 곧게 꿰뚫어 봤을 때 닿는 면을 가까운 순서로 */
const hitsAt = (parts, px, py, side = THREE.DoubleSide) => {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
  return parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side }))).map(({ distance }) => ({ name, distance })))
    .sort((a, b) => a.distance - b.distance);
};

describe.each([['차오', chao], ['오고우', ogou]])('%s', (_, parts) => {
  const part = (name) => parts.find((item) => item.name === name);

  it('총열이 앞으로, 손잡이가 아래로 향한다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.2);
    expect(size.y).toBeGreaterThan(size.z * 2.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 2);
    expect(boxOf(part('grip').geometry).max.x).toBeLessThan(whole.getCenter(new THREE.Vector3()).x);
  });

  it('방아쇠울은 손가락이 들어가게 옆으로 뚫려 있다', () => {
    expect(hitsAt(parts, 830, 365)).toHaveLength(0);
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) {
        expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      }
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(120000);
  });
});

describe('차오의 앞쪽 총열', () => {
  it('면이 바깥을 향해 옆에서 비어 보이지 않는다', () => {
    const py = 384 - BARREL_Y * 250;
    expect(hitsAt(chao, 960, py + 20, THREE.FrontSide)[0].name).toBe('sleeve');
  });
});

describe('오고우의 장식', () => {
  it('밧줄은 조준 장치 바깥에, 구슬은 몸체 바깥에 있다', () => {
    expect(hitsAt(ogou, 612, 109, THREE.FrontSide)[0].name).toBe('coils');
    expect(hitsAt(ogou, 469, 287, THREE.FrontSide)[0].name).toBe('beads');
  });
});
