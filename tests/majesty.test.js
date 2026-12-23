import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildMajestyParts } from '../scripts/make-majesty.mjs';
import { buildUnityParts } from '../scripts/make-unity.mjs';

const lengthOf = (parts) => {
  const box = new THREE.Box3();
  for (const { geometry } of parts) box.union(new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position')));
  return box.getSize(new THREE.Vector3()).x;
};
const parts = buildMajestyParts();

describe('buildMajestyParts', () => {
  it('소음기가 달려 유니티보다 훨씬 길다', () => {
    expect(lengthOf(parts)).toBeGreaterThan(lengthOf(buildUnityParts()) * 1.3);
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
