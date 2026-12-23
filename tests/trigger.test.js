import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createShapes, smoothOutline } from '../scripts/model-tools.mjs';

const { trigger } = createShapes((px) => px / 100, (py) => -py / 100);

describe('trigger', () => {
  const geometry = trigger([[10, 0, 12], [6, 20, 8], [12, 40, 4]], 0.05);
  const p = geometry.getAttribute('position');

  it('정한 두께 안에서 좌우 대칭이고 값이 정상이다', () => {
    expect([...p.array].every(Number.isFinite)).toBe(true);
    const box = new THREE.Box3().setFromBufferAttribute(p);
    expect(box.max.z).toBeCloseTo(0.05, 3);
    expect(box.min.z).toBeCloseTo(-box.max.z, 5);
  });

  it('면이 모두 바깥을 향해 어느 쪽에서 봐도 비어 보이지 않는다', () => {
    const mesh = new THREE.Mesh(geometry);
    for (const direction of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
      const from = new THREE.Vector3(...direction).multiplyScalar(-1).add(new THREE.Vector3(0.061, -0.19, 0.001));
      const [hit] = new THREE.Raycaster(from, new THREE.Vector3(...direction)).intersectObject(mesh);
      expect(hit?.distance).toBeLessThan(1); // 뒷면은 걸리지 않으므로 앞쪽 면에 닿아야 한다
    }
  });
});

describe('smoothOutline', () => {
  it('찍은 점 가까이를 지나며 점을 촘촘하게 늘린다', () => {
    const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
    const outline = smoothOutline(square, 80);
    expect(outline).toHaveLength(80);
    for (const [x, y] of square) {
      expect(Math.min(...outline.map(([a, b]) => Math.hypot(a - x, b - y)))).toBeLessThan(0.5);
    }
  });
});
