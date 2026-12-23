import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildErebusParts, SCALE } from '../scripts/make-erebus.mjs';
import { buildErebusTextures } from '../scripts/erebus-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('에레보스', () => {
  const parts = buildErebusParts();
  const part = (name) => parts.find((item) => item.name === name);

  /** 그림의 화소 위치를 옆에서 곧게 꿰뚫었을 때 닿는 부품들 */
  const pierce = (px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3((px - 200) / SCALE, (100 - py) / SCALE, 2), new THREE.Vector3(0, 0, -1));
    return parts.filter(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).length > 0).map(({ name }) => name);
  };

  it('덮개가 뒤, 톱니가 난 총구 뭉치가 앞에 있고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 2);
    expect(size.y).toBeGreaterThan(size.z * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('cover').geometry).max.x).toBeLessThan(boxOf(part('drum').geometry).min.x);
    expect(boxOf(part('plate').geometry).max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('뼈대의 네 자리와 끈 고리는 옆으로 뚫려 있다', () => {
    for (const [px, py] of [[145, 115], [205, 115], [188, 145], [282, 130], [174, 170.4]]) expect(pierce(px, py)).toEqual([]);
    expect(pierce(163, 125)).toContain('grip');
    expect(pierce(240, 135)).toContain('panel');
  });

  it('부품마다 칠할 질감이 있다', async () => {
    const surfaces = new Set(parts.map((item) => item.material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    expect(Object.keys(await buildErebusTextures())).toEqual(expect.arrayContaining([...surfaces]));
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
