import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildNowakiParts, X, Y } from '../scripts/make-nowaki.mjs';
import { buildNowakiTextures } from '../scripts/nowaki-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('노와키', () => {
  const parts = buildNowakiParts({ handle: 'gold', extra: [['charm', 'gold', [new THREE.BoxGeometry(0.1, 0.1, 0.1)], 1]] });
  const part = (name) => parts.find((item) => item.name === name);
  const box = (name) => boxOf(part(name).geometry);

  /** 그림의 화소 위치를 옆에서 곧게 꿰뚫었을 때 닿는 부품들 */
  const pierce = (px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
    return parts.filter(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).length > 0).map(({ name }) => name);
  };

  it('개머리판이 뒤, 총열 덮개가 앞에 있고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 2);
    expect(size.y).toBeGreaterThan(size.z * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(box('lower').max.x).toBeLessThan(box('magazine').min.x);
    expect(box('shroud').max.x).toBeCloseTo(whole.max.x, 2);
    expect(box('edge').max.x).toBeLessThan(whole.max.x); // 총구는 덮개 안쪽에 들어가 있다
  });

  it('엄지 구멍, 방아쇠울, 운반 손잡이 밑은 옆으로 뚫려 있다', () => {
    for (const [px, py] of [[115, 100], [170, 100], [280, 56]]) expect(pierce(px, py)).toEqual([]);
    expect(pierce(75, 95)).toContain('lower');
  });

  it('부품마다 칠할 질감이 있고, 변형은 표면 이름과 덧붙일 부품만 바꿔 만든다', async () => {
    expect([part('handle'), part('charm')].map(({ material }) => material.surface)).toEqual(['gold', 'gold']);
    const surfaces = new Set(parts.map(({ material }) => material.surface));
    for (const name of ['void', 'gold']) surfaces.delete(name); // 구멍 속은 질감 없이 검정이고, gold 는 변형용 이름이다
    expect(Object.keys(await buildNowakiTextures())).toEqual(expect.arrayContaining([...surfaces]));
  }, 60000);

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});
