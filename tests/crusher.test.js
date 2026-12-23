import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { redAt } from '../scripts/amstaff-textures.mjs';
import { DECALS } from '../scripts/crusher-textures.mjs';
import { buildAmstaffParts } from '../scripts/make-amstaff.mjs';
import { buildCrusherParts, X, Y } from '../scripts/make-crusher.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const parts = buildCrusherParts();
const variant = buildAmstaffParts();
const pick = (name, list = parts) => list.find((part) => part.name === name);

/** 옆에서 곧게 들여다봤을 때 닿는 부품 이름 */
function lookThrough(px, py) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
  return parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
}

describe('밀리테크 크러셔', () => {
  it('손잡이가 뒤, 총구가 맨 앞에 있고 좌우가 대칭이다', () => {
    const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(pick('grip').geometry).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(pick('barrel').geometry).max.x).toBeCloseTo(whole.max.x, 3);
    expect(boxOf(pick('magazine').geometry).min.y).toBeCloseTo(whole.min.y, 3);
  });

  it.each([
    ['기관부의 창', 99.5, 54], ['방아쇠 뒤', 93, 86], ['방아쇠 앞', 115, 86], ['앞 가늠쇠', 303.4, 25.7], ['멜빵 고리', 297.4, 76],
  ])('%s: 옆으로 뚫려 있다', (_, px, py) => {
    expect(lookThrough(px, py)).toEqual([]);
  });

  it('앞쪽 옆판의 비스듬한 구멍으로 총열이 보인다', () => {
    const [first] = lookThrough(307.4, 47.5);
    expect(first).toBe('barrel');
  });

  it('각인이 그림 안의 자리를 쓴다', () => {
    for (const [name, [left, top, width, height]] of Object.entries(DECALS).filter(([key]) => key !== 'size')) {
      expect(left + width, name).toBeLessThanOrEqual(DECALS.size);
      expect(top + height, name).toBeLessThanOrEqual(DECALS.size);
    }
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of [...parts, ...variant]) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
    }
    for (const { geometry } of parts) triangles += geometry.getAttribute('position').count / 3;
    expect(triangles).toBeLessThan(100000);
  });
});

describe('아메리칸 스태퍼드셔 테리어', () => {
  it('크러셔와 같은 몸체에 칠만 다르다', () => {
    expect(variant.map(({ name }) => name)).toEqual(parts.map(({ name }) => name));
    for (const name of ['receiver', 'cover', 'hood', 'grip']) expect(pick(name, variant).material.surface, name).toBe('coat');
    for (const name of ['rail', 'pump', 'barrel']) expect(pick(name, variant).material.surface, name).toBe(pick(name).material.surface);
  });

  it('칠한 부품은 그림 한 장을 옆에서 비춘 자리를 쓴다', () => {
    const { geometry } = pick('hood', variant);
    const [p, uv] = [geometry.getAttribute('position'), geometry.getAttribute('uv')];
    for (let i = 0; i < p.count; i += 97) {
      expect(X(uv.getX(i) * 384)).toBeCloseTo(p.getX(i), 4);
      expect(Y(uv.getY(i) * 192)).toBeCloseTo(p.getY(i), 4);
    }
  });

  it('원본처럼 뒤끝과 기관부 위, 덮개는 붉고 아래쪽과 앞 끝은 잿빛이다', () => {
    for (const [px, py] of [[48, 56], [110, 42], [240, 40], [285, 56]]) expect(redAt(px, py), `${px},${py}`).toBeGreaterThan(0.8);
    for (const [px, py] of [[78, 60], [110, 70], [145, 80], [326, 46], [45, 120]]) expect(redAt(px, py), `${px},${py}`).toBeLessThan(0.1);
  });
});
