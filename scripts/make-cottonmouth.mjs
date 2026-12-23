// 코튼마우스 모델 만들기: 나무 지팡이에 배터리와 전선, 고무손을 묶은 급조 무기를 models/cottonmouth.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:cottonmouth 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createSweep, lengthOf, stationsAlong } from './bar-tools.mjs';
import { buildCottonmouthTextures } from './cottonmouth-textures.mjs';
import { createShapes, finish, shade, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 전극이 -X, 손잡이가 +X, 위가 +Y
const SCALE = 100;
const AXIS = 79.2; // 지팡이의 축 (화소 y)
const POLE = 3.7; // 지팡이의 반지름 (화소)
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (AXIS - py) / SCALE;
const { slab, tube } = createShapes(X, Y);
const sweep = createSweep(X, Y);
const TILE = 0.5; // 질감 한 장이 덮는 길이

/** 둥근 막대. path 는 [화소 x, 화소 y, 반지름, 좌우 너비 절반(생략하면 원)] */
function rod(path) {
  const stations = stationsAlong(path.map(([px, py, r]) => [px, py, r, r, 0])).map((station) => ({ ...station, round: 1 }));
  return sweep(stations, lengthOf(stations));
}

/** 점을 잇는 전선. 점은 [화소 x, 화소 y, 화소 z] */
function cable(points, radius, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map(([px, py, z]) => new THREE.Vector3(X(px), Y(py), z / SCALE)), closed, 'centripetal');
  const steps = Math.max(12, Math.ceil(curve.getLength() / 0.018));
  const g = new THREE.TubeGeometry(curve, steps, radius / SCALE, 8, closed).toNonIndexed();
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, (uv.getX(i) * curve.getLength()) / TILE);
  return g;
}

/** 축과 나란한 통. 축의 높이(화소 y)와 [화소 x, 반지름] 목록 */
const barrel = (py, profile) => finish(tube(profile.map(([px, r]) => [px, r / SCALE]), Y(py)), TILE);
/** 옆으로 누운 통: 한가운데(화소)와 반지름, 좌우로 나온 길이 */
const peg = (px, py, radius, from, to) => finish(
  new THREE.CylinderGeometry(radius / SCALE, radius / SCALE, (to - from) / SCALE, 28).rotateX(Math.PI / 2).translate(X(px), Y(py), (from + to) / 2 / SCALE), TILE);

const buildPole = () => rod([[50, AXIS, POLE - 0.5], [56, AXIS, POLE - 0.1], [90, AXIS - 0.1, POLE], [150, AXIS, POLE + 0.05], [220, AXIS + 0.1, POLE], [290, AXIS, POLE], [330, AXIS, POLE], [341, AXIS - 0.2, POLE - 0.2]]);

/** 갈라진 나무 손잡이: 위로 부러진 가지와 아래로 가늘어지는 자루 */
function buildCrook() {
  const branch = [[333.6, 74], [338.6, 70.2], [341.2, 65.8], [341, 61.6], [343.4, 62], [346.2, 61.5], [346.1, 70.8], [342.6, 78.6], [340.2, 82.4], [334, 82.6]];
  const shank = [[339.4, 80], [342.4, 76.6], [344.8, 73.9], [351.7, 79.4], [351.9, 116], [350.5, 112.6], [349.2, 100], [347.7, 88], [344.6, 83.4]];
  return mergeGeometries([[branch, 0.036], [shank, 0.034]].map(([outline, half]) => {
    const g = finish(slab(outline, half, 0.014), TILE);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getY(i), uv.getX(i)); // 나뭇결이 아래로 흐른다
    return g;
  }));
}

/** 지팡이에 비스듬히 묶은 배터리의 부분들. 옆에서 본 모서리(화소)와 두께 절반 */
const PACK = 0.098;
const buildPack = () => finish(slab([[312.6, 64.6], [329, 64.6], [335, 86], [317.4, 87]], PACK, 0.014), TILE);
const buildPackBack = () => finish(slab([[308.6, 67.4], [310.4, 63.4], [313.4, 62.6], [318.4, 82], [313, 82.6]], PACK + 0.004, 0.01), TILE);
const buildPackCap = () => finish(slab([[328.6, 64.8], [331.8, 65], [336.2, 84], [334, 86], [332.6, 85.6]], PACK + 0.004, 0.01), TILE);

