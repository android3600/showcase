import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { AXLE, buildColbyParts, shrinkBy, WHEELS } from '../scripts/make-colby.mjs';
import { LOOK as PANAM } from '../scripts/make-colby-panam.mjs';

const material = new THREE.MeshBasicMaterial();
const SEE_THROUGH = ['glass', 'decals'];

/** 한 방향에서 볼 때 처음 닿는 부품을 찾는다. 유리와 딱지는 건너뛴다 */
function inspect(look) {
  const parts = buildColbyParts(look);
  const meshes = parts.filter(({ name }) => !SEE_THROUGH.includes(name)).map(({ name, geometry }) => ({ name, mesh: new THREE.Mesh(geometry, material) }));
  const seen = (from, toward) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...toward));
    return meshes.flatMap(({ name, mesh }) => ray.intersectObject(mesh).map(({ distance }) => ({ name, distance }))).sort((a, b) => a.distance - b.distance)[0]?.name;
  };
  return {
    parts,
    boxOf: (name) => new THREE.Box3().setFromBufferAttribute(parts.find((part) => part.name === name).geometry.getAttribute('position')),
    left: (x, y) => seen([x, y, 3], [0, 0, -1]), right: (x, y) => seen([x, y, -3], [0, 0, 1]), top: (x, z) => seen([x, 4, z], [0, -1, 0]),
    front: (y, z) => seen([-4, y, z], [1, 0, 0]), back: (y, z) => seen([4, y, z], [-1, 0, 0]),
  };
}

const [base, panam] = [inspect(), inspect(PANAM)];

describe('손톤 콜비', () => {
  it('바퀴 네 개가 바닥에 닿고 차체는 떠 있다', () => {
    for (const car of [base, panam]) {
      expect(car.boxOf('tires').min.y).toBeCloseTo(0, 2);
      expect(car.boxOf('skirt').min.y).toBeGreaterThan(0.18);
      for (const x of WHEELS) for (const look of [car.left, car.right]) expect(look(x, 0.05)).toBe('tires');
    }
  });

  it('양쪽 옆에서 같은 부품이 보이고, 면이 바깥을 향한다', () => {
    const spots = [[0, 0.8, 'doors'], [-1.5, 0.78, 'body'], [1.3, 0.85, 'body'], [2.2, 0.7, 'body'], [0, 0.45, 'skirt'], [-2.05, 0.4, 'skirt'], [2.2, 0.4, 'skirt'], [0.75, 1.07, 'pillars'], [-2.4, 0.65, 'nose'], [-2.17, 0.655, 'markers'], [0.65, 0.87, 'chrome']];
    for (const [x, y, name] of spots) expect([x, y, base.left(x, y), base.right(x, y)]).toEqual([x, y, name, name]);
  });

  it('창이 모두 뚫려 있어 유리 너머로 안쪽이 보인다', () => {
    const shell = ['doors', 'body', 'pillars', 'roof', 'frames'];
    for (const car of [base, panam]) {
      for (const look of [car.left, car.right]) for (const [x, y] of [[-0.3, 1.1], [0.3, 1.2], [0.5, 1.1], [1.3, 1.15], [1.6, 1.2], [2.0, 1.12]]) expect(shell).not.toContain(look(x, y));
      expect(car.front(1.15, -0.37)).toBe('seats');
      expect(shell).not.toContain(car.back(1.2, 0));
    }
  });

  it('앞에서 그릴과 등이 테 안쪽에, 뒤에서 이름 판과 등이 제자리에 보인다', () => {
    expect(base.front(0.69, 0.545)).toBe('headlight');
    expect(base.front(0.658, -0.535)).toBe('running-light');
    expect(base.front(0.72, 0.05)).toBe('trim');
    expect(base.front(0.55, 0)).toBe('skirt');
    expect([base.front(0.55, 0.62), base.front(0.55, -0.62)]).toEqual(['ledge', 'ledge']);
    expect(base.boxOf('headlight').min.x).toBeGreaterThan(base.boxOf('nose').min.x + 0.1);
    expect(base.back(0.85, 0)).toBe('trim');
    expect(base.back(0.65, 0)).toBe('body');
    expect([base.back(0.925, 0.7), base.back(0.925, -0.7)]).toEqual(['taillights', 'taillights']);
  });

  it('팬앰의 차는 옆 판과 원판 휠이 다르고 지붕에 짐이 있다', () => {
    const names = (car) => car.parts.map(({ name }) => name);
    for (const name of ['panels', 'borders', 'luggage', 'straps', 'board']) {
      expect(names(panam)).toContain(name);
      expect(names(base)).not.toContain(name);
    }
    for (const look of [panam.left, panam.right]) for (const [x, y] of [[0, 0.8], [-1.6, 0.77], [1.3, 0.83]]) expect(look(x, y)).toBe('panels');
    expect(panam.left(WHEELS[0] + 0.14, AXLE + 0.14)).toBe('wheels');
    expect(panam.left(WHEELS[0], AXLE + 0.1)).toBe('wheel-core');
    expect(panam.top(0.93, 0.1)).toBe('luggage');
    expect(panam.boxOf('luggage').min.y).toBeGreaterThan(1.45);
  });

  it('윤곽을 변마다 같은 폭으로 줄인다', () => {
    const inside = shrinkBy([[0, 0], [2, 0], [2, 1], [0, 1]], 0.1);
    [[0.1, 0.1], [1.9, 0.1], [1.9, 0.9], [0.1, 0.9]].forEach((p, i) => p.forEach((v, k) => expect(inside[i][k]).toBeCloseTo(v, 6)));
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    for (const car of [base, panam]) {
      let triangles = 0;
      for (const { geometry } of car.parts) {
        for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
        triangles += geometry.getAttribute('position').count / 3;
      }
      expect(triangles).toBeLessThan(260000);
    }
  });
});
