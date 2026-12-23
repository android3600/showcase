// 버짓 암즈 카니지 모델 만들기: 도형을 조립해 models/carnage.glb 로 내보낸다
// 나무위키의 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:carnage 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildCarnageTextures, DECALS } from './carnage-textures.mjs';
import { loft as plainLoft, rect, stroke } from './make-shigure.mjs';
import { both, createShapes, decalPlane, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const AXIS = 75; // 총열
const TUBE = 91.6; // 총열 밑 탄창 통
export const BARREL_Y = Y(AXIS);
const BORE = 0.047;
const FRAME = 0.066; // 개머리 두께의 절반
const RECEIVER = 0.086; // 기관부
const HOOD = 0.1; // 총열 덮개
const PUMP = 0.102; // 앞뒤로 당기는 손잡이

const { slab: plainSlab, screw, ring, tube, pipe, plug, trigger } = createShapes(X, Y);
const loft = (stations) => plainLoft(stations, [X, Y]);
const sides = (make) => both((side) => make(side)).flat();
/** 넓이의 부호로 도는 방향을 안다 */
const turn = (points) => points.reduce((sum, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length];
  return sum + x * ny - nx * y;
}, 0) > 0;
/** 구멍의 모서리가 바르게 깎이도록 구멍을 윤곽과 반대로 돌린다 */
const slab = (outline, half, bevel, holes = []) =>
  plainSlab(outline, half, bevel, holes.map((hole) => (turn(hole) === turn(outline) ? [...hole].reverse() : hole)));
/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.014, bevel = 0.002, holes = []) =>
  sides((side) => [slab(outline, thickness / 2, bevel, holes).translate(0, 0, side * (z - thickness / 2))]);
const circle = (px, py, radius, count = 20) =>
  Array.from({ length: count }, (_, i) => [px + radius * Math.cos((i / count) * 2 * Math.PI), py + radius * Math.sin((i / count) * 2 * Math.PI)]);
const wire = (points, radius) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([px, py, z = 0]) => new THREE.Vector3(X(px), Y(py), z))), 60, radius, 12);

