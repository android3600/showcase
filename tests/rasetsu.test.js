import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { BODY, buildRasetsuParts, COILS, COWL, lean, slab, X, Y } from '../scripts/make-rasetsu.mjs';
import { DECALS } from '../scripts/rasetsu-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildRasetsuParts();
const pick = (name) => parts.find((part) => part.name === name).geometry;

/** 옆에서 곧게 들여다봤을 때 닿는 부품 이름 */
function lookThrough(px, py) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
  return parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
}

describe('쓰나미 라세츠', () => {
  it('어깨판이 뒤로, 앞덩이가 앞으로 길게 뻗고 좌우가 대칭이다', () => {
    const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 3);
    expect(size.y).toBeGreaterThan(size.z * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(pick('pad')).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(pick('front-bars')).max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('개머리와 손잡이 사이, 방아쇠울, 총열 밑이 옆으로 뚫려 있다', () => {
    expect(lookThrough(96, 114)).toEqual([]);
    expect(lookThrough(126.5, 112)).toEqual([]);
    expect(lookThrough(188, 92.7)).toEqual([]);
    expect(lookThrough(122.4, 111)).toContain('trigger');
  });

  it('하얀 전자석 다섯 덩이가 고르게 늘어서 총열을 감싼다', () => {
    expect(COILS).toHaveLength(5);
    for (const px of COILS) {
      const names = lookThrough(px + 12, 89);
      expect(names).toContain('coils');
      expect(names).toContain('barrel');
    }
  });

  it('윗덮개는 위로 갈수록 좁아지고 아랫변은 그대로다', () => {
    const p = lean(slab([[0, 82.4], [10, 82.4], [10, 92.4], [0, 92.4]], COWL, 0.001)).getAttribute('position');
    const reach = (near) => Math.max(...Array.from({ length: p.count }, (_, i) => (near(p.getY(i)) ? p.getZ(i) : 0)));
    expect(reach((y) => y < Y(92.2))).toBeCloseTo(COWL, 2);
    expect(reach((y) => y > Y(82.6))).toBeLessThan(COWL - 0.02);
    expect(boxOf(pick('body')).max.z).toBeCloseTo(BODY, 3);
  });

  it('각인이 그림 안의 자리를 쓴다', () => {
    for (const [name, [left, top, width, height]] of Object.entries(DECALS).filter(([key]) => key !== 'size')) {
      expect(left + width, name).toBeLessThanOrEqual(DECALS.size);
      expect(top + height, name).toBeLessThanOrEqual(DECALS.size);
    }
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
