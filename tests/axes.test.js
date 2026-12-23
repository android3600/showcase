import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import * as agaou from '../scripts/make-agaou.mjs';
import * as claw from '../scripts/make-claw.mjs';
import * as tomahawk from '../scripts/make-tomahawk.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

function inspect({ X, Y }, parts) {
  const meshes = parts.map(({ name, geometry }) => ({ name, mesh: new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()) }));
  const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
  /** 옆에서 본 화소 자리에서 처음 닿는 부품과 그 높이. side 가 -1 이면 반대쪽에서 본다 */
  const touch = (px, py, side = 1) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2 * side), new THREE.Vector3(0, 0, -side));
    const hits = meshes.flatMap(({ name, mesh }) => ray.intersectObject(mesh).map(({ distance }) => ({ name, height: 2 - distance })));
    return hits.sort((a, b) => b.height - a.height)[0];
  };
  return { whole, touch, seen: (px, py, side) => touch(px, py, side)?.name };
}

const MODELS = [
  { title: '클로', module: claw, parts: claw.buildClawParts(), frame: [31.9, 351.2, 55.5, 136.4], holes: [[260, 94], [170, 112]],
    spots: [[50, 100], [60, 107], [110, 99], [117.2, 89], [180, 102], [280, 74], [340, 95], [250, 108], [240, 124], [345, 130]],
    names: ['web', 'frame', 'web', 'rivets', 'web', 'web', 'frame', 'frame', 'edge', 'edge'], thin: [[250, 120], [250, 132]] },
  { title: '토마호크', module: tomahawk, parts: tomahawk.buildTomahawkParts(), frame: [38.8, 358.4, 47.5, 154.5], holes: [[335, 80], [321.6, 52], [353.9, 51.8], [250, 100]],
    spots: [[100, 80], [153.6, 68.2], [203, 98], [248, 55], [312.6, 75], [318, 110], [330, 145], [355.5, 100], [296, 124], [349, 60]],
    names: ['grip', 'screws', 'tang', 'switch', 'rim', 'head', 'edges', 'edges', 'edges', 'head'], thin: [[330, 134], [330, 153]] },
  { title: '아가우', module: tomahawk, parts: agaou.buildAgaouParts(), frame: [38.8, 362, 9.5, 154.5], holes: [[250, 105], [100, 60]],
    spots: [[100, 80], [270, 32], [306, 28], [330, 150], [240, 45]].map(([px, py]) => [px, py]),
    names: ['grip', 'pack', 'pack-cap', 'edges', 'pack'], thin: [[330, 134], [330, 153]] },
];

describe.each(MODELS)('$title', ({ module, parts, frame, holes, spots, names, thin }) => {
  const { whole, touch, seen } = inspect(module, parts);

  it('그림에서 잰 테두리와 맞는다', () => {
    const [left, right, top, bottom] = frame;
    expect(whole.min.x).toBeCloseTo(module.X(left), 1);
    expect(whole.max.x).toBeCloseTo(module.X(right), 1);
    expect(whole.max.y).toBeCloseTo(module.Y(top), 1);
    expect(whole.min.y).toBeCloseTo(module.Y(bottom), 1);
  });

  it('뚫린 자리로 뒤가 보인다', () => {
    for (const [px, py] of holes) expect(seen(px, py)).toBeUndefined();
  });

  it('면이 바깥을 향하고 양쪽 옆모습이 같다', () => {
    for (const side of [1, -1]) expect(spots.map(([px, py]) => seen(px, py, side))).toEqual(names);
  });

  it('날은 끝으로 갈수록 얇다', () => {
    const [body, edge] = thin.map(([px, py]) => touch(px, py).height);
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(body * 0.5);
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(150000);
  });
});

it('머리와 깎은 날 사이에 틈이 없다', () => {
  const { seen } = inspect(tomahawk, MODELS[1].parts);
  const lines = Object.values(tomahawk.CREASE).flatMap((line) => line.slice(1).map(([x, y], i) => [(x + line[i][0]) / 2, (y + line[i][1]) / 2]));
  for (const [px, py] of lines) for (const shift of [-0.6, -0.3, 0, 0.3, 0.6]) expect(seen(px + shift, py + shift)).toBeDefined();
});

it('감은 줄은 앞뒤로 이어지고 머리 양쪽에 있다', () => {
  const box = boxOf(MODELS[2].parts.find(({ name }) => name === 'cords').geometry);
  expect(box.max.z).toBeGreaterThan(0.06);
  expect(box.min.z).toBeLessThan(-0.06);
});
