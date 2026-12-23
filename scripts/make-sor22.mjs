// 미드나이트 암즈 SOR-22 모델 만들기: 도형을 조립해 models/sor-22.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:sor22 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';
import { buildSor22Textures, DECALS } from './sor22-textures.mjs';

// 그림(400x200)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
export const SCALE = 100;
const X = (px) => (px - 200) / SCALE;
const Y = (py) => (97 - py) / SCALE;
const BORE = 83; // 총열 중심의 높이(화소)
const BORE_RADIUS = 0.026;
export const BARREL_Y = Y(BORE);

const { slab, screw, rail, tube, pipe, plug, box, place, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
const circle = (px, py, radius) => Array.from({ length: 28 }, (_, i) => {
  const angle = (i / 28) * 2 * Math.PI;
  return [px + Math.cos(angle) * radius, py + Math.sin(angle) * radius];
});

/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.003) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);

// 덮개의 비탈: 화소 높이가 1 내려갈 때마다 옆으로 0.009 씩 넓어진다
const TOP = 70;
const TOP_HALF = 0.035;
const LEAN = 0.9;
/** 비탈에서 화소 높이마다 가운데에서 떨어진 거리 */
export const slopeAt = (py) => TOP_HALF + ((py - TOP) / SCALE) * LEAN;

/** 덮개의 비탈에 눕혀 붙인 얇은 판. lift 는 면에서 나온 높이 */
const onSlope = (outline, lift, thickness = 0.02) => plate(outline, lift, thickness).map((g, i) => {
  const p = g.getAttribute('position');
  for (let k = 0; k < p.count; k += 1) p.setZ(k, p.getZ(k) + (i ? -1 : 1) * slopeAt(97 - p.getY(k) * SCALE));
  return g;
});

/**
 * 각진 몸체. 앞뒤 자리마다 윗면, 비탈이 끝나는 모서리, 바닥의 높이와 좌우 절반을 적으면 평면으로 잇는다.
 * 모서리가 넓어지는 자리에는 원본처럼 세모난 면 둘이 생긴다.
 * @param {number[][]} stations [화소 x, 윗면 y, 윗면 z, 모서리 y, 모서리 z, 바닥 y, 바닥 z]
 * @param {{ left: number, right: number, top: number, bottom: number }} [gap] 옆면에 뚫린 창(화소). left 와 right 는 자리에 있어야 한다
 * @returns {{ upper: THREE.BufferGeometry, lower: THREE.BufferGeometry }} 비탈과 윗면, 옆면과 바닥
 */
export function facets(stations, gap) {
  const at = ([px], py, z) => new THREE.Vector3(X(px), Y(py), z);
  const [upper, lower] = [[], []];
  // 오른쪽(+Z)에서 보아 시계 반대 방향으로 적은 면을 왼쪽에도 뒤집어 넣는다
  const add = (list, ...points) => {
    for (let i = 2; i < points.length; i += 1) {
      const face = [points[0], points[i - 1], points[i]];
      list.push(...face, ...face.map((v) => new THREE.Vector3(v.x, v.y, -v.z)).reverse());
    }
  };
  stations.slice(1).forEach((b, i) => {
    const a = stations[i];
    const [ta, ra, ba] = [at(a, a[1], a[2]), at(a, a[3], a[4]), at(a, a[5], a[6])];
    const [tb, rb, bb] = [at(b, b[1], b[2]), at(b, b[3], b[4]), at(b, b[5], b[6])];
    add(upper, at(a, a[1], 0), ta, tb, at(b, b[1], 0));
    add(upper, ta, ra, rb, tb);
    if (gap && a[0] === gap.left && b[0] === gap.right) {
      const on = (s, py) => at(s, py, s[4] + ((py - s[3]) / (s[5] - s[3])) * (s[6] - s[4]));
      add(lower, ra, on(a, gap.top), on(b, gap.top), rb);
      add(lower, on(a, gap.bottom), ba, bb, on(b, gap.bottom));
    } else if (a[4] <= b[4]) {
      add(lower, ra, ba, rb);
      add(lower, ba, bb, rb);
    } else {
      add(lower, ra, ba, bb);
      add(lower, ra, bb, rb);
    }
    add(lower, ba, at(a, a[5], 0), at(b, b[5], 0), bb);
  });
  for (const [s, front] of [[stations[0], false], [stations.at(-1), true]]) {
    const cap = [at(s, s[1], 0), at(s, s[1], s[2]), at(s, s[3], s[4]), at(s, s[5], s[6]), at(s, s[5], 0)];
    add(lower, ...(front ? cap : cap.reverse()));
  }
  return { upper: new THREE.BufferGeometry().setFromPoints(upper), lower: new THREE.BufferGeometry().setFromPoints(lower) };
}

