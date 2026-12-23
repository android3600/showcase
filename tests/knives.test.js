import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import config from '../models/config.json';
import { grow } from '../scripts/knife-tools.mjs';
import * as chefs from '../scripts/make-chefs-knife.mjs';
import * as fang from '../scripts/make-fang.mjs';
import * as gwynbleidd from '../scripts/make-gwynbleidd.mjs';
import * as kaiken from '../scripts/make-kaiken.mjs';
import * as knife from '../scripts/make-knife.mjs';
import * as neurotoxin from '../scripts/make-neurotoxin-knife.mjs';
import * as punk from '../scripts/make-punk-knife.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

function inspect({ X, Y }, parts) {
  const solid = parts.filter(({ name }) => name !== 'decals');
  const meshes = solid.map(({ name, geometry }) => ({ name, mesh: new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()) }));
  const whole = solid.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
  /** 옆에서 본 화소 자리에서 처음 닿는 부품과 그 높이. side 가 -1 이면 반대쪽에서 본다 */
  const touch = (px, py, side = 1) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2 * side), new THREE.Vector3(0, 0, -side));
    const hits = meshes.flatMap(({ name, mesh }) => ray.intersectObject(mesh).map(({ distance }) => ({ name, height: 2 - distance })));
    return hits.sort((a, b) => b.height - a.height)[0];
  };
  return { whole, touch };
}

// frame 은 그림에서 잰 테두리 [왼쪽, 오른쪽, 위, 아래], spots 는 [화소 x, 화소 y, 보여야 하는 부품], thin 은 날 안쪽과 날 끝
const MODELS = [
  { title: '나이프', module: knife, parts: knife.buildKnifeParts(), frame: [40.1, 359.8, 74, 127], holes: [[120, 88.4], [164.6, 88.4], [220, 88.4], [48.5, 95]],
    spots: [[100, 80, 'grip'], [160, 79, 'bolster'], [168, 120, 'blade'], [220, 78, 'blade'], [220, 105, 'blade'], [340, 85, 'blade']], thin: [[250, 95], [250, 117]] },
  { title: '펑크 나이프', module: punk, parts: punk.buildPunkKnifeParts(), frame: [32, 351.7, 66, 127], holes: [[40, 83.4], [150, 115], [204, 116]],
    spots: [[36, 92, 'core'], [90, 85, 'grip'], [96, 92, 'core'], [158, 120, 'guard'], [200, 89, 'vial'], [224, 89, 'cap'], [260, 90, 'blade'], [330, 92, 'blade']], thin: [[260, 101], [260, 116.4]] },
  { title: '뉴로톡신 나이프', module: neurotoxin, parts: neurotoxin.buildNeurotoxinParts(), frame: [32.1, 351.8, 65.6, 128], holes: [[43.5, 94.3], [70, 95], [98, 92], [122, 95]],
    spots: [[50, 86, 'frame'], [168, 122, 'frame'], [200, 93, 'vial'], [240, 93, 'nozzle'], [270, 93, 'frame'], [230, 74, 'blade'], [230, 110, 'blade'], [335, 95, 'blade']], thin: [[240, 105], [240, 118]] },
  { title: '카이켄', module: kaiken, parts: kaiken.buildKaikenParts(), frame: [90, 410, 119, 181.4], holes: [[205, 125], [300, 128]],
    spots: [[95, 150, 'pommel'], [160, 150, 'wrap'], [215, 125, 'guard'], [228, 150, 'habaki'], [300, 138, 'blade'], [395, 140, 'blade']], thin: [[300, 146], [300, 161]] },
  { title: '셰프스 나이프', module: chefs, parts: chefs.buildChefsKnifeParts(), frame: [32, 352, 71.3, 120.9], holes: [[220, 78], [100, 110]],
    spots: [[80, 86, 'grip'], [53, 86.4, 'rivets'], [122, 80, 'bolster'], [135, 86, 'band'], [160, 90, 'blade'], [300, 90, 'blade'], [340, 90, 'blade']], thin: [[250, 106], [250, 116]] },
  { title: '팽', module: fang, parts: fang.buildFangParts(), frame: [40, 359.7, 87.2, 112], holes: [[60, 93], [100, 105]],
    spots: [[86, 99.8, 'bead'], [140, 100, 'wood'], [175, 100, 'bone'], [198, 100, 'horn'], [230, 107, 'blade'], [340, 95, 'blade']], thin: [[250, 100], [250, 109.6]] },
  { title: '그윈블리드', module: gwynbleidd, parts: gwynbleidd.buildGwynbleiddParts(), frame: [40, 359.4, 73.4, 126.8], holes: [[135, 92], [135, 108]],
    spots: [[45, 100, 'pommel'], [105, 100, 'grip'], [125.5, 100, 'block'], [140, 79, 'branches'], [140, 121, 'branches'], [200, 97, 'blade'], [340, 101, 'blade']], thin: [[250, 101.4], [250, 104.1]] },
];

describe.each(MODELS)('$title', ({ module, parts, frame, holes, spots, thin }) => {
  const { whole, touch } = inspect(module, parts);

  it('그림에서 잰 테두리와 맞는다', () => {
    const [left, right, top, bottom] = frame;
    expect(whole.min.x).toBeCloseTo(module.X(left), 1);
    expect(whole.max.x).toBeCloseTo(module.X(right), 1);
    expect(whole.max.y).toBeCloseTo(module.Y(top), 1);
    expect(whole.min.y).toBeCloseTo(module.Y(bottom), 1);
  });

  it('뚫린 자리로 뒤가 보인다', () => {
    for (const [px, py] of holes) expect(touch(px, py)).toBeUndefined();
  });

  it('면이 바깥을 향하고 양쪽 옆모습이 같다', () => {
    // 팽의 칼날은 앞뒤 모양이 달라 부품 이름만 다르다
    for (const side of [1, -1]) expect(spots.map(([px, py]) => touch(px, py, side)?.name.replace('-back', ''))).toEqual(spots.map(([, , name]) => name));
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
    expect(triangles).toBeLessThan(120000);
  });
});

it('팽은 앞면만 거칠게 파였다', () => {
  const { touch } = inspect(fang, fang.buildFangParts());
  const [front, back] = [1, -1].map((side) => Array.from({ length: 30 }, (_, i) => touch(230 + i * 2.5, 97, side).height));
  const spread = (list) => Math.max(...list) - Math.min(...list);
  expect(Math.min(...front)).toBeLessThan(Math.min(...back));
  expect(spread(front)).toBeGreaterThan(spread(back) * 3);
});

it('구멍은 어느 방향으로 그려도 바깥으로 넓어진다', () => {
  const square = [[0, 0], [4, 0], [4, 4], [0, 4]];
  for (const outline of [square, [...square].reverse()]) {
    const xs = grow(outline, 1).map(([x]) => x);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([-1, 5]);
  }
});

it('열한 자루가 모두 근접무기로 적혀 있다', () => {
  for (const id of ['gwynbleidd', 'knife', 'stinger', 'punk-knife', 'headhunter', 'neurotoxin-knife', 'blue-fang', 'kaiken', 'nehan', 'chefs-knife', 'fang']) {
    expect(config[id]).toMatchObject({ category: '근접무기', game: '사이버펑크 2077' });
  }
});
