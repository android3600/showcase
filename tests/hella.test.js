import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { AXLE, buildHellaParts, WHEELS } from '../scripts/make-hella.mjs';
import { LOOK as SIXTH_STREET } from '../scripts/make-hella-6th-street.mjs';
import { LOOK as COMBAT_CAB } from '../scripts/make-hella-combat-cab.mjs';
import { LOOK as SCAVENGER } from '../scripts/make-hella-scavenger.mjs';
import { LOOK as V } from '../scripts/make-hella-v.mjs';
import { LOOK as VOYAGE } from '../scripts/make-hella-voyage.mjs';
import { LOOK as ENFORCER } from '../scripts/make-hella-enforcer.mjs';
import { LOOK as BARGHEST } from '../scripts/make-hella-barghest.mjs';
import { LOOK as DEATH_RACE } from '../scripts/make-hella-death-race.mjs';

const material = new THREE.MeshBasicMaterial();
const SEE_THROUGH = ['glass', 'lens', 'livery', 'decals'];

/** 한 방향에서 볼 때 처음 닿는 부품을 찾는다. 유리와 덧입힌 그림은 건너뛴다 */
function inspect(look) {
  const parts = buildHellaParts(look);
  const meshes = parts.filter(({ name }) => !SEE_THROUGH.includes(name)).map(({ name, geometry }) => ({ name, mesh: new THREE.Mesh(geometry, material) }));
  const seen = (from, toward) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...toward));
    return meshes.flatMap(({ name, mesh }) => ray.intersectObject(mesh).map(({ distance }) => ({ name, distance }))).sort((a, b) => a.distance - b.distance)[0]?.name;
  };
  return {
    parts,
    surface: (name) => parts.find((part) => part.name === name)?.material.surface,
    boxOf: (name) => new THREE.Box3().setFromBufferAttribute(parts.find((part) => part.name === name).geometry.getAttribute('position')),
    left: (x, y) => seen([x, y, 3], [0, 0, -1]), right: (x, y) => seen([x, y, -3], [0, 0, 1]),
    top: (x, z) => seen([x, 4, z], [0, -1, 0]),
    front: (y, z) => seen([-4, y, z], [1, 0, 0]), back: (y, z) => seen([4, y, z], [-1, 0, 0]),
  };
}

const base = inspect();