/** 탄피가 나오는 창 */
const WINDOW = { left: 176, right: 209, top: 85.4, bottom: 89.8 };
const station = (px, ridge, bottom, bottomHalf = slopeAt(ridge)) => [px, TOP, TOP_HALF, ridge, slopeAt(ridge), bottom, bottomHalf];
const RECEIVER = facets([
  station(143.5, 76.6, 92), station(156, 76.6, 91), station(170.5, 84.4, 91.6, 0.15), station(176, 84.4, 91.6, 0.15),
  station(209, 84.4, 91.6, 0.15), station(252, 77.4, 90), station(299, 77.4, 90),
], WINDOW);
const NOSE = facets([station(298, 77.4, 78), station(324, 77.4, 78)]);
/** 개머리판 몸통. 가운데가 불거져 비탈이 V 자로 보인다 */
const STOCK = facets([[82, 81, 0.05, 81.4, 0.054, 96, 0.054], [98.5, 81, 0.062, 85, 0.102, 96, 0.102], [121, 81, 0.085, 81.5, 0.102, 91, 0.102]]);

/** 밝은 강철 덮개 */
const buildCover = () => [
  RECEIVER.upper, NOSE.upper, STOCK.upper,
  slab([[127, 79], [127.4, 75.4], [129, 74], [145, 74], [145, 77.4], [136, 77.6]], 0.086, 0.016),
];
const buildReceiver = () => [RECEIVER.lower, NOSE.lower, STOCK.lower];
/** 총열 아래 통의 위쪽 비탈 */
const buildLowerCover = () => [
  rail([[0.05, 91], [0.1, 95.7], [0.1, 96.4], [-0.1, 96.4], [-0.1, 95.7], [-0.05, 91]], 250, 329, 0.003),
];

/** 잿빛 몸체: 개머리판에서 창 뒤까지, 손잡이 위의 틀 */
const buildBody = () => [
  slab([[97.6, 86], [100, 85.4], [118, 82], [127, 78.8], [136, 77.2], [156, 77], [156, 91.6], [117, 91.6], [113, 96], [110.4, 101.4], [97.6, 101.4]], 0.108, 0.01),
  slab([[116, 90.4], [176, 90.8], [246, 89.6], [246, 97.2], [241.4, 97.2], [238, 96], [224, 95.8], [116, 95.6], [117.4, 92]], 0.1, 0.008),
  // 앞쪽 옆판과 그 끝의 둥근 고리
  slab([[253, 78.6], [298, 78.6], [298, 89.4], [253, 89.4]], slopeAt(77.4) + 0.006, 0.008),
];
const buildRidge = () => [
  ...plate([[127, 83], [154.6, 83], [154.6, 90], [127, 90]], 0.112, 0.02, 0.004),
];

