import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import * as unicorn from '../scripts/make-black-unicorn.mjs';
import * as byakko from '../scripts/make-byakko.mjs';
import * as errata from '../scripts/make-errata.mjs';
import * as jinchu from '../scripts/make-jinchu-maru.mjs';
import * as katana from '../scripts/make-katana.mjs';
import * as satori from '../scripts/make-satori.mjs';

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

// frame 은 그림에서 잰 [왼쪽, 오른쪽, 위, 아래], spots 는 옆에서 보이는 부품, holes 는 뒤가 보이는 자리
const MODELS = [
  { title: '카타나', module: katana, parts: katana.buildKatanaParts(), frame: [32, 352, 80, 111], holes: [],
    spots: [[90, 98, 'handle'], [60, 95, 'plates'], [69.8, 98, 'slots'], [111, 89, 'guard'], [115, 98, 'collar'], [200, 95, 'blade'], [340, 85, 'blade']] },
  { title: '검은 유니콘', module: unicorn, parts: unicorn.buildUnicornParts(), frame: [32, 352, 81.4, 109.4], holes: [[36.6, 95]],
    spots: [[42, 97, 'head'], [65, 97, 'grip'], [80.4, 97.6, 'studs'], [98, 97, 'grip'], [114.2, 89, 'guard'], [114.2, 98, 'boss'], [119, 98, 'collar'], [200, 96, 'blade']] },
  { title: '사토리', module: satori, parts: satori.buildSatoriParts(), frame: [32, 352, 82.5, 108.9], holes: [],
    spots: [[34, 98, 'pommel'], [70, 98, 'grip'], [110.4, 90, 'guard'], [116, 98, 'collar'], [200, 97, 'blade']] },
  { title: '진추-마루', module: jinchu, parts: jinchu.buildJinchuParts(), frame: [32.2, 352, 78, 114], holes: [[46, 100.4], [54, 100.4]],
    spots: [[46, 96.5, 'pommel'], [80, 98, 'grip'], [80, 104.6, 'grip'], [116.8, 82, 'guard'], [116.8, 110, 'guard'], [200, 99, 'blade']] },
  { title: '뱍코', module: byakko, parts: byakko.buildByakkoParts(), frame: [32, 352, 80.7, 111.9], holes: [],
    spots: [[38, 105, 'pommel'], [80, 106, 'grip'], [115, 106.2, 'crest'], [123, 103, 'band'], [129, 105, 'collar'], [150, 103, 'collar'], [146, 108.6, 'blade'], [240, 101, 'blade']] },
  { title: '에라타', module: errata, parts: errata.buildErrataParts(), frame: [40.2, 359.8, 82, 117.2], holes: [[80, 99.2], [102, 100], [114, 100], [168, 99], [230, 98], [320, 91.9]],
    spots: [[53, 100, 'plates'], [86, 96.9, 'plates'], [90, 95.5, 'frame'], [131, 102, 'brace'], [150, 97, 'block'], [230, 95, 'spine'], [230, 100.2, 'blade'], [355, 84.5, 'blade']] },
];

describe.each(MODELS)('$title', ({ module, parts, frame, holes, spots }) => {
  const { whole, touch, seen } = inspect(module, parts);

  it('그림에서 잰 테두리와 맞는다', () => {
    const [left, right, top, bottom] = frame;
    expect(Math.abs(whole.min.x - module.X(left))).toBeLessThan(0.012);
    expect(Math.abs(whole.max.x - module.X(right))).toBeLessThan(0.012);
    expect(Math.abs(whole.max.y - module.Y(top))).toBeLessThan(0.012);
    expect(Math.abs(whole.min.y - module.Y(bottom))).toBeLessThan(0.012);
  });

  it('뚫린 자리로 뒤가 보인다', () => {
    for (const [px, py] of holes) expect(seen(px, py), `${px}, ${py}`).toBeUndefined();
  });

  it('면이 바깥을 향하고 양쪽 옆모습이 같다', () => {
    for (const side of [1, -1]) for (const [px, py, name] of spots) expect(seen(px, py, side), `${px}, ${py}, ${side}`).toBe(name);
  });

  it('칼날은 날 끝으로 갈수록 얇고, 등보다 날이 아래에 있다', () => {
    const { top, edge } = module.LINES;
    for (const px of [190, 240, 300, 330]) {
      expect(edge(px)).toBeGreaterThan(top(px));
      const [body, keen] = [0.4, 0.95].map((t) => touch(px, top(px) + t * (edge(px) - top(px))).height);
      expect(keen).toBeGreaterThan(0);
      expect(keen).toBeLessThan(body * 0.5);
    }
  });

  it('칼날의 앞면과 뒷면이 질감을 반씩 나눠 쓴다', () => {
    const { geometry } = parts.find(({ name }) => name === 'blade');
    const [p, normal, uv] = ['position', 'normal', 'uv'].map((key) => geometry.getAttribute(key));
    expect(uv.array.every((v) => v >= 0 && v <= 1)).toBe(true);
    for (let i = 0; i < p.count; i += 1) {
      if (normal.getZ(i) > 0.8) expect(uv.getY(i)).toBeLessThanOrEqual(0.5);
      if (normal.getZ(i) < -0.8) expect(uv.getY(i)).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});

it('스칼펠과 쓰메토기는 제조사 이름 대신 붉은 글자 자리를 쓴다', () => {
  const marks = (mark) => katana.buildKatanaParts({ mark }).find(({ name }) => name === 'marks').geometry.getAttribute('uv').array;
  expect(Math.max(...marks('maker').filter((_, i) => i % 2))).toBeLessThan(Math.min(...marks('seal').filter((_, i) => i % 2)));
});
