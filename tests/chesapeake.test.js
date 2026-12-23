import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildBlackwallParts, buildChesapeakeParts, buildPizdetsParts } from '../scripts/make-blackwall.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const wholeOf = (parts) => parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
const TEXTURED = ['camo', 'gunmetal', 'polymer', 'cable', 'silver', 'dark', 'decal', 'void'];

describe('블랙월 건의 변형', () => {
  const base = wholeOf(buildBlackwallParts()).getSize(new THREE.Vector3());

  it.each([
    ['체서피크', buildChesapeakeParts, ['blued', 'violet', 'cord']],
    ['피즈데츠', buildPizdetsParts, ['strap']],
  ])('%s: 크기가 블랙월 건과 같고 값이 정상이며 칠할 질감이 정해져 있다', (_, build, own) => {
    const parts = build();
    const whole = wholeOf(parts);
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(base.x, 1);
    expect(size.y).toBeCloseTo(base.y, 1);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(new Set(parts.map(({ material }) => material.surface))).toEqual(new Set([...TEXTURED, ...own]));
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) {
        expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      }
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  }, 20000);
});