/** 어깨받침과 충격을 받는 실린더 */
const buildPad = () => [
  slab([[42, 76.4], [43, 75], [48, 75], [50.8, 77], [50.8, 116.4], [49.6, 117.4], [41.4, 117.4], [41, 116], [42, 103]], 0.092, 0.02),
  ...[82, 88, 94, 100, 106, 112].map((py) => box(40.9, py, 42.8, py + 3.4, 0.07, 0.006)),
];
const buildPadPlate = () => [
  slab([[49.4, 76.8], [51.6, 76.8], [54, 80.6], [54.6, 86], [54, 92], [54, 113], [52.8, 119.8], [49.4, 119.8]], 0.07, 0.01),
  tube([[53, 0], [53, 0.042], [58.6, 0.042], [59, 0.038], [59, 0]], Y(88.2)),
  slab([[65.6, 96], [76.6, 96], [76.6, 112.6], [66.8, 112.6], [65.6, 111]], 0.06, 0.01),
  slab([[66.4, 81], [84, 81], [84, 96.4], [79, 96.4], [78.4, 100], [75.6, 100], [75.6, 84.6], [66.4, 84.6]], 0.075, 0.008),
];
const buildCylinders = () => [
  tube([[58, 0], [58, 0.022], [67, 0.022], [67, 0]], Y(88.2)),
  tube([[65.4, 0], [65.4, 0.048], [66, 0.054], [75.4, 0.054], [76, 0.048], [76, 0]], Y(90.2)),
  tube([[50.6, 0], [50.6, 0.034], [51.2, 0.042], [53.6, 0.042], [54, 0.036], [67, 0.036], [67, 0]], Y(106.2)),
  tube([[75.4, 0], [75.4, 0.068], [76.2, 0.076], [91.4, 0.076], [92.2, 0.068], [92.2, 0]], Y(105)),
  tube([[91.8, 0], [91.8, 0.04], [97, 0.04], [97, 0]], Y(105.6)),
  tube([[96, 0], [96, 0.056], [96.8, 0.063], [109, 0.063], [110, 0.056], [110, 0]], Y(107)),
];
const buildCylinderBands = () => [
  tube([[76.6, 0.07], [76.6, 0.079], [78, 0.079], [78, 0.07]], Y(105)),
  tube([[89.6, 0.07], [89.6, 0.079], [91, 0.079], [91, 0.07]], Y(105)),
  tube([[106.6, 0.05], [106.6, 0.066], [108.2, 0.066], [108.2, 0.05]], Y(107)),
  ...sides((side) => [screw(99.8, 97.6, side * 0.1, 0.011), screw(108.6, 97.6, side * 0.1, 0.011)]),
];

/** 개머리판 아래에서 손잡이를 지나 앞 기둥까지 이어진 긴 받침 */
const buildGuard = () => [
  slab([
    [64.8, 116], [72, 115.8], [72.6, 113.2], [110, 113.2], [121.6, 114.6], [135, 120.4], [152, 129.6], [158.6, 132.6], [158.6, 139.4], [157.8, 139.8],
    [152, 139.8], [151, 135.8], [147.6, 136], [110, 118.4], [108, 118], [64.8, 118],
  ], 0.056, 0.008),
  slab([[136.6, 122.4], [153, 130.4], [152.4, 134.4], [135.6, 126.4]], 0.066, 0.006),
  slab([[99, 100], [110.2, 100], [111, 114.6], [98, 114.6]], 0.05, 0.008),
];
/** 손잡이 */
const buildGrip = () => [
  slab([[127, 91], [142.4, 91], [142.6, 96.4], [144.4, 101.4], [143.6, 102.6], [141.4, 104.4], [138.8, 112], [136.4, 122], [121.6, 115.6], [122.4, 113.6], [127, 104.4], [130, 97.4]], 0.076, 0.03),
];
const buildGripLines = () => [0, 1, 2, 3, 4].flatMap((i) =>
  plate([[131.6 + i * 2, 100], [132.3 + i * 2, 100], [126.9 + i * 2, 113.6 + i * 0.8], [126.2 + i * 2, 113.4 + i * 0.8]], 0.0775, 0.02, 0.001));

/** 앞 기둥과 가로대. 어색한 각도로 앞으로 기운다 */
const buildFore = () => [
  slab([
    [163, 97.4], [166, 94], [189, 93.6], [187, 101], [183.4, 107.8], [174, 120.6], [162.8, 120.6], [155.4, 132], [146.6, 127.4], [150.4, 120.4], [155, 111.8], [160, 103.6],
  ], 0.084, 0.014),
  slab([[176, 92], [221, 92], [226, 95.4], [227.4, 99], [225.6, 101.6], [186, 101.6], [178, 101.6]], 0.09, 0.01),
  ...plate([[165.4, 96.6], [178, 96.6], [181.6, 101.4], [175.6, 111], [166, 111], [160.4, 106]], 0.09, 0.02, 0.005),
];
/** 뒤로 기운 앞손잡이 */
const buildForeGrip = () => [
  slab([[212.6, 102], [215.6, 97], [226.4, 97], [227.8, 100.4], [224.2, 109], [214.4, 127.4], [212.6, 128], [211, 127.2], [204.8, 118.6], [205.2, 117]], 0.07, 0.016),
];
const buildForeGripLines = () => [
  ...[0, 1, 2, 3].flatMap((i) => plate(
    [[214.6 + i * 2.6, 102], [215.5 + i * 2.6, 102], [208.1 + i * 2, 118.6 + i * 2.1], [207.2 + i * 2, 118.2 + i * 2.1]], 0.0715, 0.02, 0.001,
  )),
  slab([[226.8, 98.6], [228.4, 100.4], [224.8, 109.4], [214.8, 128], [212.4, 128.4], [223.6, 107.6]], 0.05, 0.006),
];
const buildBox = () => [slab([[182, 100], [207.4, 100], [207.4, 106.8], [201.6, 107], [200.4, 108.2], [184, 108.2]], 0.062, 0.01)];

