import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildDianTextures } from '../scripts/dian-textures.mjs';
import { buildDianParts, SCALE } from '../scripts/make-dian.mjs';
import { buildYinglongParts } from '../scripts/make-yinglong.mjs';
import { buildYinglongTextures } from '../scripts/yinglong-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('디안과 잉롱', () => {
  const dian = buildDianParts();
  const yinglong = buildYinglongParts();
  const box = (name) => boxOf(dian.find((item) => item.name === name).geometry);

  /** 그림의 화소 위치를 옆에서 곧게 꿰뚫었을 때 닿는 부품들 */
  const pierce = (px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3((px - 192) / SCALE, (96 - py) / SCALE, 2), new THREE.Vector3(0, 0, -1));
    return dian.filter(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).length > 0).map(({ name }) => name);
  };

  it('어깨판이 뒤, 총구가 앞에 있고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of dian) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.8);
    expect(size.y).toBeGreaterThan(size.z * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(box('butt').max.x).toBeLessThan(box('receiver').min.x);
    expect(box('grip').max.x).toBeLessThan(box('magazine').min.x);
    expect(box('barrel').max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('손잡이 앞, 방아쇠울, 받침대의 구멍, 총열 위는 옆으로 뚫려 있다', () => {
    for (const [px, py] of [[205, 100], [224, 78], [110, 61.4], [236, 57]]) expect(pierce(px, py)).toEqual([]);
    expect(pierce(240, 100)).toContain('shell');
  });

  it('부품마다 칠할 질감이 있다', async () => {
    for (const [parts, textures] of [[dian, buildDianTextures], [yinglong, buildYinglongTextures]]) {
      const surfaces = new Set(parts.map((item) => item.material.surface));
      surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
      expect(Object.keys(await textures())).toEqual(expect.arrayContaining([...surfaces]));
    }
  }, 60000);

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of dian) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(150000);
  });

  it('잉롱은 디안과 모양이 같고 경고 표지와 색만 다르다', () => {
    const shapes = (parts) => parts.filter(({ name }) => name !== 'decal').map(({ name, geometry }) => [name, geometry.getAttribute('position').count]);
    expect(shapes(yinglong)).toEqual(shapes(dian));
    const surfaceOf = (parts) => parts.find(({ name }) => name === 'receiver').material.surface;
    expect(surfaceOf(yinglong)).not.toBe(surfaceOf(dian));
  });
});
