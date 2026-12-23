import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildCatahoulaTextures } from '../scripts/catahoula-textures.mjs';
import { buildGritTextures } from '../scripts/grit-textures.mjs';
import { buildCatahoulaParts } from '../scripts/make-catahoula.mjs';
import { buildGritParts } from '../scripts/make-grit.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('HA-4 그리트', () => {
  const parts = buildGritParts();
  const part = (name) => parts.find((item) => item.name === name);

  it('총열이 앞으로, 손잡이가 아래로 향하고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.y).toBeGreaterThan(size.x); // 긴 탄창 때문에 세로가 더 길다
    expect(size.y).toBeGreaterThan(size.z * 2.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('grip').geometry).max.x).toBeLessThan(whole.getCenter(new THREE.Vector3()).x);
    expect(boxOf(part('magazine').geometry).min.y).toBeLessThan(boxOf(part('grip').geometry).min.y - 0.7);
  });

  it('방아쇠울은 손가락이 들어가게 옆으로 뚫려 있다', () => {
    const ray = new THREE.Raycaster(new THREE.Vector3((2100 - 1990) / 540, (900 - 680) / 540, 2), new THREE.Vector3(0, 0, -1));
    const hits = parts.flatMap(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))));
    expect(hits).toHaveLength(0);
  });

  it('변형 모델은 표면 이름만 바꿔 만들 수 있다', () => {
    const variant = buildGritParts({ body: 'gold', grip: 'wood' });
    const surfaceOf = (name) => variant.find((item) => item.name === name).material.surface;
    expect(['tube', 'housing', 'sleeve', 'frame', 'grip'].map(surfaceOf)).toEqual(['gold', 'gold', 'gold', 'gold', 'wood']);
  });

  it.each([
    ['HA-4 그리트', buildGritParts, buildGritTextures],
    ['카타훌라', buildCatahoulaParts, buildCatahoulaTextures],
  ])('%s: 부품마다 칠할 질감이 있다', async (_, build, buildTextures) => {
    const surfaces = new Set(build().map((item) => item.material.surface));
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
