import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildFenrirTextures } from '../scripts/fenrir-textures.mjs';
import { buildFenrirParts } from '../scripts/make-fenrir.mjs';
import { buildProblemSolverParts } from '../scripts/make-problem-solver.mjs';
import { buildSaratogaParts, X, Y } from '../scripts/make-saratoga.mjs';
import { buildProblemSolverTextures } from '../scripts/problem-solver-textures.mjs';
import { buildSaratogaTextures } from '../scripts/saratoga-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('사라토가', () => {
  const parts = buildSaratogaParts();
  const part = (name) => parts.find((item) => item.name === name);

  it('개머리판이 뒤로, 총열이 앞으로 뻗고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 2);
    expect(size.y).toBeGreaterThan(size.z * 4);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('butt').geometry).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(part('magazine').geometry).min.y).toBeCloseTo(whole.min.y, 3);
  });

  it.each([
    ['개머리판', 640, 600], ['방아쇠울', 2220, 880], ['뒤쪽 위 창', 1900, 430], ['뒤쪽 아래 창', 1700, 560], ['손잡이 구멍', 1706, 1175], ['레일 아래 틈', 2300, 405],
  ])('%s: 옆으로 뚫려 있다', (_, px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
    const hits = parts.flatMap(({ name, geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
    expect(hits).toEqual([]);
  });

  it.each([
    ['사라토가', buildSaratogaParts, buildSaratogaTextures],
    ['펜리르', buildFenrirParts, buildFenrirTextures],
    ['프로블럼 솔버', buildProblemSolverParts, buildProblemSolverTextures],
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
