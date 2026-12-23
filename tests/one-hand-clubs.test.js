import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import * as cottonmouth from '../scripts/make-cottonmouth.mjs';
import * as crowbar from '../scripts/make-iconic-crowbar.mjs';
import * as murphy from '../scripts/make-murphys-law.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

/** 부품을 재고 옆에서 들여다보는 도구 */
function inspect(parts, { X, Y }) {
  const meshes = parts.map(({ name, geometry }) => ({ name, mesh: new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()) }));
  /** 광선이 처음 닿는 부품 이름 */
  const firstHit = (origin, direction) => {
    const ray = new THREE.Raycaster(origin, direction);
    const hits = meshes.flatMap(({ name, mesh }) => ray.intersectObject(mesh).map(({ distance }) => ({ name, distance })));
    return hits.sort((a, b) => a.distance - b.distance)[0]?.name;
  };
  return {
    whole: parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3()),
    pick: (name) => boxOf(parts.find((part) => part.name === name).geometry),
    firstHit,
    /** 옆에서 본 화소 자리에서 보이는 부품. side 가 -1 이면 반대쪽에서 본다 */
    seen: (px, py, side = 1) => firstHit(new THREE.Vector3(X(px), Y(py), 2 * side), new THREE.Vector3(0, 0, -side)),
  };
}

/** 테두리가 그림에서 잰 화소 [왼쪽, 위, 오른쪽, 아래] 와 맞는지 본다 */
function expectOutline({ min, max }, { X, Y }, [left, top, right, bottom]) {
  expect(min.x).toBeCloseTo(X(left), 1);
  expect(max.y).toBeCloseTo(Y(top), 1);
  expect(max.x).toBeCloseTo(X(right), 1);
  expect(min.y).toBeCloseTo(Y(bottom), 1);
}

const murphyParts = murphy.buildMurphysLawParts();
const cottonmouthParts = cottonmouth.buildCottonmouthParts();
const crowbarParts = crowbar.buildIconicCrowbarParts();

describe('머피의 법칙', () => {
  const { whole, seen } = inspect(murphyParts, murphy);

  it('그림에서 잰 테두리와 맞는다', () => expectOutline(whole, murphy, [40, 87.5, 359, 111]));

  it('손잡이 끝의 끈 구멍으로 뒤가 보인다', () => {
    const { stem, bars, inner, outer } = murphy.SLITS;
    const middle = (bars[0] + bars[1]) / 2;
    const off = (inner + outer) / 2;
    expect([seen((stem[0] + stem[1]) / 2, 99.2), seen(middle, 99.2 - off), seen(middle, 99.2 + off)]).toEqual([undefined, undefined, undefined]);
    expect(seen(middle, 99.2)).toBe('pommel');
  });

  it('고리는 끝으로 갈수록 작아지고 그 사이로 봉이 보인다', () => {
    murphy.STAGES.forEach(({ radius, rings }, i) => {
      if (i) expect(radius).toBeLessThan(murphy.STAGES[i - 1].radius);
      for (const side of [1, -1]) {
        for (const [left, right] of rings) expect(seen((left + right) / 2, 99.2, side)).toBe(`rings-${i + 1}`);
        expect(seen((rings[0][1] + rings[1][0]) / 2, 99.2, side)).toBe('core');
      }
    });
  });
});

describe('코튼마우스', () => {
  const { whole, pick, seen } = inspect(cottonmouthParts, cottonmouth);

  it('그림에서 잰 테두리와 맞는다', () => expectOutline(whole, cottonmouth, [32, 61, 352, 132]));

  it('부품이 그림의 자리에 있고 양쪽에서 보인다', () => {
    const spots = [[35, 79.2], [46, 73.2], [53.5, 85.2], [80, 79.2], [240, 79.2], [350, 90], [343.6, 66], [345.6, 98], [344.6, 116]];
    const names = ['probe', 'cells', 'caps', 'pole', 'pole', 'crook', 'crook', 'hose', 'hand'];
    for (const side of [1, -1]) expect(spots.map(([px, py]) => seen(px, py, side))).toEqual(names);
  });

  it('배터리가 지팡이를 감싸고 고무손이 손잡이 아래로 늘어진다', () => {
    expect(pick('pack').max.z).toBeGreaterThan(pick('pole').max.z);
    expect(pick('hand').min.y).toBeLessThan(pick('crook').min.y);
  });
});

describe('신화 크로우바', () => {
  const { whole, firstHit, seen } = inspect(crowbarParts, crowbar);

  it('그림에서 잰 테두리와 맞는다', () => expectOutline(whole, crowbar, [40.5, 50.5, 359.5, 148]));

  it('갈고리 안쪽이 비어 있고 끝이 두 갈래로 갈라져 있다', () => {
    expect([seen(330, 115), seen(200, 82), seen(353, 107)]).toEqual([undefined, 'bar', 'bar']);
    const across = (z) => firstHit(new THREE.Vector3(crowbar.X(330), crowbar.Y(170), z), new THREE.Vector3(0, 1, 0));
    expect(across(0.055)).toBe('bar');
    const gap = new THREE.Raycaster(new THREE.Vector3(crowbar.X(330), crowbar.Y(170), 0), new THREE.Vector3(0, 1, 0), 0, 0.5);
    expect(gap.intersectObject(new THREE.Mesh(crowbarParts[0].geometry, new THREE.MeshBasicMaterial()))).toHaveLength(0);
  });
});

describe('한손 둔기 공통', () => {
  it.each([['머피의 법칙', murphyParts], ['코튼마우스', cottonmouthParts], ['신화 크로우바', crowbarParts]])('%s: 값이 정상이고 면 수가 지나치게 많지 않다', (_, parts) => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(110000);
  });
});
