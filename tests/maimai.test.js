import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { hinge, mirror } from '../scripts/car-tools.mjs';
import { buildMaimaiParts, cabWidth, WHEELS } from '../scripts/make-maimai.mjs';

const parts = buildMaimaiParts();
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

describe('마이마이', () => {
  it('바퀴 네 개가 바닥에 닿고 차체는 떠 있다', () => {
    const tires = boxOf('tires');
    expect(tires.min.y).toBeCloseTo(0, 2);
    expect(boxOf('tub').min.y).toBeGreaterThan(0.2);
    for (const x of WHEELS) for (const look of [left, right]) expect(look(x, 0.05)).toBe('tires');
  });

  it('길이, 너비, 높이의 비율이 작은 차답다', () => {
    const size = parts.reduce((box, { name }) => box.union(boxOf(name)), new THREE.Box3()).getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(3);
    expect(size.x).toBeLessThan(3.4);
    expect(size.y / size.x).toBeGreaterThan(0.48);
    expect(size.y / size.x).toBeLessThan(0.6);
  });

  it('면이 바깥을 향하고, 양쪽 옆에서 같은 부품이 보인다', () => {
    const spots = [[-0.4, 0.8, 'body'], [1.05, 0.9, 'body'], [0.3, 0.45, 'tub'], [-1.36, 0.45, 'tub'], [-0.1, 0.6, 'black'], [0.75, 1.17, 'trim'], [0, 0.185, 'tubes']];
    for (const [x, y, name] of spots) expect([x, y, left(x, y), right(x, y)]).toEqual([x, y, name, name]);
  });

  it('창으로 안쪽 의자가 보이고, 앞뒤와 위는 막혀 있다', () => {
    expect(left(0.4, 1.2)).toBe('seats');
    expect(seen([-3, 0.76, 0], [1, 0, 0])).toBe('body');
    expect(seen([3, 0.8, 0], [-1, 0, 0])).toBe('body');
    expect(seen([0.13, 3, 0], [0, -1, 0])).toBe('body');
  });

  it('정비구는 왼쪽에만 열려 있다', () => {
    expect(['motor', 'motor-case', 'wires']).toContain(left(-0.99, 0.856));
    expect(right(-0.99, 0.856)).toBe('body');
  });

  it('지붕으로 갈수록, 앞뒤 끝으로 갈수록 좁다', () => {
    expect(cabWidth(0.4, 1.6)).toBeLessThan(cabWidth(0.4, 0.8) - 0.1);
    for (const x of [-1.4, 1.4]) expect(cabWidth(x, 0.8)).toBeLessThan(cabWidth(0, 0.8) - 0.1);
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(200000);
  });
});

describe('차체 도구', () => {
  it('꺾임은 이어지고, 멀리서는 원래 값과 같다', () => {
    expect(hinge(-1)).toBe(0);
    expect(hinge(1)).toBe(1);
    expect(hinge(0.03, 0.03)).toBeCloseTo(0.03);
  });

  it('짝은 z 만 뒤집히고 면은 여전히 바깥을 향한다', () => {
    const g = mirror(new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 2));
    const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
    const [triangle, face] = [new THREE.Triangle(), new THREE.Vector3()];
    for (let i = 0; i < p.count; i += 3) {
      triangle.setFromAttributeAndIndices(p, i, i + 1, i + 2).getNormal(face);
      expect(face.dot(new THREE.Vector3().fromBufferAttribute(n, i))).toBeCloseTo(1);
    }
    expect(p.getZ(0)).toBeLessThan(-1);
  });
});