/** 개머리와 손잡이가 한 덩어리인 고리 모양 틀 */
const STOCK_HOLE = [[63.4, 101], [64.4, 98.2], [66.6, 96.4], [69.6, 95.8], [131, 95.8], [134.6, 96.8], [136.6, 99.4], [136.4, 102], [132.6, 108], [130.4, 114], [128.4, 118], [125, 119.6], [66, 112.4], [63.4, 110.4]];
const buildStock = () => [
  slab([[41.8, 92], [42.6, 86.4], [45, 82.6], [49, 79.6], [55, 76.8], [62, 74.6], [70, 73.4], [78, 73], [103.6, 73], [106, 76.4], [108.8, 85.6], [149, 85.8], [151, 86.8],
    [155, 90.6], [178, 90.6], [178, 95.6], [153, 95.6], [152.4, 103.6], [150.2, 105.4], [147.4, 109.6], [142.2, 122], [141.6, 131.4], [129, 131.2], [104, 128.4], [47.6, 121.8], [43.8, 119.6], [42, 115]],
  FRAME, 0.019, [STOCK_HOLE]),
];
const buildStockTrim = () => [
  ...plate(rect(48.4, 106.8, 62.6, 109), FRAME + 0.002),
];
/** 칠한 틀에 박힌 나사와 윗면의 걸쇠 */
const buildStockBolts = () => [
  ...sides((side) => [[57, 94], [47.2, 117], [57, 117], [126, 126.4], [135, 129], [142.6, 102.4], [145.4, 90.4]].map(([px, py]) => screw(px, py, side * (FRAME - 0.007), 0.012))),
  slab(smoothOutline([[95.6, 74], [96.6, 72.6], [98.6, 72], [100.6, 72.8], [101.4, 74]], 24), 0.03, 0.005),
];
const buildStockDark = () => [
  ...plate(rect(48.2, 101.8, 62.8, 105.4), FRAME + 0.0015),
  ...plate(rect(66, 85, 78, 86.2), FRAME + 0.0012),
  // 고리처럼 파인 자리
  ...plate(smoothOutline([[90, 78.6], [91.6, 76.6], [94, 76.2], [103.6, 76.2], [106.6, 78.8], [104.6, 81.2], [94, 81.4], [91.4, 80.8]], 48), FRAME + 0.0015, 0.014, 0.002,
    [smoothOutline([[91.4, 78.8], [94, 77.4], [103, 77.4], [104.8, 78.8], [103.6, 80.2], [94, 80.2]], 48)]),
];
/** 어깨받이: 뒤에 매단 쇠띠와 아래로 돌아 나오는 철사 */
const buildButt = () => [
  slab([[32.2, 83.6], [33, 82.4], [41, 82.2], [45.6, 83.6], [45.6, 87], [42.2, 87.4], [41, 95.4], [34.8, 95.4], [34, 87], [32.4, 86]], 0.05, 0.008),
  slab([[35.4, 94.6], [39.8, 94.6], [39.6, 104], [38.8, 113], [38, 119], [38.6, 125], [36.4, 126.2], [34.2, 122.4], [33.4, 118], [34.8, 111], [35.4, 103]], 0.062, 0.009),
  ...sides((side) => [wire([[36, 122, side * 0.045], [36.4, 125.6, side * 0.045], [39.4, 127.4, side * 0.044], [48, 126.2, side * 0.036], [57, 125.6, side * 0.03], [66, 126.6, side * 0.024], [71.4, 127.6, side * 0.02]], 0.011)]),
  slab(rect(69.6, 126.4, 73.4, 128.8), 0.032, 0.006),
];
const buildButtTrim = () => [
  slab([[72, 121], [74.4, 121.4], [74.4, 126.6], [72, 126.6]], 0.02, 0.005),
  ring(74, 128.4, 0, 0.022, 0.007),
  ...sides((side) => [screw(38.6, 84.8, side * 0.046, 0.018), screw(37, 96.4, side * 0.057, 0.009)]),
];

/** 개머리 앞쪽 윗덮개와 그 앞의 노리쇠 통 */
const buildCover = () => [
  slab([[103.4, 75], [108, 74.2], [113.6, 71], [120, 67.4], [142.4, 67.4], [142.4, 86.4], [108.4, 86.4], [105.6, 79]], FRAME + 0.008, 0.017),
];
const buildBolt = () => [
  tube([[141, 0], [141, 0.044], [142.6, 0.05], [170.6, 0.05], [171.2, 0.046], [171.8, 0.05], [177, 0.05], [177, 0]], Y(73.6)),
];
const buildUpper = () => [
  // 노리쇠 밑 몸체
  slab([[141, 78], [178, 78], [178, 91], [155, 91], [151, 87], [141, 87]], FRAME + 0.001, 0.007),
  slab([[175.4, 67.4], [187.4, 64], [214.4, 64], [214.4, 80], [175.4, 80]], RECEIVER - 0.002, 0.016),
  slab([[189.4, 66], [190.4, 60.4], [196, 60.4], [196, 66]], 0.046, 0.006),
  slab([[195.4, 66], [195.6, 60], [197.4, 58.2], [203.4, 58.2], [205.6, 60.4], [205.6, 66]], 0.058, 0.01),
  slab(rect(206.4, 61, 213.8, 66), 0.05, 0.006),
  // 총열과 탄창 통을 붙드는 고리
  slab([[213.6, 63.4], [215.6, 62.6], [217.4, 65], [217.4, 97.4], [213.6, 97.4]], 0.076, 0.008),
];
const buildUpperDark = () => [
  ...plate([[189.6, 66], [204.4, 66], [204.4, 72.6], [189, 72.6]], RECEIVER + 0.004, 0.02, 0.004),
  ...plate(rect(143, 84.6, 176, 85.8), FRAME + 0.0025),
  ...plate(rect(206, 68.6, 213, 69.6), RECEIVER - 0.0008),
  ...sides((side) => [screw(158.6, 86, side * (FRAME + 0.004), 0.031), screw(170.6, 85.4, side * (FRAME + 0.002), 0.014)]),
  // 노리쇠 통과 총열 아래의 그늘진 받침
  slab(rect(142, 76.4, 176, 79.4), 0.04, 0.004),
];
const buildUpperTrim = () => [
  ...plate(rect(143, 81.4, 176, 82), FRAME + 0.0022),
  ...plate(rect(110, 81, 116, 81.8), FRAME + 0.009),
  ...sides((side) => [[127.4, 81.8], [138.6, 81.8]].map(([px, py]) => screw(px, py, side * (FRAME + 0.001), 0.013))),
  ...sides((side) => [[202, 82], [206, 82], [210.4, 82]].map(([px, py]) => screw(px, py, side * (RECEIVER - 0.007), 0.0075))),
];
/** 뒤 가늠자 */
const buildRearSight = () => [
  slab([[178.6, 58.6], [182.8, 58], [183.4, 60.8], [189, 60.6], [190, 65], [184, 65.4], [180, 63.8], [178.6, 62.4]], 0.032, 0.006),
];