/** 총열 아래의 각진 통 */
const buildHousing = () => [
  slab([[244.6, 97.4], [251, 95.8], [345.6, 95.8], [345.6, 110], [249.6, 110], [245, 105.4]], 0.108, 0.014),
  slab([[328, 89.6], [344.6, 89], [347, 92.6], [347, 96], [345.6, 98.4], [328, 98.4]], 0.09, 0.01),
  box(242, 88.6, 345, 97, 0.046, 0.006),
];
const buildHousingTrim = () => [
  ...plate([[331, 99], [345, 99], [345, 100], [331, 100]], 0.1085, 0.02, 0.002),
  slab([[245.4, 91.4], [250.4, 91.2], [250.4, 93.6], [246.4, 93.6]], 0.07, 0.004),
  ...plate([[247, 97.6], [250.6, 97], [250.8, 101], [249, 100.4]], 0.1095, 0.02, 0.002),
  ...sides((side) => [screw(341.4, 103.4, side * 0.1, 0.013), screw(330, 107.4, side * 0.1, 0.009), screw(343.6, 93.4, side * 0.083, 0.016)]),
];

/** 총열과 가스관, 네모난 총구 */
const buildBarrel = () => [
  tube([[296, 0], [296, 0.044], [297, 0.05], [301.6, 0.05], [302.4, 0.043], [302.4, 0]], BARREL_Y),
  tube([[302, 0], [302, 0.031], [325.4, 0.031], [326, 0.037], [332, 0.037], [332, 0]], BARREL_Y),
];
const square = (half, top, bottom, cut) => [
  [half, top + cut * SCALE], [half - cut, top], [cut - half, top], [-half, top + cut * SCALE],
  [-half, bottom - cut * SCALE], [cut - half, bottom], [half - cut, bottom], [half, bottom - cut * SCALE],
];
const buildBrake = () => [
  rail(square(0.058, 78, 90, 0.012), 331, 346, 0.006, [[BORE, BORE_RADIUS + 0.006]]),
  rail(square(0.05, 78, 88, 0.012), 345.4, 360, 0.005, [[BORE, BORE_RADIUS + 0.006]]),
];
const buildBore = () => [pipe(331.6, 359.4, BORE_RADIUS + 0.007, BORE_RADIUS, BARREL_Y)];

/** 들고 다니는 손잡이와 앞뒤 가늠쇠, 등의 띠 */
const buildTop = () => [
  tube([[184, 0], [184, 0.024], [184.6, 0.03], [187.4, 0.03], [188, 0.026], [214, 0.026], [214, 0]], Y(63.6)),
  slab([[212.4, 61], [218.6, 61], [219.6, 63], [222, 70], [222, 74], [214.4, 74], [214.2, 67.4], [212.4, 66]], 0.05, 0.01),
  box(166, 69.4, 215, 72, 0.042, 0.006),
  slab([[153, 71.8], [153.4, 69.4], [155, 68.2], [156, 66.6], [157.4, 66.8], [158.8, 69], [164, 69], [168, 71.8]], 0.046, 0.006),
  slab([[322.4, 73.2], [324, 71], [327, 70.6], [330.4, 69], [334, 68.6], [336.6, 68], [337.6, 66.4], [339, 66.4], [340, 69], [341, 70.8], [343.6, 71], [345, 73.4], [344.6, 78], [324, 78]], 0.066, 0.01),
];
const buildTopTrim = () => [
  slab([[323, 74.6], [326, 75.4], [340, 75.4], [343.4, 73], [344.8, 73.8], [344.4, 78], [323, 78]], 0.074, 0.006),
  slab([[330.6, 68.8], [340, 68.8], [340.6, 70.2], [328, 70.2]], 0.05, 0.004),
  slab([[159, 68.8], [163.6, 68.8], [165, 70], [159, 70]], 0.03, 0.003),
  box(188.6, 60.7, 211.6, 61.6, 0.014, 0.003),
];

