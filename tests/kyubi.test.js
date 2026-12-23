import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildChinookTextures } from '../scripts/chinook-textures.mjs';
import { buildHawkTextures } from '../scripts/hawk-textures.mjs';
import { buildKyubiTextures } from '../scripts/kyubi-textures.mjs';
import { buildKyubiXmod2Textures } from '../scripts/kyubi-xmod2-textures.mjs';
import { buildChinookParts } from '../scripts/make-chinook.mjs';
import { buildHawkParts } from '../scripts/make-hawk.mjs';
import { buildKyubiParts, X, Y } from '../scripts/make-kyubi.mjs';
import { buildKyubiXmod2Parts } from '../scripts/make-kyubi-xmod2.mjs';
import { roundedSection, sliceGeometry, wrapShell } from '../scripts/shell-tools.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const pick = (parts, name) => parts.find((item) => item.name === name);
const [kyubi, xmod2, hawk, chinook] = [buildKyubiParts(), buildKyubiXmod2Parts(), buildHawkParts(), buildChinookParts()];

/** 옆에서 화소 자리로 곧게 쏜 빛이 닿는 부품 이름 */
const through = (px, py) => {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
  return kyubi.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
};

describe('껍데기 도구', () => {
  const section = roundedSection({ halfWidth: 0.13, halfHeight: 0.18, radius: 0.08, centerY: 0.3 });

  it('높이로 찾은 둘레 자리가 그 높이에 있다', () => {
    for (const y of [0.13, 0.2, 0.3, 0.41, 0.47]) expect(section.at(section.lengthAt(y)).y).toBeCloseTo(y, 6);
  });

  it('잘라도 넓이가 그대로다', () => {
    const p = sliceGeometry(new THREE.PlaneGeometry(2, 1), 'x', [-0.5, 0, 0.3]).getAttribute('position');
    let area = 0;
    for (let i = 0; i < p.count; i += 3) {
      area += new THREE.Triangle().setFromAttributeAndIndices(p, i, i + 1, i + 2).getArea();
    }
    expect(area).toBeCloseTo(2, 6);
  });

  it('감은 껍데기의 겉면이 바깥을 향한다', () => {
    const around = 2 * section.half;
    const mesh = new THREE.Mesh(wrapShell(section, [[0, 0], [1, 0], [1, around], [0, around]], [], { thickness: 0.02 }));
    for (const side of [1, -1]) {
      const [hit] = new THREE.Raycaster(new THREE.Vector3(0.51, 0.31, side), new THREE.Vector3(0, 0, -side)).intersectObject(mesh);
      expect(hit.distance).toBeCloseTo(0.87, 3);
    }
  });
});

describe('큐비', () => {
  it('어깨받이가 뒤로, 총열이 앞으로 뻗고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of kyubi) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 2);
    expect(size.y).toBeGreaterThan(size.z * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(pick(kyubi, 'pad').geometry).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(pick(kyubi, 'barrel').geometry).max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('방아쇠울과 덮개 앞쪽의 구멍이 옆으로 뚫려 있다', () => {
    expect(through(150, 78)).toEqual([]);
    expect(through(317, 73)).toEqual([]);
  });
});

describe('큐비 변형', () => {
  it('전선은 큐비 X-MOD2와 호크에만 있다', () => {
    expect([kyubi, xmod2, hawk, chinook].map((parts) => Boolean(pick(parts, 'wires')))).toEqual([false, true, true, false]);
  });

  it('치누크의 칠한 부품은 질감 좌표가 그림 한 장 안에 든다', () => {
    const coated = chinook.filter(({ material }) => material.surface === 'coat');
    expect(coated.length).toBeGreaterThan(5);
    for (const { geometry } of coated) expect(geometry.getAttribute('uv').array.every((v) => v > 0 && v < 1)).toBe(true);
  });

  it.each([
    ['큐비', kyubi, buildKyubiTextures], ['큐비 X-MOD2', xmod2, buildKyubiXmod2Textures],
    ['호크', hawk, buildHawkTextures], ['치누크', chinook, buildChinookTextures],
  ])('%s: 값이 정상이고, 면 수가 지나치지 않고, 부품마다 칠할 질감이 있다', async (_, parts, buildTextures) => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
    const surfaces = new Set(parts.map((item) => item.material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    expect(Object.keys(await buildTextures())).toEqual(expect.arrayContaining([...surfaces]));
  }, 60000);
});