/** 칠한 기관부와 그 아래 배 */
const buildReceiver = () => [slab([[176, 79], [214, 79], [214, 95], [176, 95]], RECEIVER, 0.009)];
const buildReceiverDark = () => [
  ...plate(rect(203, 85, 203.8, 91.4), RECEIVER + 0.0012), ...plate(rect(210, 85, 210.8, 91.4), RECEIVER + 0.0012), ...plate(rect(203, 90.6, 210.8, 91.4), RECEIVER + 0.0012),
];
const buildBelly = () => [
  slab([[176, 94], [214, 94], [217, 96.4], [222, 98.4], [224, 100.4], [221, 106.6], [219, 107.8], [214, 107.8], [209.6, 106.2], [186, 99.2], [182.6, 99], [182, 101.2], [176, 101.4]], 0.056, 0.009),
];
const buildGuard = () => [
  slab([[152, 95], [180, 95], [180, 100.6], [176.6, 102.8], [175.4, 106], [171.8, 109.4], [160, 109.6], [156.6, 107.2], [154.4, 105.2], [151, 105]], 0.03, 0.006,
    [smoothOutline([[153.8, 98.4], [156, 97.2], [164, 97], [172, 97.2], [174.2, 98.6], [174, 103.6], [170.8, 107.6], [165, 107.9], [160.8, 107.7], [157.4, 105.4], [154.4, 103.4]], 72)]),
];
const buildTrigger = () => [trigger([[156, 96, 4.6], [156.2, 99, 4.2], [156.8, 101.6, 3.4], [158, 104, 2.4], [159.2, 105.6, 1.5]], 0.024)];

