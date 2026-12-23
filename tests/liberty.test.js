import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildKongouParts, buildLibertyParts, buildPlanBParts, buildPrideParts, buildSeraphParts } from '../scripts/make-liberty.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe.each([
  ['리버티', buildLibertyParts], ['콩고', buildKongouParts], ['플랜 B', buildPlanBParts],
  ['프라이드', buildPrideParts], ['세라프', buildSeraphParts],
])('%s', (_, build) => {
  const parts = build();

  it('총열이 앞으로, 손잡이가 아래로 향하고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.8);
    expect(size.y).toBeGreaterThan(size.z * 2.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    const grip = parts.find((part) => part.name === 'grip');
    expect(boxOf(grip.geometry).max.x).toBeLessThan(0);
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
