import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildShigureParts, SCALE } from '../scripts/make-shigure.mjs';
import { buildShigureTextures } from '../scripts/shigure-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('시구레', () => {
  const parts = buildShigureParts();
  const part = (name) => parts.find((item) => item.name === name);

  /** 그림의 화소 위치를 옆에서 곧게 꿰뚫었을 때 닿는 부품들 */
  const pierce = (px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3((px - 203) / SCALE, (100 - py) / SCALE, 2), new THREE.Vector3(0, 0, -1));
    return parts.filter(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).length > 0).map(({ name }) => name);
  };

  it('개머리판이 뒤, 앞덮개가 앞에 있고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 2);
    expect(size.y).toBeGreaterThan(size.z * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('stock').geometry).max.x).toBeLessThan(boxOf(part('grip').geometry).max.x);
    expect(boxOf(part('magazine').geometry).max.x).toBeLessThan(boxOf(part('foregrip').geometry).min.x);
    expect(boxOf(part('shroud').geometry).max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('방아쇠울, 개머리판 버팀대, 앞덮개의 틈은 옆으로 뚫려 있다', () => {
    expect(pierce(234, 92)).toEqual([]);
    expect(pierce(61, 74)).toEqual([]);
    expect(pierce(318, 62.1)).toEqual([]);
    expect(pierce(337, 62.1)).toEqual([]);
    expect(pierce(318, 70)).toContain('shroud');
  });

  it('부품마다 칠할 질감이 있다', async () => {
    const surfaces = new Set(parts.map((item) => item.material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    expect(Object.keys(await buildShigureTextures())).toEqual(expect.arrayContaining([...surfaces]));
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

  it('변형 모델은 표면 이름과 덧붙일 부품만 바꿔 만들 수 있다', () => {
    const variant = buildShigureParts({ frame: 'gold', grip: 'wood', extra: [['charm', 'gold', [new THREE.BoxGeometry(0.1, 0.1, 0.1)], 1]] });
    const surfaceOf = (name) => variant.find((item) => item.name === name).material.surface;
    expect(['frame', 'well', 'foregrip', 'grip', 'charm'].map(surfaceOf)).toEqual(['gold', 'gold', 'gold', 'wood', 'gold']);
  });
});