/** 총열, 구멍 뚫린 윗판, 밑의 탄창 통 */
const buildBarrel = () => [
  tube([[213, 0.054], [213, 0.056], [330, 0.056], [330, 0.054]], BARREL_Y),
  slab([[214, 80], [257, 80], [257, 85], [214, 85]], 0.04, 0.005),
];
const buildMuzzle = () => [
  pipe(336, 352.6, 0.066, BORE, BARREL_Y),
];
const RIB_HOLES = [221.2, 228.8, 236.2, 243.6, 251.2];
const buildRib = () => [
  slab(rect(215, 62.8, 258, 69.8), 0.038, 0.006, RIB_HOLES.map((px) => circle(px, 65, 1.05))),
];
const buildBarrelTrim = () => [
  ...sides((side) => [[237, 74.8], [250.4, 74.8]].map(([px, py]) => screw(px, py, side * 0.05, 0.012))),
  ...sides((side) => RIB_HOLES.map((px) => screw(px + 3.6, 67.4, side * 0.032, 0.006))),
];
const buildTube = () => [
  tube([[214, 0], [214, 0.07], [241.2, 0.07], [241.6, 0.066], [242.2, 0.066], [242.6, 0.07], [262, 0.07], [262, 0]], Y(TUBE)),
];
const buildTubeFront = () => [
  tube([[326, 0], [326, 0.074], [348.6, 0.074], [350.6, 0.07], [351.6, 0.062], [351.6, 0.05], [349.4, 0.046], [349.4, 0.02], [350.4, 0.016], [350.4, 0]], Y(TUBE)),
  // 통 밑을 지나는 막대와 앞 끝 고리
  slab([[222, 99], [347, 99], [351, 100.4], [351, 102], [347, 101.6], [222, 101.4]], 0.02, 0.005),
  ring(348.4, 104, 0, 0.031, 0.008),
];

/** 총열 덮개. 윗면은 좁고 옆으로 비스듬히 벌어지며, 앞 끝은 둥글게 깎였다 */
const buildHood = () => {
  const half = (list) => [...list, ...list.map(([z, py]) => [-z, py]).reverse()];
  const section = (px, top, shoulder, bottom, width) => half([[0.045, top], [width - 0.008, shoulder - 0.8], [width, shoulder + 0.6], [width, bottom - 1], [width - 0.01, bottom]])
    .map(([z, py]) => new THREE.Vector3(X(px), Y(py), z));
  const rings = [
    section(256, 61.4, 69.6, 80.6, HOOD - 0.004), section(258, 61, 68.4, 84, HOOD), section(264, 61, 65.8, 84, HOOD), section(265.4, 61, 65.8, 84, HOOD),
    section(337.6, 61, 65.8, 84, HOOD), section(339, 61, 65.8, 84, HOOD), section(343.6, 62, 66.4, 84, HOOD - 0.002), section(347.4, 64.6, 68, 83.8, HOOD - 0.008), section(349.4, 67.2, 69.8, 82.8, HOOD - 0.018),
  ];
  const count = rings[0].length;
  const faces = [];
  for (let i = 0; i + 1 < rings.length; i += 1) {
    for (let k = 0; k < count; k += 1) {
      const [a, b, c, d] = [rings[i][k], rings[i][(k + 1) % count], rings[i + 1][k], rings[i + 1][(k + 1) % count]];
      faces.push(a, b, c, b, d, c);
    }
  }
  // 뒤 끝은 막고, 앞 끝은 총구가 나오는 둥근 구멍만 남긴다
  const [back, front] = [rings[0], rings.at(-1)];
  const middle = new THREE.Vector3(X(256), Y(73), 0);
  back.forEach((point, k) => faces.push(middle, back[(k + 1) % count], point));
  const face = new THREE.Shape(front.map(({ z, y }) => new THREE.Vector2(z, y)));
  face.holes = [new THREE.Path().absarc(0, BARREL_Y, 0.0665, 0, 2 * Math.PI, true)];
  const shell = new THREE.BufferGeometry().setFromPoints(faces);
  // 단면을 어느 방향으로 돌렸든 바깥을 향하게 맞춘다
  const frontFace = new THREE.ShapeGeometry(face, 32).rotateY(-Math.PI / 2).translate(X(349.4), 0, 0).toNonIndexed();
  const flip = frontFace.getAttribute('position');
  for (let i = 0; i < flip.count; i += 1) flip.setZ(i, -flip.getZ(i));
  return [shell, frontFace];
};
const HOOD_SLOTS = [268.6, 278.6, 288.2, 298.4, 308, 318, 327.8, 337.6];
/** 덮개 옆면의 높이마다 튀어나온 정도. 위쪽은 비스듬하다 */
const hoodSide = (py) => (py < 65.8 ? 0.045 + ((py - 61) / 4) * (HOOD - 0.053) : HOOD);
const buildHoodDark = () => [
  ...sides((side) => HOOD_SLOTS.map((px) => {
    // 비스듬한 어깨에 난 홈
    const g = plainSlab(rect(px - 1.4, -0.9, px + 1.4, 0.9).map(([x, y]) => [x, y + 96]), 0.004, 0.001);
    return g.rotateX(-side * 0.86).translate(0, Y(63), side * (hoodSide(63) + 0.001));
  })),
  ...[283.6, 323.4].map((px) => slab([[px - 2, 60.4], [px + 2, 60.4], [px + 2, 62.4], [px + 0.8, 64.6], [px - 0.8, 64.6], [px - 2, 62.4]], 0.078, 0.008)),
  ...plate(rect(277.6, 68, 278.6, 83.4), HOOD + 0.0012),
  ...plate(rect(286.4, 80.6, 323, 82.2), HOOD + 0.0012),
  ...plate(stroke([[325, 80.6], [331, 75.4], [337, 70.6], [345.6, 70.4]], 0.9), HOOD + 0.0012),
  // 손잡이와 맞닿는 이음새
  slab(rect(258, 83.4, 348, 86), 0.06, 0.004),
];
const buildFrontSight = () => [
  slab([[338.6, 62], [343, 59.2], [348.4, 58.6], [348.6, 67.4], [343, 65.6]], 0.022, 0.005),
];
const buildFrontSightTip = () => [slab(rect(342.4, 57.6, 347.8, 59.4), 0.018, 0.004)];

