import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildBuzzsawParts, buildPulsarParts } from '../scripts/make-pulsar.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

/** 원본 그림의 화소 자리를 옆에서 들여다본다 */
const lookFrom = (side, px, py) =>
  new THREE.Raycaster(new THREE.Vector3((px - 192) / 80, (96 - py) / 80, 2 * side), new THREE.Vector3(0, 0, -side));

describe('DS1 펄서', () => {
  const [parts, buzzsaw] = [buildPulsarParts(), buildBuzzsawParts()];
  const part = (name) => parts.find((item) => item.name === name);

  it('총열이 앞으로, 탄창이 손잡이 뒤 아래로 향하고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.5);
    expect(size.y).toBeGreaterThan(size.z * 2.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('barrel').geometry).max.x).toBeCloseTo(whole.max.x, 5);
    expect(boxOf(part('magazine').geometry).min.y).toBeCloseTo(whole.min.y, 5);
    expect(boxOf(part('magazine').geometry).min.x).toBeLessThan(boxOf(part('grip').geometry).min.x);
  });

  it('방아쇠울, 조준대 아래, 앞 기둥 뒤는 옆으로 뚫려 있다', () => {
    for (const [px, py] of [[182, 90], [215, 37], [258, 47]]) {
      const hits = parts.flatMap(({ geometry }) =>
        lookFrom(1, px, py).intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))));
      expect(hits).toHaveLength(0);
    }
  });

  it('휘어 붙인 창과 각인이 양쪽 모두 바깥을 향한다', () => {
    expect(part('decals').geometry.index).toBeNull(); // 저장할 때 색인을 쓰지 않는다
    for (const [name, px, py] of [['window', 100, 55], ['decals', 217.6, 53.4], ['decals', 210.2, 78.4]]) {
      for (const side of [1, -1]) {
        const [hit] = lookFrom(side, px, py).intersectObject(new THREE.Mesh(part(name).geometry));
        expect(hit?.point.z * side).toBeGreaterThan(0.1);
      }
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
    expect(triangles).toBeLessThan(100000);
  });

  it('버즈소는 모양이 같고 칠한 부품만 얼룩무늬다', () => {
    expect(buzzsaw.map(({ geometry }) => geometry.getAttribute('position').count)).toEqual(parts.map(({ geometry }) => geometry.getAttribute('position').count));
    const camo = buzzsaw.filter(({ material }) => material.surface === 'camo').map(({ name }) => name);
    expect(camo.sort()).toEqual(['catch', 'clamp', 'foregrip', 'grip', 'handle', 'lower', 'sleeve', 'stock', 'upper']);
  });
});