/** 배터리 아래에 매단 받침과 꼭지 */
const buildBracket = () => mergeGeometries([
  finish(slab([[302.4, 82], [310, 81.4], [318.6, 82.4], [318, 87.6], [311, 87.8], [308, 85], [302.4, 85]], 0.05, 0.01), TILE),
  ...[[298.8, 86.4, 3.7], [306.6, 87.4, 4.1]].map(([px, py, r]) => peg(px, py, r, -6.4, 6.4)),
]);
const buildStuds = () => mergeGeometries([
  ...[[298.8, 86.4, 2.3], [306.6, 87.4, 2.6]].map(([px, py, r]) => peg(px, py, r, -7.2, 7.2)),
  peg(315.8, 88, 2.1, -3.6, 3.6),
  ...[73.2, 85.2].map((py) => barrel(py, [[36.7, 0], [36.7, 1.5], [37.2, 2.1], [41.2, 2.1], [41.2, 0]])),
]);

/** 지팡이 끝의 전지 두 개와 그 사이의 전극 */
const CELLS = [73.2, 85.2];
const buildCells = () => mergeGeometries([
  ...CELLS.map((py) => barrel(py, [[41, 0], [41, 2.6], [41.6, 3.1], [51, 3.1], [51, 0]])),
  ...[43.4, 48.6].map((px) => finish(slab([[px - 1.2, 74.4], [px + 1.2, 74.4], [px + 1.2, 84], [px - 1.2, 84]], 0.046, 0.006), TILE)),
]);
const buildCaps = () => mergeGeometries(CELLS.map((py) => barrel(py, [[50.8, 0], [50.8, 2.9], [51.3, 3.3], [55.6, 3.3], [56.1, 2.8], [56.1, 0]])));
const buildProbe = () => mergeGeometries([
  barrel(AXIS, [[31.8, 0], [31.8, 2.2], [32.5, 3], [33.4, 3.4], [43, 3.4], [43.4, 2.8], [52, 2.8], [52, 0]]),
  ...CELLS.map((py) => barrel(py, [[38.9, 0], [38.9, 2.4], [39.7, 2.4], [39.7, 0]])),
]);

const TIES = [64, 101, 148, 193, 281];
/** 둘레를 도는 길. tilt 는 앞뒤로 기운 정도 (화소) */
const hoop = (px, radius, tilt = 0.8) => Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * 2 * Math.PI;
  return [px + tilt * Math.sin(angle), AXIS - radius * Math.sin(angle), radius * Math.cos(angle)];
});

/** 배터리를 비스듬히 감은 끈. 네 점은 앞면 위, 앞면 아래, 뒷면 아래, 뒷면 위 */
function strap(top, bottom, backBottom, backTop) {
  const [z, up, down] = [PACK * SCALE + 0.4, 64.1, 87.3];
  return cable([[top, up + 1, z], [bottom, down - 1.4, z], [bottom, down, z - 1.2], [backBottom, down, 1.2 - z], [backBottom, down - 1.4, -z],
    [backTop, up + 1, -z], [backTop, up, 1.2 - z], [top, up, z - 1.2]], 0.42, true);
}

/** 검은 전선과 묶은 끈 */
const buildWires = () => mergeGeometries([
  cable([[55.6, 73.4, 0], [58, 74, 0.4], [60.6, 75.2, 0.3], [65, 75, 0], [72, 71.4, 0.8], [80, 69.2, 1.2], [90, 70.6, 0.8], [101, 75, 0], [111, 73.4, -0.8], [122, 72.6, -1.2],
    [136, 74.4, -0.6], [148, 75, 0], [160, 73.2, 0.8], [172, 72.8, 1], [184, 74.2, 0.5], [193, 75, 0], [215, 75.2, 0.8], [238, 74.6, 1.2], [256, 73.8, 1], [270, 74.4, 0.4],
    [281, 75, 0], [287, 73, 1.6], [294, 72.2, 3], [299, 74.6, 4.6], [304, 79, 5.4], [309, 82.4, 4.8]], 0.5),
  ...TIES.flatMap((px) => [cable(hoop(px, POLE + 0.35), 0.62, true), cable([[px + 0.4, AXIS - POLE, 0.4], [px - 0.6, 73.6, 0.8], [px - 1.4, 72.2, 0.6]], 0.45)]),
  cable([[312.6, 63.4, 3], [309, 62, 3.6], [304, 62.8, 4], [300, 66, 4], [301.6, 69, 4], [305, 70.2, 4], [310, 70.4, 4]], 0.55),
  cable([[313.6, 65, -2], [316, 62, -1.6], [317.6, 61.4, -1], [319.6, 63, -0.4], [321, 65.2, 0]], 0.5),
  strap(318.4, 330.6, 326, 322), strap(326.6, 319.6, 328, 317), strap(323, 328.4, 320.6, 326),
]);