/** 펌프 손잡이: 아래가 뒤로 처지고 앞에 조임쇠가 달렸다 */
const buildPump = () => [
  loft([[251.8, 0.05, 101.6, 104.4, 0.012, 0.012], [253.4, 0.064, 98.6, 104.9, 0.02, 0.02], [257, 0.086, 92, 104.9, 0.03, 0.034], [258.6, PUMP - 0.004, 86, 104.8, 0.028, 0.044],
    [260, PUMP, 85.6, 104.8, 0.028, 0.046], [261.4, PUMP, 85.6, 104.8, 0.028, 0.046], [315.2, PUMP, 85.6, 104.8, 0.028, 0.046], [316.6, PUMP, 85.6, 104.8, 0.028, 0.046], [321, PUMP, 85.6, 107, 0.028, 0.046], [323.6, PUMP, 85.8, 107.4, 0.028, 0.046], [328.6, PUMP - 0.002, 86, 107.2, 0.028, 0.046],
    [331.2, PUMP - 0.016, 87, 104.6, 0.028, 0.04]]),
];
const buildPumpDark = () => [
  // 옆면의 미끄럼 골. 아래로 갈수록 둥글게 말려 들어간다
  ...[[96.6, PUMP], [99, PUMP], [101.4, PUMP - 0.001]].flatMap(([py, z]) => plate(rect(266, py - 0.45, 312.6, py + 0.45), z + 0.0015)),
  ...plate([[318, 91], [331.4, 91], [331.4, 95.6], [318, 95.6]], PUMP + 0.001),
  ...plate([[323.6, 86.4], [331.6, 87.6], [331.6, 97], [324.6, 97]], PUMP + 0.004, 0.02, 0.003),
  ...sides((side) => [screw(273.8, 88.4, side * (PUMP - 0.006), 0.017), screw(313.4, 88.4, side * (PUMP - 0.006), 0.017), screw(326.4, 102, side * (PUMP - 0.012), 0.021)]),
];
const buildPumpTrim = () => [
  ...sides((side) => [slab(smoothOutline([[276.6, 85.4], [278, 84.2], [280.4, 84.2], [281.4, 85.4], [280.2, 86.6], [277.8, 86.6]], 24), 0.006, 0.002).translate(0, 0, side * (HOOD + 0.002))]),
  ...plate(rect(325.6, 92.4, 330, 93), PUMP + 0.0048, 0.01, 0.001),
];

