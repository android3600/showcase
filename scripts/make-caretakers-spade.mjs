// 관리인의 삽 모델 만들기: D 자 손잡이와 나무 자루, 한쪽이 부서진 삽날을 조립해 models/caretakers-spade.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:caretakers-spade 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildSpadeTextures } from './caretakers-spade-textures.mjs';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { smooth } from './texture-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 손잡이가 -X, 삽날이 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;

/** 자루의 축. 손잡이에서 삽날 쪽으로 조금 처진다 (화소) */
const axisAt = (px) => 93 + 2.1 * smooth(px, 70, 262);

const { slab, tube, screw } = createShapes(X, Y);
const tiled = (pieces) => mergeGeometries(pieces.map((g) => finish(g, 0.9)));

/** 삽날 테두리. 아래 앞쪽은 부서져 나갔다 (화소) */
export const BLADE = [
  [284.4, 69], [292, 69.1], [300, 69.5], [309, 69.9], [318, 70.6], [325, 71.8], [331, 73.6], [336, 76], [341, 79.6], [345, 83.6], [348.4, 88], [350.8, 92.6], [351.8, 97], [351.5, 101], [350, 104],
  [347.4, 105.8], [344, 106.4], [341.6, 105.7], [338.6, 106.6], [335.4, 105.8], [333, 107.3], [330.4, 106.2], [328, 106.9], [324.6, 105.7], [321.6, 106.2], [318.6, 104.4], [316.2, 105.6],
  [313.4, 104.9], [311.8, 106.6], [309.8, 105.4], [310.4, 108.2], [307.4, 109.6], [307.8, 112.4], [305.6, 113.2], [305.4, 116], [302.8, 117.4], [302.4, 120], [300.2, 122.2], [284.4, 122.4],
];

/** 삽날의 굽은 면이 앞으로 나온 정도 (화소). 가운데가 볼록하고 끝으로 갈수록 뒤로 젖는다. 자루를 끼운 목은 이 면 위로 솟는다 */
function dishAt(px, py) {
  const off = (py - 95.6) / 27;
  const ridge = 3.4 * Math.exp(-(((py - 95.2) / 5) ** 2)) * (1 - smooth(px, 308, 330)); // 목에서 이어지는 등줄기
  return -2 - 9.5 * off * off - 7 * smooth(px, 306, 356) ** 1.5 + ridge;
}

/** 잘게 나눈 판을 삽날 면을 따라 휘고 법선을 다시 구한다 */
function dished(flat) {
  const p = flat.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setZ(i, p.getZ(i) + dishAt(p.getX(i) * SCALE + 192, 96 - p.getY(i) * SCALE) / SCALE);
  flat.deleteAttribute('normal');
  flat.computeVertexNormals();
  return toCreasedNormals(flat, 1.1);
}

/** 테두리를 작은 칸으로 잘라 낸 판. 칸이 고르게 작아야 휘어도 면이 매끄럽다 */
function sheet(outline, half) {
  const step = 2.2;
  const cells = [];
  const [xs, ys] = [0, 1].map((c) => outline.map((p) => p[c]));
  /** 다각형을 축에 나란한 선으로 자른다 (Sutherland-Hodgman) */
  const cut = (points, axis, at, keepAbove) => points.flatMap((p, i) => {
    const q = points[(i + 1) % points.length];
    const inside = (v) => (keepAbove ? v[axis] >= at : v[axis] <= at);
    const cross = () => {
      const t = (at - p[axis]) / (q[axis] - p[axis]);
      const mid = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      mid[axis] = at;
      return mid;
    };
    return [...(inside(p) ? [p] : []), ...(inside(p) !== inside(q) ? [cross()] : [])];
  });
  for (let x = Math.min(...xs); x < Math.max(...xs); x += step) {
    const column = cut(cut(outline, 0, x, true), 0, x + step, false);
    for (let y = Math.min(...ys); y < Math.max(...ys) && column.length > 2; y += step) {
      const cell = cut(cut(column, 1, y, true), 1, y + step, false);
      if (cell.length > 2) cells.push(cell);
    }
  }
  const points = [];
  const at = ([px, py], z) => new THREE.Vector3(X(px), Y(py), z / SCALE);
  for (const cell of cells) {
    const flat = cell.map(([px, py]) => new THREE.Vector2(px, -py));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, [])) {
      const area = (flat[b].x - flat[a].x) * (flat[c].y - flat[a].y) - (flat[c].x - flat[a].x) * (flat[b].y - flat[a].y);
      if (Math.abs(area) < 1e-9) continue;
      const [i, j, k] = area > 0 ? [a, b, c] : [a, c, b];
      points.push(at(cell[i], half), at(cell[j], half), at(cell[k], half), at(cell[i], -half), at(cell[k], -half), at(cell[j], -half));
    }
  }
  // 옆 테두리. 위에서 시계 방향으로 도는 윤곽이다
  outline.forEach((from, i) => {
    const to = outline[(i + 1) % outline.length];
    const parts = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / step);
    for (let k = 0; k < parts; k += 1) {
      const [p, q] = [k, k + 1].map((n) => [from[0] + ((to[0] - from[0]) * n) / parts, from[1] + ((to[1] - from[1]) * n) / parts]);
      points.push(at(p, half), at(q, half), at(p, -half), at(q, half), at(q, -half), at(p, -half));
    }
  });
  return new THREE.BufferGeometry().setFromPoints(points);
}