/** 드러난 구리선 */
const buildCopper = () => mergeGeometries([
  cable([[55.8, 72, 1.4], [58, 73.4, 2], [60.4, 76, 2.4], [62, 77.8, 3.2]], 0.32),
  cable([[55.8, 86, 1.4], [58, 85.2, 2], [60.4, 82.6, 2.4], [62, 80.6, 3.4]], 0.32),
  cable([[105, 75.4, 1], [112, 73.6, 1.4], [122, 73.2, 1.8], [134, 75, 1.4], [148, 75.4, 1]], 0.3),
  cable([[281, 75.4, 1], [288, 73.6, 2.2], [293, 73, 3.6], [297, 75.4, 4.6], [302, 79.6, 5.2], [306, 83, 4.8]], 0.3),
]);

/** 지팡이를 휘감고 배터리를 지나 손잡이 아래로 늘어진 붉은 관 */
function buildHose() {
  const wound = Array.from({ length: 19 }, (_, i) => {
    const angle = -Math.PI / 2 + (i / 18) * 2.6 * Math.PI;
    const radius = POLE + 0.7;
    return [282 + i * 1.65, AXIS - radius * Math.sin(angle), radius * Math.cos(angle)];
  });
  return mergeGeometries([
    cable([...wound, [316, AXIS, 4]], 0.75),
    rod([[331, 82.4, 1.5], [336, 82.6, 1.5], [341, 84.2, 1.5], [344.4, 87.4, 1.5], [345.9, 92, 1.5], [346.4, 100, 1.45], [346.8, 108, 1.4], [346.4, 112, 1.6]]),
  ]);
}

/** 관 끝에 달린 작은 고무손. 손끝이 왼쪽 아래를 향한다 */
function buildHand() {
  const shift = (g, z) => g.translate(0, 0, z / SCALE);
  const palm = rod([[346.9, 107.6, 1.5], [346.4, 110, 1.9], [345.6, 112.6, 2.7], [344.8, 115.6, 3], [344.2, 118.4, 2.7], [343.8, 120.4, 1.9]]).scale(1, 1, 1.35);
  const finger = (z, dx, dy, reach) => shift(rod([[345, 114.6, 1.3], [344.2 + dx * 0.4, 119, 1.35], [343 + dx, 119 + reach * 0.42, 1.3], [341.4 + dx * 1.2, 119 + reach * 0.76, 1.15], [339.8 + dx * 1.3, 119 + reach + dy, 0.95], [339.4 + dx * 1.3, 119.6 + reach + dy, 0.5]]), z);
  const thumb = shift(rod([[343.6, 111.8, 1.5], [340.8, 114.6, 1.5], [338.2, 118.4, 1.4], [336.4, 122.4, 1.25], [335.7, 125.8, 1], [335.6, 126.6, 0.5]]), 1.6);
  return mergeGeometries([palm, thumb, finger(3.1, 0.4, 0, 9.6), finger(1.1, 0.8, 0, 12), finger(-1.1, 2, 0, 11.2), finger(-3.1, 4.2, -0.6, 7.6)]);
}

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildCottonmouthParts() {
  const parts = [
    ['pole', 'pole', buildPole()],
    ['crook', 'wood', buildCrook()],
    ['pack', 'casing', buildPack()],
    ['pack-back', 'black', buildPackBack()],
    ['pack-cap', 'steel', buildPackCap()],
    ['bracket', 'casing', buildBracket()],
    ['studs', 'steel', buildStuds()],
    ['cells', 'casing', buildCells()],
    ['caps', 'ceramic', buildCaps()],
    ['probe', 'violet', buildProbe()],
    ['wires', 'black', buildWires()],
    ['copper', 'copper', buildCopper()],
    ['hose', 'hose', buildHose()],
    ['hand', 'flesh', buildHand()],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.12, strength: 1.5 });
  return parts;
}

export async function writeCottonmouth(outputPath) {
  await writeModel(outputPath, 'cottonmouth', buildCottonmouthParts(), await buildCottonmouthTextures());
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/cottonmouth.glb');
  await writeCottonmouth(output);
  const { size } = await stat(output);
  console.log(`models/cottonmouth.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