/** 그늘진 틈과 구멍 */
const buildDark = () => [
  // 창 안쪽
  box(174, 84.6, 211, 91, 0.09, 0.002),
  ...sides((side) => [[174.6, 84, 176, 91], [209, 84, 210.4, 91], [174.6, 84, 210.4, 85.4], [174.6, 89.8, 210.4, 91]].map((edges) =>
    box(...edges, 0.035, 0.001).translate(0, 0, side * 0.112))),
  // 장전 손잡이가 지나는 틈과 나사 구멍
  ...onSlope([[179, 79.4], [207, 79.4], [207, 81.6], [183, 81.6], [181.6, 80.8], [179, 80.8]], 0.002),
  ...onSlope(circle(171.2, 79.9, 1.1), 0.002), ...onSlope(circle(227.2, 74.9, 1.1), 0.002),
  ...onSlope(rect(315, 72.4, 322.6, 73), 0.0015),
  ...onSlope(circle(209.2, 80.4, 3), 0.004),
  // 몸체의 걸쇠 자리와 앞 기둥의 비스듬한 틈
  ...plate([[143.8, 78], [149.4, 78], [150.6, 79.4], [146.6, 81], [144, 80]], 0.1095, 0.02, 0.001),
  ...plate([[179, 99.8], [180.6, 96.6], [184, 93.6], [188.4, 93.6], [186, 97], [183, 99.8]], 0.0915, 0.02, 0.001),
  ...plate([[164, 118], [168, 116.4], [172.8, 118.4], [172, 120], [164, 120]], 0.0855, 0.02, 0.001),
  // 총열 아래 통의 두 홈
  ...[273.4, 313.8].map((px) => rail([[0.052, 90.8], [0.104, 95.7], [0.104, 96], [-0.104, 96], [-0.104, 95.7], [-0.052, 90.8]], px - 0.8, px + 0.8, 0.001)),
  // 총구의 구멍
  ...sides((side) => [[337.6, 85.2, 0.058], [341, 81, 0.058], [347.8, 85.2, 0.05], [349, 81, 0.05], [355.4, 85.2, 0.05], [357, 81, 0.05]].map(([px, py, z]) =>
    screw(px, py, side * (z - 0.0085), 0.0085))),
  // 개머리판의 비스듬한 틈, 몸체 앞쪽의 이음매
  ...plate([[103.2, 96], [104, 93.4], [108.6, 89], [108.6, 90.6], [104.8, 94.2]], 0.1095, 0.02, 0.001),
  // 총열 아래 통의 앞면
  box(344.6, 99.6, 346, 108, 0.076, 0.004),
  ...plate(rect(156.2, 78, 157, 90.4), 0.1, 0.02, 0.001),
];

/** 창 안의 노리쇠, 장전 손잡이, 창 아래 턱 */
const buildSteel = () => [
  ...sides((side) => [
    tube([[177.4, 0], [177.4, 0.016], [178.6, 0.021], [197, 0.021], [197, 0]], Y(87.5), side * 0.108),
    screw(150, 126, side * 0.077, 0.008), screw(164.4, 114.4, side * 0.081, 0.01), screw(132, 126, side * 0.049, 0.01),
  ]),
  ...plate(rect(176, 90.2, 209.4, 91.8), 0.158, 0.02, 0.003),
];
const buildRound = () => sides((side) => [
  tube([[197, 0], [197, 0.018], [203, 0.018], [204, 0.014], [207.4, 0.004], [207.6, 0]], Y(87.5), side * 0.108),
]);

/** 틈의 앞쪽 끝에 걸린 장전 손잡이 */
const buildHandle = () => onSlope(circle(209.2, 80.4, 2.1), 0.03, 0.036);

