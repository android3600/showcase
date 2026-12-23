import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import * as cleaver from '../scripts/make-butchers-cleaver.mjs';
import * as kukri from '../scripts/make-kukri.mjs';
import * as machete from '../scripts/make-machete.mjs';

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
  { title: '마체테', module: machete, parts: machete.buildMacheteParts(), frame: [32.4, 352, 72.2, 121], holes: [[80, 98], [240, 83]],
    spots: [[70, 84], [96, 85], [80, 111], [160, 88], [160, 79], [240, 95], [320, 80]], names: ['grip', 'notch', 'frame', 'blade', 'blade', 'blade', 'blade'], thin: [[230, 95.5], [230, 100.6]] },
  { title: '쿠크리', module: kukri, parts: kukri.buildKukriParts(), frame: [32.2, 351.6, 69.8, 125.3], holes: [[80, 100], [124.4, 98]],
    spots: [[45, 88], [80, 84], [117, 104], [140, 95], [220, 80], [280, 120], [340, 98]], names: ['grip', 'grip', 'grip', 'blade', 'blade', 'blade', 'blade'], thin: [[230, 100], [230, 114]] },
  { title: '도살자의 클리버', module: cleaver, parts: cleaver.buildCleaverParts(), frame: [33, 351.4, 42.1, 150.1], holes: [cleaver.HOLES.blade.slice(0, 2), cleaver.HOLES.grip.slice(0, 2)],
    spots: [[42, 60], [90, 65], [125, 64], [140, 60], [157, 60], [200, 100], [340, 130], [250, 146]], names: ['inlays', 'grip', 'inlays', 'ferrule', 'bolster', 'blade', 'blade', 'blade'], thin: [[250, 142], [250, 149.6]] },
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

  it('칼날은 날 끝으로 갈수록 얇다', () => {
    const [body, edge] = thin.map(([px, py]) => touch(px, py).height);
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(body * 0.5);
  });

  it('값이 정상이고 칼날 질감이 그림 밖으로 나가지 않으며 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    const uv = parts.find(({ name }) => name === 'blade').geometry.getAttribute('uv').array;
    expect(uv.every((v) => v >= 0 && v <= 1)).toBe(true);
    expect(triangles).toBeLessThan(100000);
  });
});
