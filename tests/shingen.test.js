import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildShingenMk5Parts } from '../scripts/make-shingen-mk5.mjs';
import { buildShingenParts, X, Y } from '../scripts/make-shingen.mjs';
import { buildShingenMk5Textures } from '../scripts/shingen-mk5-textures.mjs';
import { buildShingenTextures } from '../scripts/shingen-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe.each([
  ['신겐', buildShingenParts, buildShingenTextures],
  ['신겐 마크 V', buildShingenMk5Parts, buildShingenMk5Textures],
])('%s', (_, build, buildTextures) => {
  const parts = build();
  const part = (name) => parts.find((item) => item.name === name);

  /** 그림의 화소 위치를 옆에서 곧게 꿰뚫었을 때 닿는 부품들 */
  const pierce = (px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
    return parts.filter(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).length > 0).map(({ name }) => name);
  };

  it('개머리판이 뒤, 총구가 앞에 있고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 2);
    expect(boxOf(part('stock').geometry).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(part('muzzle').geometry).max.x).toBeCloseTo(whole.max.x, 3);
    expect(boxOf(part('scope').geometry).min.y).toBeGreaterThan(boxOf(part('frame').geometry).max.y);
  });

  it('방아쇠울, 손이 들어가는 구멍, 조준경 밑은 옆으로 뚫려 있다', () => {
    expect(pierce(203, 98.2)).toEqual([]);
    expect(pierce(203, 106)).toEqual([]);
    expect(pierce(190, 140)).toEqual([]);
    expect(pierce(270, 47)).toEqual([]);
    expect(pierce(190, 106)).toContain('trigger');
  });

  it('부품마다 칠할 질감이 있다', async () => {
    const surfaces = new Set(parts.map((item) => item.material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    expect(Object.keys(await buildTextures())).toEqual(expect.arrayContaining([...surfaces]));
  }, 60000);

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});
