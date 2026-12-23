import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildDezerterParts } from '../scripts/make-dezerter.mjs';
import { BARREL_Y, BARREL_Z, buildTesteraParts, X, Y } from '../scripts/make-testera.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const testera = buildTesteraParts();
const dezerter = buildDezerterParts();
const pick = (parts, name) => parts.find((part) => part.name === name);

/** 한쪽에서 들여다봤을 때 처음 닿는 부품 */
function firstHit(parts, from, direction) {
  const ray = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...direction));
  return parts.flatMap(({ name, geometry }) => ray.intersectObject(new THREE.Mesh(geometry)).map((hit) => ({ name, ...hit })))
    .toSorted((a, b) => a.distance - b.distance)[0];
}

describe.each([['로스토빅 DB-2 테스테라', testera], ['데저터', dezerter]])('%s', (_, parts) => {
  it('어깨판이 뒤로, 총구가 앞으로 뻗고 몸체의 좌우가 대칭이다', () => {
    const body = parts.filter(({ name }) => name !== 'wire');
    const whole = body.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(pick(parts, 'stock-cap').geometry).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(pick(parts, 'muzzles').geometry).max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('방아쇠울과 손이 들어가는 자리가 옆으로 뚫려 있다', () => {
    for (const [px, py] of [[197, 88], [180, 102]]) expect(firstHit(parts, [X(px), Y(py), 2], [0, 0, -1]), `${px}, ${py}`).toBeUndefined();
  });

  it('덮개의 열린 자리로 구멍 뚫린 총열이 보인다', () => {
    for (const side of [1, -1]) {
      expect(firstHit(parts, [X(270), BARREL_Y, 2 * side], [0, 0, -side]).name).toBe('jackets');
      expect(firstHit(parts, [X(276.1), Y(61.2), 2 * side], [0, 0, -side]).name).toBe('barrels');
    }
  });

  it('총구 안쪽을 가리는 면이 없다', () => {
    for (const side of [1, -1]) {
      for (let i = 0; i < 12; i += 1) {
        const angle = (i / 6) * Math.PI;
        const from = [5, BARREL_Y + 0.045 * Math.sin(angle), side * BARREL_Z + 0.045 * Math.cos(angle)];
        expect(firstHit(parts, from, [-1, 0, 0]).name).toBe('void');
      }
    }
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(110000);
  });
});

describe('데저터', () => {
  it('테스테라와 같은 부품에 띠와 철사를 더하고 앞뒤 틀에 칠을 입혔다', () => {
    const names = (parts) => parts.map(({ name }) => name).toSorted();
    expect(names(dezerter)).toEqual([...names(testera), 'strap', 'wire'].toSorted());
    for (const name of ['breech', 'frame', 'hoop']) expect(pick(dezerter, name).material.surface, name).toBe('coat');
    expect(pick(testera, 'frame').material.surface).toBe('frame');
  });
});
