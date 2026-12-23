import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildGuillotineTextures } from '../scripts/guillotine-textures.mjs';
import { buildGuillotineXmod2Textures } from '../scripts/guillotine-xmod2-textures.mjs';
import { buildGuillotineParts, SCALE } from '../scripts/make-guillotine.mjs';
import { buildGuillotineXmod2Parts } from '../scripts/make-guillotine-xmod2.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe.each([
  ['버짓 암즈 기요틴', buildGuillotineParts(), buildGuillotineTextures],
  ['버짓 암즈 기요틴 X-MOD2', buildGuillotineXmod2Parts(), buildGuillotineXmod2Textures],
])('%s', (_, parts, buildTextures) => {
  const part = (name) => parts.find((item) => item.name === name);

  /** 그림의 화소 위치를 옆에서 곧게 꿰뚫었을 때 닿는 부품들 */
  const pierce = (px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3((px - 192) / SCALE, (96 - py) / SCALE, 2), new THREE.Vector3(0, 0, -1));
    return parts.filter(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).length > 0).map(({ name }) => name);
  };

  it('개머리판이 뒤, 총구가 앞에 있고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y);
    expect(size.y).toBeGreaterThan(size.z * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('wire').geometry).min.x).toBeLessThan(boxOf(part('rear').geometry).min.x);
    expect(boxOf(part('magazine').geometry).max.x).toBeLessThan(boxOf(part('foregrip').geometry).max.x);
    expect(boxOf(part('bright').geometry).max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('손잡이 고리, 방아쇠울, 방아쇠, 위쪽 손잡이 아래는 옆으로 뚫려 있다', () => {
    expect(pierce(205, 100)).toEqual([]);
    expect(pierce(222, 77)).toEqual([]);
    expect(pierce(211.2, 74.8)).toEqual([]);
    expect(pierce(280, 36)).toEqual([]);
    expect(pierce(214, 83.4)).toEqual(['loop']);
  });

  it('뒤쪽 통의 면이 바깥을 향한다', () => {
    const mesh = new THREE.Mesh(part('rear').geometry);
    for (const direction of [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) {
      const from = new THREE.Vector3(-0.72, 0.42, 0.003).addScaledVector(new THREE.Vector3(...direction), -3);
      const [hit] = new THREE.Raycaster(from, new THREE.Vector3(...direction)).intersectObject(mesh);
      expect(hit?.distance).toBeLessThan(3);
    }
  });

  it('부품마다 칠할 질감이 있다', async () => {
    const surfaces = new Set(parts.map((item) => item.material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    expect(Object.keys(await buildTextures())).toEqual(expect.arrayContaining([...surfaces]));
  }, 60000);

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
