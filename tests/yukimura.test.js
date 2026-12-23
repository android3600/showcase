import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildGenjirohParts, buildSkippyParts, buildYukimuraParts } from '../scripts/make-yukimura.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

/** 원본 그림의 화소 자리를 옆에서 들여다본다 */
const lookFrom = (side, px, py) =>
  new THREE.Raycaster(new THREE.Vector3((px - 190) / 80, (95 - py) / 80, 2 * side), new THREE.Vector3(0, 0, -side));

describe('유키무라', () => {
  const [parts, skippy, genjiroh] = [buildYukimuraParts(), buildSkippyParts(), buildGenjirohParts()];
  const part = (name) => parts.find((item) => item.name === name);

  it('총열이 앞으로, 손잡이가 아래로 향하고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.5);
    expect(size.y).toBeGreaterThan(size.z * 2.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('grip').geometry).max.x).toBeLessThan(boxOf(part('slide').geometry).min.x);
  });

  it('방아쇠울과 조준 장치 아래는 옆으로 뚫려 있다', () => {
    for (const [px, py] of [[180, 92], [265, 51.8]]) {
      const hits = parts.flatMap(({ geometry }) =>
        lookFrom(1, px, py).intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))));
      expect(hits).toHaveLength(0);
    }
  });

  it('각인은 삼각형으로 풀려 있고 양쪽 모두 바깥을 향한다', () => {
    const { geometry } = part('decals');
    expect(geometry.index).toBeNull(); // 저장할 때 색인을 쓰지 않는다
    for (const side of [1, -1]) {
      expect(lookFrom(side, 241.3, 85.1).intersectObject(new THREE.Mesh(geometry))[0]?.point.z * side).toBeGreaterThan(0.15);
    }
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) {
        expect([...geometry.getAttribute(key).array].every(Number.isFinite)).toBe(true);
      }
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(110000);
  });

  it('스키피와 겐지로는 모양이 같고 표면만 다르며, 흰 제조사 이름이 없다', () => {
    const surfaces = (list) => Object.fromEntries(list.map(({ name, material }) => [name, material.surface]));
    const corners = (list) => list.filter(({ name }) => name !== 'decals').map(({ geometry }) => geometry.getAttribute('position').count);
    expect(surfaces(skippy)).toMatchObject({ module: 'yellow', slide: 'black', nose: 'yellow', frame: 'white', bolt: 'red' });
    expect(surfaces(genjiroh)).toMatchObject({ module: 'gold', nose: 'gold', frame: 'white', magazine: 'bronze', bolt: 'red' });
    for (const variant of [skippy, genjiroh]) {
      expect(corners(variant)).toEqual(corners(parts));
      const decals = variant.find(({ name }) => name === 'decals').geometry;
      expect(decals.getAttribute('position').count).toBe(part('decals').geometry.getAttribute('position').count - 12);
    }
  });
});
