import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildIglaStock } from '../scripts/igla-stock.mjs';
import { DECALS } from '../scripts/igla-textures.mjs';
import { BARREL_Y, BARREL_Z, buildIglaParts, X, Y } from '../scripts/make-igla.mjs';
import { buildSovereignParts } from '../scripts/make-sovereign.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildIglaParts();
const pick = (name) => boxOf(parts.find((part) => part.name === name).geometry);

/** 한쪽에서 들여다봤을 때 처음 닿는 앞면의 자리 */
function firstHit(geometries, from, direction) {
  const ray = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...direction));
  return geometries.flatMap((g) => ray.intersectObject(new THREE.Mesh(g))).toSorted((a, b) => a.distance - b.distance)[0];
}

describe('로스토빅 DB-4 이글라', () => {
  it('어깨판이 뒤로, 총열이 앞으로 길게 뻗고 좌우가 대칭이다', () => {
    const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 4);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(pick('stock-cap').min.x).toBeCloseTo(whole.min.x, 3);
    expect(pick('barrels').max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('방아쇠울이 옆으로 뚫려 있다', () => {
    expect(firstHit(parts.map(({ geometry }) => geometry), [X(162), Y(88), 2], [0, 0, -1])).toBeUndefined();
  });

  it('두 총구 안으로 다른 부품이 삐져나오지 않는다', () => {
    const inside = parts.filter(({ name }) => name !== 'void').map(({ geometry }) => geometry);
    for (const side of [1, -1]) {
      for (let i = 0; i < 24; i += 1) {
        const angle = (i / 24) * 2 * Math.PI;
        const from = [X(360), BARREL_Y + 0.039 * Math.sin(angle), side * BARREL_Z + 0.039 * Math.cos(angle)];
        const hit = firstHit(inside, from, [-1, 0, 0]);
        // 총열 속을 막은 판(326)보다 앞에서는 아무것도 닿지 않아야 한다
        expect(hit?.point.x ?? -Infinity, `${side} ${i}`).toBeLessThan(X(326));
      }
    }
  });

  it('각인이 그림 안의 자리를 쓴다', () => {
    for (const [name, [left, top, width, height]] of Object.entries(DECALS).filter(([key]) => key !== 'size')) {
      expect(left + width, name).toBeLessThanOrEqual(DECALS.size);
      expect(top + height, name).toBeLessThanOrEqual(DECALS.size);
    }
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});

describe('이글라 개머리판', () => {
  const stock = buildIglaStock({ X, Y });

  it('면이 모두 바깥을 향해 어느 쪽에서 봐도 비어 보이지 않는다', () => {
    const all = Object.values(stock).flat();
    const near = (hit, limit) => expect(hit?.distance).toBeLessThan(limit);
    for (const side of [1, -1]) {
      for (const [px, py] of [[36, 105], [44, 105], [52, 105], [90, 95], [125, 98], [145, 77], [69, 97], [78.5, 96]]) {
        near(firstHit(all, [X(px), Y(py), side], [0, 0, -side]), 0.97);
      }
    }
    for (const px of [36, 52, 90, 140]) {
      near(firstHit(all, [X(px), Y(20), 0.004], [0, -1, 0]), 0.65);
      near(firstHit(all, [X(px), Y(180), 0.004], [0, 1, 0]), 0.98);
    }
    near(firstHit(all, [X(-68), Y(105), 0.004], [1, 0, 0]), 1.01);
  });

  it('옆면의 두 자리가 움푹 들어가 있다', () => {
    const { point } = firstHit(Object.values(stock).flat(), [X(69), Y(97), 1], [0, 0, -1]);
    const beside = firstHit(Object.values(stock).flat(), [X(90), Y(97), 1], [0, 0, -1]);
    expect(beside.point.z - point.z).toBeGreaterThan(0.02);
  });

  it('다른 총에서 자리를 옮기고 목을 짧게 끊어 쓸 수 있다', () => {
    const moved = buildIglaStock({ X, Y }, { dx: 5, dy: -3, end: 150 });
    const [before, after] = [stock, moved].map(({ cap }) => boxOf(cap[0]));
    expect(after.min.x - before.min.x).toBeCloseTo(X(5) - X(0), 5);
    expect(after.min.y - before.min.y).toBeCloseTo(Y(-3) - Y(0), 5);
    expect(boxOf(moved.body[0]).max.x).toBeCloseTo(X(155), 3);
  });
});

describe('소베린', () => {
  it('이글라와 같은 모양에 나무와 쇠 띠를 둘렀다', () => {
    const variant = buildSovereignParts();
    expect(variant.map(({ name }) => name)).toEqual(parts.map(({ name }) => name).filter((name) => name !== 'grip-panel'));
    const surfaceOf = (name) => variant.find((part) => part.name === name).material.surface;
    expect(surfaceOf('stock')).toBe('wood');
    expect(surfaceOf('fore')).toBe('fore-wood');
    for (const name of ['stock-cap', 'stock-band']) expect(surfaceOf(name), name).toBe('band');
    expect(surfaceOf('barrels')).toBe('barrel');
  });
});