/** 삽날. 질감 한 장을 옆모습 그대로 펴 바른다 */
export const SPREAD = { left: 282, top: 66, right: 354, bottom: 125 };
function buildBlade() {
  const g = dished(sheet(BLADE, 0.55));
  const p = g.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 1) {
    uv.set([(p.getX(i) * SCALE + 192 - SPREAD.left) / (SPREAD.right - SPREAD.left), (96 - p.getY(i) * SCALE - SPREAD.top) / (SPREAD.bottom - SPREAD.top)], i * 2);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** 발로 밟는 삽날 뒤쪽 테두리: 앞으로 접어 세웠다 */
const buildStep = () => [[68.8, 89.4], [101.4, 122.6]].map(([top, bottom]) => {
  const outline = [[283.4, top], [285.2, top], [285.2, bottom], [283.4, bottom]];
  const g = finish(sheet(outline, 1.9), 0.9);
  const uv = g.getAttribute('uv').clone();
  const bent = dished(g);
  bent.setAttribute('uv', uv);
  return bent.translate(0, 0, 0.012);
});

/** 길고 둥근 부품: 축을 따라 처지고, 질감을 한 바퀴 두른다. profile 은 [화소 x, 반지름(화소)] */
function round(profile, length) {
  const g = finish(tube(profile.map(([px, r]) => [px, r / SCALE]), 0), 0.9);
  const [p, uv, normal] = [g.getAttribute('position'), g.getAttribute('uv'), g.getAttribute('normal')];
  const angle = (i) => Math.atan2(p.getY(i), p.getZ(i)) / (2 * Math.PI);
  for (let i = 0; i < p.count; i += 1) {
    if (Math.abs(normal.getX(i)) > 0.9) continue; // 막은 면은 펴 바른 그대로 둔다
    const first = angle(i - (i % 3));
    uv.setXY(i, p.getX(i) / length, -(angle(i) - Math.round(angle(i) - first)));
  }
  for (let i = 0; i < p.count; i += 1) p.setY(i, p.getY(i) + Y(axisAt(p.getX(i) * SCALE + 192)));
  return g;
}

const straight = (left, right, from, to = from) => {
  const steps = Math.ceil((right - left) / 6);
  return Array.from({ length: steps + 1 }, (_, i) => [left + ((right - left) * i) / steps, from + ((to - from) * i) / steps]);
};

/** 나무 자루 */
const buildShaft = () => round([[86, 0], ...straight(86, 270, 4.9, 4.3), [270, 0]], 1.9);

/** 손잡이로 쥐는 짧은 나무 막대 */
function buildHandle() {
  const g = round([[80, 0], [80, 2.7], [83, 3.1], [87, 3.35], [93, 3.45], [99, 3.35], [103, 3.1], [106, 2.7], [106, 0]], 1.9);
  // 눕혀 만든 막대를 세운다
  return g.translate(-X(93), -Y(axisAt(93)), 0).rotateZ(Math.PI / 2).translate(X(38.6), Y(93), 0);
}

/** 갈라져 막대를 잡는 쇠 손잡이 틀 */
const buildFrame = () => [
  slab(smoothOutline([
    [33.6, 72.6], [34, 72.2], [36, 72], [43, 72.1], [50, 73.2], [57, 75.7], [63.5, 79.8], [69, 84.4], [73, 87.2], [77.4, 88.6], [80, 89.2], [80, 97], [77.4, 97.7], [73, 99.4], [69, 102.4], [63, 107], [56, 111],
    [49, 112.9], [42, 113.4], [35, 113.5], [32.8, 113.3], [32.4, 112.9], [33, 106], [33.8, 93],
  ], 130), 0.036, 0.016, [smoothOutline([
    [36.4, 81.4], [41.2, 80.4], [43.4, 77.8], [47, 76.9], [52, 77.3], [57.4, 79.6], [62.4, 83.4], [66.8, 87.8], [69.8, 91.6], [70.2, 93.6], [69, 96], [65.4, 100.4], [60.4, 104.6], [54.4, 107.8],
    [48.4, 109.1], [44, 108.8], [41.2, 107], [36.4, 105.8],
  ], 90)]),
];

/** 자루를 끼우는 두 쇠통: 손잡이 쪽 목과, 삽날에 붙은 긴 목 */
const buildSockets = () => [
  round([[71, 0], [71, 2.4], [73.5, 3.9], [77, 5], ...straight(80, 88.6, 5.35), [88.9, 5.75], [90, 5.75], [90.4, 5.4], [90.4, 4]], 0.9),
  round([[261.6, 4], [261.6, 5], [262.2, 5.25], [263.6, 5.25], [264, 4.95], ...straight(266, 300, 4.95, 5.1), [303.6, 5.2], [304, 5.55], [305.6, 5.55], [306, 5], [306, 0]], 0.9),
];

const buildRivets = () => [
  ...both((side) => screw(82, 93.1, side * 0.054, 0.016)),
  ...both((side) => [270, 279].map((px) => screw(px, axisAt(px), side * 0.049, 0.015))).flat(),
  ...[[290, 87], [290, 103.4]].map(([px, py]) => screw(px, py, (dishAt(px, py) + 0.9) / SCALE, 0.016)),
];

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildCaretakersSpadeParts() {
  const parts = [
    ['shaft', 'wood', buildShaft()],
    ['handle', 'pale', buildHandle()],
    ['frame', 'iron', tiled(buildFrame())],
    ['sockets', 'iron', mergeGeometries(buildSockets())],
    ['blade', 'blade', buildBlade()],
    ['step', 'iron', mergeGeometries(buildStep())],
    ['rivets', 'iron', tiled(buildRivets())],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.14, strength: 1.5 });
  return parts;
}

export async function writeCaretakersSpade(outputPath) {
  await writeModel(outputPath, 'caretakers-spade', buildCaretakersSpadeParts(), await buildSpadeTextures({ outline: BLADE, spread: SPREAD }));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/caretakers-spade.glb');
  await writeCaretakersSpade(output);
  const { size } = await stat(output);
  console.log(`models/caretakers-spade.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
