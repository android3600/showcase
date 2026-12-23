import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildMaimaiP126Parts } from '../scripts/make-maimai-p126.mjs';
import { WHEELS } from '../scripts/make-maimai.mjs';

const parts = buildMaimaiP126Parts();
const material = new THREE.MeshBasicMaterial();
const meshes = parts.map(({ name, geometry }) => ({ name, mesh: new THREE.Mesh(geometry, material) }));
const boxOf = (name) => new THREE.Box3().setFromBufferAttribute(parts.find((part) => part.name === name).geometry.getAttribute('position'));

/** from 에서 toward 방향으로 볼 때 처음 닿는 부품. 유리와 딱지는 건너뛴다 */
function seen(from, toward) {
  const ray = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...toward));
  const hits = meshes.filter(({ name }) => !['glass', 'decals'].includes(name))
    .flatMap(({ name, mesh }) => ray.intersectObject(mesh).map(({ distance }) => ({ name, distance })));
  return hits.sort((a, b) => a.distance - b.distance)[0]?.name;
}
const left = (x, y) => seen([x, y, 3], [0, 0, -1]);
const right = (x, y) => seen([x, y, -3], [0, 0, 1]);
const front = (y, z) => seen([-3, y, z], [1, 0, 0]);

describe('마이마이 P126', () => {
  it('바퀴 네 개가 바닥에 닿고 차체는 떠 있다', () => {
    expect(boxOf('tires').min.y).toBeCloseTo(0, 2);
    expect(boxOf('tub').min.y).toBeGreaterThan(0.2);
    for (const x of WHEELS) for (const look of [left, right]) expect(look(x, 0.05)).toBe('tires');
  });

  it('앞쪽 금속 범퍼가 없고, 앞에서 막대 전조등과 검은 범퍼가 보인다', () => {
    expect(boxOf('step').min.x).toBeGreaterThan(-0.7);
    expect(front(0.788, 0.315)).toBe('headlight');
    expect(front(0.788, 0.29)).toBe('lamp-mesh');
    expect(front(0.788, 0)).toBe('black');
    expect(front(0.64, 0.2)).toBe('tub');
    expect(front(0.36, 0.4)).toBe('black');
  });

  it('휠 살 사이로 붉은 원판이 보인다', () => {
    const at = (x, degrees) => [x + 0.115 * Math.cos((degrees * Math.PI) / 180), 0.262 + 0.115 * Math.sin((degrees * Math.PI) / 180)];
    for (const x of WHEELS) {
      for (const look of [left, right]) {
        expect(look(...at(x, 90))).toBe('wheel-dish');
        expect(look(...at(x, 60))).toBe('wheels');
        expect(look(x, 0.262)).toBe('wheel-hub');
      }
    }
  });

  it('면이 바깥을 향하고, 양쪽 옆에서 같은 부품이 보인다', () => {
    const spots = [[-0.4, 0.8, 'body'], [1.05, 0.9, 'body'], [0.3, 0.45, 'tub'], [-1.36, 0.6, 'tub'], [-1.4, 0.35, 'black'], [1.42, 0.35, 'black'], [-0.1, 0.6, 'black'], [0.75, 1.17, 'trim'], [0, 0.19, 'step']];
    for (const [x, y, name] of spots) expect([x, y, left(x, y), right(x, y)]).toEqual([x, y, name, name]);
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(220000);
  });
});