/** 'coat' 그림이 덮는 화소 범위 [폭, 높이]. 옆에서 본 총 전체다 */
export const COAT = [384, 192];
/** 옆에서 본 자리 그대로 그림 한 장을 펴 바른다 */
function stretchCoat(g) {
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, (192 + p.getX(i) * SCALE) / COAT[0], (96 - p.getY(i) * SCALE) / COAT[1]);
  return g;
}

const DEFAULT_DECALS = [
  ['brand', 0.36, 0.105, 301.4, 72.6, HOOD + 0.0014],
];

/** 옆면 각인. side 를 주면 그쪽 면에만 붙인다 (1 은 총구가 오른쪽으로 보이는 면) */
function stick(sheet, [name, width, height, px, py, z, side]) {
  return [1, -1].filter((s) => !side || s === side).map((s) => {
    const g = decalPlane(sheet, name, width, height);
    if (s < 0) g.rotateY(Math.PI);
    return g.translate(X(px), Y(py), s * z);
  });
}

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {Record<string, string>} [options.surfaces] 부품 표면 { 부품 이름: 표면 }
 * @param {string[]} [options.coat] 총 전체를 덮는 그림 한 장('coat' 표면)으로 칠할 부품 이름
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 한쪽 면만 붙일 때 1 이나 -1]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildCarnageParts({ surfaces = {}, coat = [], decals = DEFAULT_DECALS, sheet = DECALS } = {}) {
  const parts = [
    ['stock', 'shell', buildStock(), 0.5],
    ['butt', 'dark', buildButt(), 0.3],
    ['cover', 'polymer', buildCover(), 0.4],
    ['bolt', 'steel', buildBolt(), 0.5],
    ['upper', 'frame', buildUpper(), 0.4],
    ['rear-sight', 'dark', buildRearSight(), 0.3],
    ['receiver', 'shell', buildReceiver(), 0.5],
    ['belly', 'frame', buildBelly(), 0.4],
    ['guard', 'dark', buildGuard(), 0.3],
    ['trigger', 'dark', buildTrigger(), 0.3],
    ['barrel', 'frame', buildBarrel(), 0.4],
    ['muzzle', 'dark', buildMuzzle(), 0.4],
    ['rib', 'worn', buildRib(), 0.4],
    ['tube', 'steel', buildTube(), 0.5],
    ['tube-front', 'dark', buildTubeFront(), 0.4],
    ['hood', 'shell', buildHood(), 0.5],
    ['front-sight', 'dark', buildFrontSight(), 0.3],
    ['pump', 'shell', buildPump(), 0.5],
    ['bolts', 'frame', buildStockBolts(), 0.3],
    ['trim', 'steel', [...buildStockTrim(), ...buildButtTrim(), ...buildUpperTrim(), ...buildBarrelTrim(), ...buildPumpTrim(), ...buildFrontSightTip()], 0.3],
    ['details', 'dark', [...buildStockDark(), ...buildUpperDark(), ...buildReceiverDark(), ...buildHoodDark(), ...buildPumpDark()], 0.3],
  ].map(([name, surface, pieces, tile]) => {
    const geometry = mergeGeometries(pieces.map((g) => finish(g, tile)));
    return coat.includes(name) ? { name, geometry: stretchCoat(geometry), material: { surface: 'coat' } } : { name, geometry, material: { surface: surfaces[name] ?? surface } };
  });
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.16, strength: 1.5 });

  parts.push({ name: 'void', geometry: finish(plug(337, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  if (decals.length) parts.push({ name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => stick(sheet, item))).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeCarnage(outputPath) {
  const { decal, ...surfaces } = await buildCarnageTextures();
  await writeModel(outputPath, 'carnage', buildCarnageParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/carnage.glb');
  await writeCarnage(output);
  const { size } = await stat(output);
  console.log(`models/carnage.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
