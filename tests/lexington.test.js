import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildLexingtonParts } from '../scripts/make-lexington.mjs';

const parts = buildLexingtonParts();
const boxOf = ({ geometry }) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('buildLexingtonParts', () => {
  it('몸체, 슬라이드, 손잡이, 앞코, 금속 부품, 각인이 있고 값이 정상이다', () => {
    expect(parts.map((p) => p.name)).toEqual([
      'frame', 'shell', 'slide', 'tail', 'grip', 'grip-back', 'steel', 'dark', 'notches', 'foresight',
      'chamber', 'trigger', 'magazine', 'chin', 'nose', 'band', 'bracket', 'barrel', 'arrow', 'void', 'decals',
    ]);
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) {
        expect([...geometry.getAttribute(key).array].every(Number.isFinite)).toBe(true);
      }
    }
  });

  it('웹에서 쓰기에 면 수가 지나치게 많지 않다', () => {
    const triangles = parts.reduce((sum, p) => sum + p.geometry.getAttribute('position').count / 3, 0);
    expect(triangles).toBeLessThan(100000);
  });

  it('좌우 대칭이고 옆모습이 길다', () => {
    const box = boxOf(parts[0]);
    expect(box.min.z).toBeCloseTo(-box.max.z, 1);
    const size = box.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y);
    expect(size.y).toBeGreaterThan(size.z * 2);
  });

  it('틈새 그림자가 밝은 곳과 어두운 곳을 구분한다', () => {
    const shade = parts[0].geometry.getAttribute('color').array;
    const [low, high] = shade.reduce(([a, b], v) => [Math.min(a, v), Math.max(b, v)], [1, 0]);
    expect(low).toBeLessThan(0.5);
    expect(high).toBeGreaterThan(0.95);
  });

  it('슬라이드 옆면이 뒤집히지 않아 옆과 위에서 겉면이 보인다', () => {
    const slide = new THREE.Mesh(parts.find((p) => p.name === 'slide').geometry);
    const first = (from, direction) =>
      new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...direction)).intersectObject(slide)[0].point;
    // 화소 (900, 230) 자리의 앞쪽 슬라이드
    expect(first([212 / 405, 230 / 405, 2], [0, 0, -1]).z).toBeCloseTo(0.2, 2);
    expect(first([212 / 405, 2, 0], [0, -1, 0]).y).toBeCloseTo(340 / 405, 2);
  });
});
