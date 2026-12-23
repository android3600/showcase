import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildMasamuneParts, hullAt, SCALE } from '../scripts/make-masamune.mjs';
import { buildPrejudiceParts } from '../scripts/make-prejudice.mjs';
import { buildMasamuneTextures } from '../scripts/masamune-textures.mjs';
import { buildPrejudiceTextures } from '../scripts/prejudice-textures.mjs';

const SLOW = 60000; // 모델 만들기가 느린 배포 서버에서도 제한 시간을 넘기지 않게 한다
const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('마사무네와 프레쥬디스', () => {
  const models = { masamune: buildMasamuneParts(), prejudice: buildPrejudiceParts() };
  const parts = models.masamune;
  const part = (name) => parts.find((item) => item.name === name);

  /** 그림의 화소 위치를 옆에서 곧게 꿰뚫었을 때 닿는 부품들 */
  const pierce = (px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3((px - 192) / SCALE, (97 - py) / SCALE, 2), new THREE.Vector3(0, 0, -1));
    return parts.filter(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).length > 0).map(({ name }) => name);
  };

  it('개머리판이 뒤, 총구가 앞에 있고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 2);
    expect(size.y).toBeGreaterThan(size.z * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('butt').geometry).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(part('brake').geometry).max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('손잡이 뒤, 방아쇠울, 손잡이 앞, 조준경 아래는 옆으로 뚫려 있다', () => {
    for (const [px, py] of [[115, 108], [168, 100], [158, 124], [256, 60]]) expect(pierce(px, py)).toEqual([]);
    expect(pierce(60, 100)).toContain('body');
  });

  it('몸체 옆면은 가운데가 가장 넓다', () => {
    expect(hullAt(75.5)).toBeGreaterThan(hullAt(63));
    expect(hullAt(75.5)).toBeGreaterThan(hullAt(88));
    expect([40, 55, 63, 120].every((py) => Number.isFinite(hullAt(py)))).toBe(true);
  });

  it.each([['masamune', buildMasamuneTextures], ['prejudice', buildPrejudiceTextures]])('%s: 부품마다 칠할 질감이 있다', async (id, build) => {
    const surfaces = new Set(models[id].map((item) => item.material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    expect(Object.keys(await build())).toEqual(expect.arrayContaining([...surfaces]));
  }, SLOW);

  it.each(Object.keys(models))('%s: 값이 정상이고 면 수가 지나치게 많지 않다', (id) => {
    let triangles = 0;
    for (const { geometry } of models[id]) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});