const buildTrigger = () => [
  trigger([[150, 94, 5.6], [149.2, 97.6, 4.8], [148.2, 101.6, 4.2], [147.4, 105.2, 3]], 0.036),
];

/** 기본 각인 [이름, 폭, 높이, 화소 x, 화소 y, 가운데에서 떨어진 거리] */
export const DEFAULT_DECALS = [
  ['maker', 0.15, 0.0797, 310, 101, 0.1095],
  ['mark', 0.055, 0.055, 171, 106, 0.0915],
];

/**
 * 변형 모델은 바꿀 표면 이름과 덧붙일 부품, 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.cover] 비탈진 윗덮개
 * @param {string} [options.lowerCover] 총열 아래 통의 비탈
 * @param {string} [options.receiver] 각진 옆면
 * @param {string} [options.body] 잿빛 몸체
 * @param {string} [options.pad] 어깨받침
 * @param {string} [options.guard] 아래의 긴 받침
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.fore] 앞 기둥
 * @param {string} [options.foreGrip] 앞손잡이
 * @param {string} [options.housing] 총열 아래 통
 * @param {string} [options.top] 운반 손잡이와 가늠쇠
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildSor22Parts({
  cover = 'cover', lowerCover = cover, receiver = 'body', body = 'body', pad = 'frame', guard = 'frame', grip = 'frame', fore = 'frame',
  foreGrip = 'frame', housing = 'housing', top = 'housing', decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
} = {}) {
  // 각진 면은 이웃한 면과 매끄럽게 섞이지 않게 평평한 법선을 준다
  const flat = new Set([RECEIVER, NOSE, STOCK].flatMap(({ upper, lower }) => [upper, lower]));
  const dress = (g, tile) => {
    const done = finish(g, tile);
    if (flat.has(g)) done.computeVertexNormals();
    return done;
  };
  const parts = [
    ['cover', cover, buildCover(), 1],
    ['lower-cover', lowerCover, buildLowerCover(), 1],
    ['receiver', receiver, buildReceiver(), 1],
    ['body', body, buildBody(), 1],
    ['ridge', body, buildRidge(), 0.6],
    ['pad', pad, buildPad(), 0.6],
    ['pad-plate', body, buildPadPlate(), 0.6],
    ['cylinders', 'edge', buildCylinders(), 0.5],
    ['cylinder-bands', 'steel', buildCylinderBands(), 0.4],
    ['guard', guard, buildGuard(), 0.8],
    ['grip', grip, buildGrip(), 0.6],
    ['grip-lines', 'dark', buildGripLines(), 0.4],
    ['fore', fore, buildFore(), 0.8],
    ['fore-grip', foreGrip, buildForeGrip(), 0.6],
    ['fore-grip-lines', 'dark', buildForeGripLines(), 0.4],
    ['box', 'dark', buildBox(), 0.5],
    ['housing', housing, buildHousing(), 1],
    ['housing-trim', 'steel', buildHousingTrim(), 0.5],
    ['barrel', 'edge', buildBarrel(), 0.5],
    ['brake', housing, buildBrake(), 0.5],
    ['bore', 'dark', buildBore(), 0.4],
    ['top', top, buildTop(), 0.6],
    ['top-trim', 'edge', buildTopTrim(), 0.4],
    ['dark', 'dark', buildDark(), 0.5],
    ['steel', 'steel', buildSteel(), 0.5],
    ['round', 'brass', buildRound(), 0.4],
    ['handle', 'housing', buildHandle(), 0.3],
    ['trigger', 'edge', buildTrigger(), 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => dress(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.013, distance: 0.18, strength: 1.7 });

  parts.push({ name: 'void', geometry: finish(plug(333, BORE_RADIUS + 0.002, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({
    name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => place(sheet, ...item))).toNonIndexed(), material: { surface: 'decal' },
  });
  return parts;
}

export async function writeSor22(outputPath) {
  const { decal, ...surfaces } = await buildSor22Textures();
  await writeModel(outputPath, 'sor-22', buildSor22Parts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/sor-22.glb');
  await writeSor22(output);
  const { size } = await stat(output);
  console.log(`models/sor-22.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
