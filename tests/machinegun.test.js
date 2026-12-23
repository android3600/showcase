import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { DECALS as DEFENDER_DECALS } from '../scripts/defender-textures.mjs';
import { DECALS as MA70_DECALS } from '../scripts/ma70-textures.mjs';
import { buildDefenderParts, X, Y } from '../scripts/make-defender.mjs';
import { buildMa70Parts } from '../scripts/make-ma70.mjs';
import { buildMa70Xmod2Parts } from '../scripts/make-ma70-xmod2.mjs';
import { buildMk31Parts } from '../scripts/make-mk31.mjs';
import { buildWildDogParts } from '../scripts/make-wild-dog.mjs';
import { DECALS as MK31_DECALS } from '../scripts/mk31-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const find = (list, name) => list.find((part) => part.name === name);
const [defender, ma70, mk31] = [buildDefenderParts(), buildMa70Parts(), buildMk31Parts()];

/** 옆에서 곧게 들여다봤을 때 닿는 부품 이름. 가까운 것부터 적는다. 세 총 모두 같은 화소 자리를 쓴다 */
function lookThrough(parts, px, py) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
  return parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(({ distance }) => ({ name, distance })))
    .sort((a, b) => a.distance - b.distance).map(({ name }) => name);
}

describe.each([['디펜더', defender], ['MA70 HB', ma70], ['MK. 31 HMG', mk31]])('머신건 %s', (_, parts) => {
  it('총구가 앞 끝에 있고 앞뒤로 길다', () => {
    const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 3);
    expect(boxOf(find(parts, 'muzzle').geometry).max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('손잡이가 오른쪽 옆면에 붙어 있다', () => {
    expect(boxOf(find(parts, 'grip').geometry).min.z).toBeGreaterThan(0.09);
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(140000);
  });
});

describe('머신건의 뚫린 자리', () => {
  it.each([
    ['디펜더 운반 손잡이 아래', defender, 270, 74], ['디펜더 소염기 옆', defender, 342.8, 87],
    ['MA70 개머리 막대 사이', ma70, 60, 89], ['MA70 운반 손잡이 틀 안', ma70, 200, 66], ['MA70 소염기 옆', ma70, 341, 93.6],
    ['MK. 31 소염기 옆', mk31, 347, 89.6],
  ])('%s: 옆으로 뚫려 있다', (_, parts, px, py) => {
    expect(lookThrough(parts, px, py)).toEqual([]);
  });

  it('MK. 31 의 급탄 창으로 탄이 보인다', () => {
    expect(lookThrough(mk31, 149.8, 89)[0]).toBe('rounds');
  });
});

describe('머신건 변형', () => {
  it.each([['와일드 도그', buildWildDogParts, defender, 'fore', 'green'], ['MA70 HB X-MOD2', buildMa70Xmod2Parts, ma70, 'barrel', 'gold']])('%s: 같은 몸체에 표면만 다르다', (_, build, base, name, surface) => {
    const variant = build();
    expect(variant.map((part) => part.name)).toEqual(base.map((part) => part.name));
    expect(boxOf(find(variant, name).geometry)).toEqual(boxOf(find(base, name).geometry));
    expect(find(variant, name).material.surface).toBe(surface);
  });

  it('각인이 그림 안의 자리를 쓴다', () => {
    for (const sheet of [DEFENDER_DECALS, MA70_DECALS, MK31_DECALS]) {
      for (const [name, [left, top, width, height]] of Object.entries(sheet).filter(([key]) => key !== 'size')) {
        expect(left + width, name).toBeLessThanOrEqual(sheet.size);
        expect(top + height, name).toBeLessThanOrEqual(sheet.size);
      }
    }
  });
});
