import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { COAT } from '../scripts/cut-o-matic-textures.mjs';
import { buildCutOMaticParts, TEETH, X, Y } from '../scripts/make-cut-o-matic.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildCutOMaticParts();
const pick = (name) => parts.find((part) => part.name === name);
const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());

/** 옆에서 본 화소 자리에서 처음 닿는 부품 이름. side 가 -1 이면 반대쪽에서 본다 */
function seen(px, py, side = 1) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2 * side), new THREE.Vector3(0, 0, -side));
  const hits = parts.filter(({ name }) => name !== 'decals').flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial())).map(({ distance }) => ({ name, distance })));
  return hits.sort((a, b) => a.distance - b.distance)[0]?.name;
}

describe('컷-오-매틱', () => {
  it('그림에서 잰 테두리와 맞는다', () => {
    expect(whole.min.x).toBeCloseTo(X(32), 1);
    expect(whole.max.x).toBeCloseTo(X(352), 1);
    expect(whole.max.y).toBeCloseTo(Y(64), 1);
    expect(whole.min.y).toBeCloseTo(Y(127.4), 1);
  });

  it('손잡이 안쪽이 뚫려 있다', () => {
    for (const [px, py] of [[70, 98], [85, 98], [100, 97.6]]) expect(seen(px, py)).toBeUndefined();
  });

  it('톱니가 고르게 늘어서고 사이가 벌어져 있다', () => {
    for (const px of TEETH) expect(seen(px + 1.6, px === TEETH[0] ? 111 : 108)).toBe('teeth'); // 첫 톱니는 몸체 아래로 끝만 나온다
    for (const px of TEETH.slice(1, -1)) expect(seen(px + 5.1, 108)).toBeUndefined();
  });

  it('면이 바깥을 향하고 양쪽 옆모습이 같다', () => {
    const spots = [[35, 84], [50, 100], [85, 82], [85, 113.4], [105, 92.8], [130, 100], [153.7, 100], [172, 84], [210, 80], [342, 90], [250, 101]];
    const names = ['knob', 'handle', 'handle', 'foil', 'fittings', 'body', 'dark', 'collar', 'housing', 'housing', 'blade'];
    for (const side of [1, -1]) expect(spots.map(([px, py]) => seen(px, py, side))).toEqual(names);
  });

  it('칠 그림이 옆면에서는 원본 그림의 자리와 맞고, 접어 편 윗면도 그림을 벗어나지 않는다', () => {
    for (const { geometry } of parts.filter(({ material }) => material.surface === 'coat')) {
      const uv = geometry.getAttribute('uv');
      for (let i = 0; i < uv.count; i += 1) {
        expect(Math.min(uv.getX(i), uv.getY(i))).toBeGreaterThanOrEqual(0);
        expect(Math.max(uv.getX(i), uv.getY(i))).toBeLessThanOrEqual(1);
      }
    }
    const { geometry } = pick('housing');
    const [p, uv] = [geometry.getAttribute('position'), geometry.getAttribute('uv')];
    const outer = boxOf(geometry).max.z;
    const side = Array.from({ length: p.count }, (_, i) => i).filter((i) => p.getZ(i) > outer - 1e-5);
    expect(side.length).toBeGreaterThan(0);
    for (const i of side) expect(COAT.left + uv.getX(i) * COAT.width).toBeCloseTo(p.getX(i) * 100 + 192, 1);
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