describe('아처 헬라', () => {
  it('바퀴 네 개가 바닥에 닿고 차체는 떠 있다', () => {
    expect(base.boxOf('tires').min.y).toBeCloseTo(0, 2);
    expect(base.boxOf('skirt').min.y).toBeGreaterThan(0.12);
    for (const x of WHEELS) for (const look of [base.left, base.right]) expect(look(x, 0.06)).toBe('tires');
  });

  it('양쪽 옆에서 같은 부품이 보이고, 면이 바깥을 향한다', () => {
    const spots = [[-0.5, 0.75, 'front-doors'], [0.7, 0.75, 'rear-doors'], [2.1, 0.8, 'body'], [-2.1, 0.8, 'body'], [0, 0.23, 'skirt'], [-2.3, 0.4, 'skirt'], [2.3, 0.35, 'skirt'], [-2.34, 0.78, 'markers']];
    for (const [x, y, name] of spots) expect([x, y, base.left(x, y), base.right(x, y)]).toEqual([x, y, name, name]);
  });

  it('창이 뚫려 있어 유리 너머로 실내가 보인다', () => {
    for (const look of [base.left, base.right]) {
      expect(look(0, 1.1)).toBe('seats');
      expect(['front-doors', 'rear-doors', 'body', 'roof']).not.toContain(look(-0.45, 1.2));
      expect(['front-doors', 'rear-doors', 'body', 'roof']).not.toContain(look(0.5, 1.2));
    }
  });

  it('앞뒤에서 범퍼, 가운데 판, 등이 제자리에 보인다', () => {
    expect(base.front(0.72, -0.05)).toBe('face');
    expect(base.front(0.35, -0.4)).toBe('skirt');
    expect(base.front(0.76, 0.6)).toBe('markers');
    expect(base.back(0.72, 0.52)).toBe('taillights');
    expect(base.back(0.72, -0.52)).toBe('taillights');
    expect(base.back(0.5, 0)).toBe('skirt');
  });

  it('앞바퀴는 청록 덮개, 뒷바퀴는 검은 덮개이다', () => {
    const spot = (x) => [x, AXLE + 0.105];
    expect(base.left(...spot(WHEELS[0]))).toBe('hub-front');
    expect(base.right(...spot(WHEELS[0]))).toBe('hub-front');
    expect(base.left(...spot(WHEELS[1]))).toBe('hub-rear');
  });

  it('변형마다 휠과 칠한 자리가 다르다', () => {
    const [sixth, cab, scavenger] = [SIXTH_STREET, COMBAT_CAB, SCAVENGER].map(inspect);
    for (const car of [sixth, scavenger]) {
      expect(car.surface('wheels')).toBe('steel');
      expect(car.left(WHEELS[0], AXLE + 0.255)).toBe('rims');
    }
    expect([cab.surface('wheels'), cab.surface('roof'), cab.surface('body')]).toEqual(['fin', 'roof', 'body']);
    expect([scavenger.surface('front-doors'), scavenger.surface('hood'), scavenger.surface('body')]).toEqual(['doors', 'hood', 'body']);
    expect([base.surface('front-doors'), base.surface('roof')]).toEqual(['body', 'body']);
  }, 60000);

  it('보야지는 지붕에 태양광 판 석 장과 전선 상자가 있고 뒷면이 다르다', () => {
    const voyage = inspect(VOYAGE);
    for (const [x, z] of [[0.655, 0.375], [0.135, 0.375], [0.215, -0.385]]) expect(voyage.top(x + 0.02, z + 0.02)).toBe('solar-cells');
    expect(base.top(0.155, 0.395)).toBe('roof');
    expect(voyage.top(0.7, -0.4)).toBe('roof');
    const junction = voyage.boxOf('junction-box');
    expect(junction.min.z).toBeGreaterThan(0.4);
    expect(junction.min.x).toBeGreaterThan(1.6);
    expect([voyage.back(0.74, 0), voyage.back(0.74, 0.64), voyage.back(0.74, -0.64)]).toEqual(['tail-panel', 'taillights', 'taillights']);
    // 배기관이 양쪽에 두 개씩 있다
    for (const z of [0.62, 0.5, -0.5, -0.62]) expect(voyage.back(0.195, z)).toBe('exhaust-holes');
    for (const { geometry } of voyage.parts) for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
    expect(voyage.parts.reduce((sum, { geometry }) => sum + geometry.getAttribute('position').count / 3, 0)).toBeLessThan(260000);
  }, 60000);

  it('인포서는 앞 철제 범퍼, 뒷바퀴 장갑판, 경광등, 철망을 두르고 문이 희다', () => {
    const enforcer = inspect(ENFORCER);
    expect([enforcer.surface('front-doors'), enforcer.surface('body')]).toEqual(['doors', 'body']);
    // 뒷바퀴와 뒤 옆창은 장갑판이 가리고, 앞바퀴는 드러난다
    for (const look of [enforcer.left, enforcer.right]) {
      expect([look(WHEELS[1], AXLE), look(0.63, 1.15), look(0, 0.7)]).toEqual(['armor', 'armor', 'front-doors']);
      expect(['wheels', 'wheel-marks', 'chrome']).toContain(look(WHEELS[0], AXLE));
    }
    // 왼쪽은 파랑, 오른쪽은 빨강으로 끝난다
    expect([enforcer.boxOf('siren-blue').max.z, enforcer.boxOf('siren-red').min.z].map((z) => Math.sign(z))).toEqual([1, -1]);
    expect(enforcer.boxOf('siren-blue').max.z).toBeGreaterThan(enforcer.boxOf('siren-red').max.z);
    expect([enforcer.front(0.5, 0.335), enforcer.front(0.33, 0)]).toEqual(['guard-plates', 'guard-pipes']);
    expect([enforcer.back(0.84, 0), enforcer.back(0.4, 0.36)]).toEqual(['rear-pipes', 'black']);
    expect(enforcer.boxOf('guard-plates').min.y).toBeGreaterThan(0.02);
    // 뒤 파이프와 장갑판이 겹쳐 뚫고 나오지 않는다
    expect(enforcer.left(2.15, 0.64)).toBe('armor');
    for (const { geometry } of enforcer.parts) for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
    expect(enforcer.parts.reduce((sum, { geometry }) => sum + geometry.getAttribute('position').count / 3, 0)).toBeLessThan(320000);
  }, 60000);

  it('바게스트와 데스레이스는 인포서의 장갑을 그대로 두르고 경광등과 경찰 판이 없다', () => {
    const [barghest, race] = [BARGHEST, DEATH_RACE].map(inspect);
    for (const car of [barghest, race]) {
      const names = car.parts.map(({ name }) => name);
      for (const gone of ['siren-red', 'siren-blue', 'siren-cage', 'spotlights']) expect(names).not.toContain(gone);
      expect([car.front(0.5, 0.335), car.back(0.84, 0)]).toEqual(['guard-plates', 'rear-pipes']);
      // 경찰 판이 있던 자리에 앞문이 보인다
      for (const look of [car.left, car.right]) expect([look(WHEELS[1], AXLE), look(0.63, 1.15), look(-0.7, 0.83)]).toEqual(['armor', 'armor', 'front-doors']);
      for (const { geometry } of car.parts) for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
    }
    expect([barghest.surface('wheels'), race.surface('wheels')]).toEqual(['wheel', 'steel']);
    // 바게스트는 뒷문 손잡이를 바람구멍 판이 덮고, 데스레이스는 손잡이가 드러난다
    expect([barghest.left(1.0, 0.868), race.left(1.06, 0.868)]).toEqual(['vent-plates', 'handles']);
  }, 60000);

  it('V의 헬라는 뒤 범퍼 대신 관과 전선이 묶여 있고, 왼쪽에만 소음기가 나와 있다', () => {
    const car = inspect(V);
    expect(car.boxOf('tires').min.y).toBeCloseTo(0, 2);
    // 넓은 바퀴가 차체보다 밖으로 나오고, 덧판이 그 위를 덮는다
    expect(car.boxOf('tires').max.z).toBeGreaterThan(car.boxOf('body').max.z);
    expect(car.boxOf('flares').max.z).toBeGreaterThan(0.98);
    for (const look of [car.left, car.right]) {
      for (const x of WHEELS) expect([look(x, AXLE), look(x, AXLE + 0.225), look(x, AXLE + 0.43)]).toEqual(['caps', 'wheels', 'flares']);
    }
    expect([car.left(2.3, 0.91), car.right(2.3, 0.88)]).toEqual(['muffler', 'body']);
    expect([car.back(0.72, -0.2), car.back(0.72, 0.68), car.back(0.592, -0.2), car.back(0.59, 0.55), car.back(0.325, 0.2)]).toEqual(['tail-panel', 'taillights', 'orange-tube', 'pipe', 'lime-bars']);
    const names = car.parts.map(({ name }) => name);
    for (const gone of ['chrome', 'tail-ribs', 'exhaust-holes']) expect(names).not.toContain(gone);
    for (const { geometry } of car.parts) for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
    expect(car.parts.reduce((sum, { geometry }) => sum + geometry.getAttribute('position').count / 3, 0)).toBeLessThan(285000);
  }, 60000);

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of base.parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(240000);
  });
});
