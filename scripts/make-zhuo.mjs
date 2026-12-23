// 캉 타오 L-69 주오 모델 만들기: 도형을 조립해 models/zhuo.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:zhuo 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildZhuoTextures, DECALS } from './zhuo-textures.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
/** 두 줄로 네 층씩 쌓은 총열 여덟 개: 층마다의 높이(화소)와 줄의 좌우 위치 */
export const BARREL_ROWS = [88, 99.1, 110.2, 121.3];
export const BARREL_Z = 0.056;
const BORE = 0.03;
const FRAME = 0.05; // 개머리와 뼈대 두께의 절반
const BODY = 0.07; // 기관부
const SHROUD = 0.116; // 탄창과 총열 덮개

const { slab, screw, box, rail, place, tube, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
/** 오른쪽 절반의 단면 [z, 화소 y] 을 좌우로 펼친다 */
const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.003) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);
/** 점들을 부드럽게 잇는 가는 관 [화소 x, 화소 y, z] */
const hose = (points, radius, side) => new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3(points.map(([px, py, z]) => new THREE.Vector3(X(px), Y(py), side * z)), false, 'centripetal'), 24, radius, 8);
/** 두 점을 잇는 곧은 막대 */
function rod([ax, ay, az], [bx, by, bz], radius, side = 1) {
  const [a, b] = [new THREE.Vector3(X(ax), Y(ay), side * az), new THREE.Vector3(X(bx), Y(by), side * bz)];
  const along = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(radius, radius, along.length(), 12);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()));
  return g.translate(...a.add(b).multiplyScalar(0.5).toArray());
}
/** 위로 갈수록 좁아지게 옆면을 기울인다. scale 은 화소 y 를 받아 좌우 폭의 배율을 준다 */
function lean(g, scale) {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setZ(i, p.getZ(i) * scale(96 - p.getY(i) * SCALE));
  return g;
}

/** 어깨판: 앞면이 살짝 파인 고무판 */
const buildPad = () => [
  slab([[32.4, 94.6], [34, 92.8], [46.6, 90.2], [46.6, 134], [45.6, 137], [43.6, 138.6], [34, 138.6], [32.4, 136.6], [33.4, 129], [34.2, 121], [34, 111], [33.4, 102]], 0.054, 0.016),
];
const buildPadLines = () => Array.from({ length: 8 }, (_, i) => slab(rect(32.6, 98.6 + i * 4.6, 34.8, 99.8 + i * 4.6), 0.044, 0.003));

/** 개머리에서 손잡이 위를 지나 등줄기까지 이어지는 뼈대. 엄지가 들어가는 구멍이 있다 */
const buildFrame = () => [
  slab([[52, 88.8], [84.6, 82.4], [86, 83.2], [86, 85.2], [93, 84], [110, 78.2], [120, 75.8], [130, 73], [140, 70.2], [148, 67.6], [156, 64.2], [164, 61], [171, 58.8], [176, 58],
    [189.4, 58], [191, 59.6], [191, 72], [174, 74], [171, 79.4], [170, 88], [166.2, 93], [163.4, 102], [162, 107.5], [162.6, 110], [164.4, 113.4], [161, 118], [154.6, 119.2],
    [121, 104.4], [85.6, 104.8], [70.6, 121.4], [66, 126], [53.6, 131.6], [52, 130]], FRAME, 0.013,
  [[[133, 83.5], [151.2, 80.2], [153, 84.6], [150, 90.4], [144.4, 103], [131, 97], [131.2, 91]]]),
  // 어깨판과 잇는 판
  slab([[45, 90.8], [53, 89], [53, 97.8], [47.6, 98.8], [45, 98.8]], 0.036, 0.006),
];
const buildToe = () => [
  slab([[53.2, 128], [66, 121], [70.6, 120], [69.6, 126], [68, 134.6], [66.4, 136], [57.6, 138.8], [54.6, 138.4], [53.2, 136.4]], 0.038, 0.007),
];
/** 개머리 위의 미끄럼 막이와 걸쇠 */
const buildStockDark = () => [
  slab([[33.6, 93], [85.2, 82], [85.2, 84.4], [34, 95.4]], 0.032, 0.005),
  slab(smoothOutline([[93.2, 81.8], [95, 79.6], [100, 79.6], [101.4, 81.4], [101, 84.4], [94.2, 85]], 40), 0.036, 0.008),
  slab(smoothOutline([[101, 79.4], [103.4, 77.8], [108, 77], [109.8, 78.4], [109.4, 82], [101.6, 84]], 40), 0.036, 0.008),
  ...plate([[88, 98.6], [120, 98.6], [120, 99.4], [88, 99.4]], FRAME + 0.0012, 0.01, 0.001),
  ...plate([[55.4, 92], [84.6, 86.2], [84.6, 87], [55.4, 92.8]], FRAME + 0.0012, 0.01, 0.001),
];
/** 어깨판 앞과 엄지 구멍 뒤의 둥근 꼭지, 방아쇠 옆의 작은 핀 */
const buildKnobs = () => [
  rod([47.4, 127, -0.026], [47.4, 127, 0.026], 0.02), rod([132, 87, -0.03], [132, 87, 0.03], 0.02),
  ...sides((side) => [screw(175.4, 84.4, side * 0.019, 0.011)]),
];
const buildStockRed = () => [slab([[45.6, 101], [48.2, 101], [48.8, 102.4], [48.8, 108.4], [47.4, 110.4], [45.6, 111]], 0.03, 0.006)];

/** 손잡이 양옆의 도톰한 고무 */
const buildGrip = () => [
  slab([[153.6, 80.4], [170.6, 79.8], [169.8, 88], [166, 93.2], [163.2, 102], [161.8, 107.4], [162.4, 111.4], [157, 113.4], [146, 108.6], [145, 104.2], [150.6, 91], [153.8, 84.6]], 0.06, 0.018),
];
const buildGripLines = () => Array.from({ length: 6 }, (_, i) => {
  const [px, py] = [153.8 - i * 1.35, 87.4 + i * 3.2];
  return plate([[px, py], [px + 9.4, py + 1.8], [px + 9.1, py + 2.6], [px - 0.3, py + 0.8]], 0.0615, 0.01, 0.001);
}).flat();

/** 방아쇠울과 손잡이 밑에서 기관부로 이어지는 막대 */
const buildGuard = () => [
  slab([[166, 85.4], [171.4, 85.4], [173.2, 88], [176, 89.6], [193, 89.6], [193, 92.9], [175, 92.9], [170, 90.6], [166, 92.4]], 0.034, 0.008),
  slab([[152.8, 114.6], [154, 112.6], [156, 112], [159.2, 114], [183, 114.2], [183, 119.6], [155, 119.9], [152.6, 117.4]], 0.04, 0.009),
  slab(rect(181, 115, 197, 119), 0.034, 0.006),
];
const buildTrigger = () => [trigger([[175, 77, 5.8], [174.8, 80, 5.6], [175.2, 83.4, 5], [176.6, 86.2, 3.8], [178, 88.2, 1.8]], 0.028)];

/** 기관부. 아래쪽 뒤가 비스듬히 깎였다 */
const buildReceiver = () => [
  slab([[167, 74.4], [226, 74.4], [226, 121.6], [207, 122.6], [199, 122.4], [195.4, 120.4], [194.2, 117], [194.2, 108.4], [190.8, 107], [190.8, 90], [196.6, 80.2], [196, 79.2], [167, 79.2]], BODY, 0.009),
  ...plate([[192.6, 95], [203.6, 96.6], [203.6, 111.6], [195.6, 114.4], [195.6, 106], [192.6, 104.6]], BODY + 0.006, 0.02, 0.004),
  ...plate([[198.4, 81], [210.6, 78.8], [211.4, 86], [203.6, 94], [193.4, 91.8]], BODY + 0.006, 0.02, 0.004),
];
const buildReceiverRed = () => [
  slab([[189.8, 94], [191.6, 94], [191.6, 103], [194.8, 104.4], [195, 108], [193.4, 109], [189.8, 109]], 0.032, 0.005),
];
/** 전선이 지나가는 어두운 자리 */
const buildHoseBay = () => [
  slab([[212.6, 78], [225, 78], [225, 121], [221, 125.4], [213, 127.2], [207.4, 124], [205, 119], [205, 97], [212, 89]], BODY + 0.008, 0.008),
];
const HOSES = [
  [[214, 77.6, 0.072], [214.6, 83, 0.088], [212, 88.6, 0.094], [207, 93.6, 0.094], [204.2, 98.2, 0.094], [205.2, 101.8, 0.094], [209, 103.3, 0.094], [213, 101.4, 0.096], [215.8, 96.8, 0.098]],
  [[219.6, 77.6, 0.072], [219.2, 83, 0.088], [216, 89, 0.092], [210.8, 95, 0.086], [207.4, 100, 0.08], [206.8, 105.6, 0.084], [210, 109.2, 0.092], [213.8, 107.6, 0.096], [216.2, 104.6, 0.098]],
  [[206.4, 105, 0.072], [206.4, 111.6, 0.086], [208.4, 116.4, 0.092], [211.6, 117.8, 0.094], [214.4, 116, 0.096], [216.4, 113.2, 0.098]],
  [[205.6, 113, 0.072], [205.4, 119, 0.086], [208.2, 124, 0.092], [212, 125.7, 0.094], [215, 124.2, 0.096], [216.6, 122, 0.098]],
];
const buildHoses = () => sides((side) => HOSES.map((points) => hose(points, 0.0085, side)));
/** 전선 끝의 마디와 꽂는 자리 */
const HOSE_ENDS = HOSES.map((points) => points.at(-1));
const buildHoseBeads = () => sides((side) => HOSE_ENDS.flatMap(([px, py, z]) =>
  [0, 1.7, 3.4].map((step) => rod([px + step, py - step * 1.12, z], [px + step + 1, py - (step + 1) * 1.12, z], 0.015, side))));
const buildHosePlugs = () => sides((side) => HOSE_ENDS.flatMap(([px, py, z]) => [
  rod([px, py, z], [px + 5, py - 5.6, z], 0.011, side),
  rod([px + 4.6, py - 5.2, z], [px + 9, py - 9, z - 0.006], 0.021, side),
]));

/** 등줄기: 옆면이 비스듬한 밝은 강철 띠 */
const SPINE = [[163.4, 68.6], [168, 66.8], [174, 65.2], [181, 64.4], [191, 64.2], [193, 64.9], [312.4, 64.9], [316.2, 68.6]];
const slope = (py) => THREE.MathUtils.mapLinear(THREE.MathUtils.clamp(py, 64.2, 68.6), 64.2, 68.6, 0.68, 1);
const buildSpine = () => [lean(slab(SPINE, 0.077, 0.003), slope)];
const buildSpineTrim = () => [
  slab([[190.6, 59.8], [193, 60.4], [193, 66], [190.6, 66]], 0.045, 0.005),
  ...plate(rect(218.4, 76.2, 233.8, 77.7), BODY + 0.004, 0.03, 0.004), ...plate(rect(270.2, 76.2, 305.8, 77.7), BODY + 0.004, 0.03, 0.004),
  ...plate([[309.4, 76.2], [315.6, 76.2], [317, 77.7], [309.4, 77.7]], BODY + 0.004, 0.03, 0.004),
  ...plate([[167.8, 77.4], [168.4, 76.6], [175, 75.4], [175.2, 76.6], [168.6, 78]], BODY + 0.003, 0.02, 0.003),
  ...sides((side) => [screw(307.8, 69.4, side * (BODY + 0.004), 0.012), screw(163, 72.6, side * (FRAME + 0.002), 0.012), screw(200, 107.2, side * (BODY + 0.002), 0.009),
    screw(200, 97.8, side * (BODY + 0.002), 0.009)]),
];
/** 등줄기 밑을 받치는 윗몸체 */
const buildUpper = () => [
  slab([[164, 68.2], [316, 68.2], [324, 79.8], [214, 79.8], [212, 75.4], [170, 75.4], [164, 72]], BODY, 0.007),
];
const buildUpperDark = () => [
  ...plate(rect(170, 70.4, 233.6, 71.6), BODY + 0.0015, 0.01, 0.001), ...plate(rect(270.4, 70.4, 311.6, 71.6), BODY + 0.0015, 0.01, 0.001),
  ...plate(rect(306.8, 70.6, 308.8, 79.4), BODY + 0.006, 0.02, 0.003), ...plate([[311, 70.4], [312.4, 70.4], [317.6, 78.6], [316.2, 78.6]], BODY + 0.0015, 0.01, 0.001),
  ...plate(rect(187.6, 71.8, 188.2, 75), BODY + 0.0015, 0.01, 0.001), ...plate(rect(289, 71.8, 289.6, 76), BODY + 0.0015, 0.01, 0.001),
  // 붉은 창을 둘러싼 테
  ...plate(rect(234, 70.8, 270, 78), BODY + 0.008, 0.02, 0.004), slab(rect(321, 77.6, 345.6, 82.4), 0.075, 0.007), slab(rect(286, 59.4, 312, 61.4), 0.02, 0.003),
  ...plate([[294.6, 65.4], [304, 65.4], [305.4, 67], [303.6, 68], [295.6, 68]], 0.072, 0.02, 0.002),
];
/** 옆구리의 붉은 창 */
const buildModule = () => plate([[239, 72.2], [265, 72.2], [265.6, 72.8], [265.6, 76.4], [265, 77], [239, 77], [238.4, 76.4], [238.4, 72.8]], BODY + 0.013, 0.02, 0.003);
const buildModuleFrame = () => [
  ...plate(rect(234.4, 70.6, 269.6, 71.7), BODY + 0.014, 0.024, 0.003),
];
/** 윗면 덮개: 앞뒤로 나뉘고 이음매가 비스듬하다 */
const buildTopRear = () => [slab([[193, 60.8], [251.6, 60.8], [246.6, 65.8], [193, 65.8]], 0.042, 0.005)];
const buildTopFront = () => [slab([[252.4, 60.8], [317, 60.8], [317, 65.8], [247.4, 65.8]], 0.042, 0.005)];
const buildTopDark = () => [
  ...[214, 229, 243].flatMap((px) => plate(rect(px, 61.8, px + 0.7, 65), 0.0432, 0.01, 0.001)),
  ...plate(rect(194, 61, 249, 61.9), 0.0432, 0.01, 0.001),
];

/** 조준 장치: 뒤로 뻗은 통과 앞쪽 네모 틀 */
const buildScope = () => [
  rail(mirrored([[0.028, 53.5], [0.036, 54.4], [0.036, 58.8], [0.028, 59.7]]), 286.4, 321, 0.004),
  slab([[314.6, 60], [318, 56], [320, 54.2], [340.6, 54.2], [343.2, 56], [343.6, 58], [343.6, 64], [344.6, 65.6], [344.6, 75], [343, 77.8], [322.4, 77.8], [314.6, 67]], 0.062, 0.008,
    [[[319.6, 58.8], [338.2, 58.8], [338.2, 71], [333, 71], [331.6, 72.6], [327.4, 72.6], [326, 71], [319.6, 71]]]),
];
const buildScopeCore = () => [slab(rect(318, 57.6, 339.6, 73.4), 0.026, 0.004)];
/** 틀 안에 보이는 둥근 렌즈 통 */
const buildScopeBarrel = () => sides((side) => [
  new THREE.CylinderGeometry(0.035, 0.035, 0.12, 32).translate(X(323.8), Y(65), side * 0.016), new THREE.CylinderGeometry(0.03, 0.03, 0.12, 32).translate(X(333.8), Y(65), side * 0.016),
]);
const buildScopeTrim = () => [
  ...plate([[319, 57.4], [322, 56.8], [333, 56.8], [338.6, 57.6], [338.6, 58.3], [319, 58.3]], 0.064, 0.012, 0.002),
  ...plate(rect(322, 73.8, 338.4, 75), 0.064, 0.012, 0.002),
  ...sides((side) => [slab(rect(328, 60, 329.6, 70), 0.01, 0.002).translate(0, 0, side * 0.04), slab(rect(337, 60, 338, 70), 0.008, 0.002).translate(0, 0, side * 0.04)]),
];
const buildScopeDark = () => [
  rail(mirrored([[0.032, 53], [0.041, 54], [0.041, 59.2], [0.032, 60.2]]), 284.2, 287.4, 0.004),
  ...plate(rect(290, 58.2, 314, 59), 0.0372, 0.01, 0.001), ...sides((side) => [screw(306.4, 56.4, side * 0.032, 0.012), screw(341, 68, side * 0.058, 0.01)]),
  ...plate(rect(340.2, 56.6, 340.9, 76.4), 0.0632, 0.01, 0.001),
  slab(rect(331, 53.2, 335, 55), 0.03, 0.004),
];
/** 앞뒤로 보이는 렌즈 */
const buildLens = () => [slab(rect(344, 60, 345.2, 73), 0.042, 0.003), box(283.6, 54.8, 284.8, 58.4, 0.026, 0.003)];
const buildLensRim = () => [
  // 앞 렌즈를 둘러싼 테
  rail(mirrored([[0.05, 58], [0.05, 75]]), 343.4, 344.8, 0.003),
];

/** 위 모서리를 비스듬히 깎은 덮개의 단면 */
const SECTION = [[0.07, 80.4], [SHROUD, 86], [SHROUD, 117.4], [SHROUD - 0.012, 118.6]];
/** 비스듬한 위 모서리에 얇게 덧댄 띠 */
const chamfer = (left, right, lift = 0.004) => sides((side) => [
  rail([[0.0695, 80], [0.0695 + lift, 79.8], [SHROUD + lift, 86], [SHROUD, 86.4], [SHROUD - 0.01, 86], [0.066, 81]].map(([z, py]) => [side * z, py]), left, right, 0.0015)]);
/** 앞 끝을 아래로 갈수록 뒤로 물린다 */
function rake(g) {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    if (p.getX(i) > X(300)) p.setX(i, p.getX(i) - Math.max(0, (96 - p.getY(i) * SCALE - 86) * 0.00135));
  }
  return g;
}
/** 탄창 뭉치 */
const buildMagazine = () => [
  rail(mirrored([[0.068, 80.8], [SHROUD - 0.004, 86.4], [SHROUD - 0.004, 124], [SHROUD - 0.03, 128.6]]), 229, 273, 0.005),
  ...plate([[231.6, 87], [271.6, 87], [271.6, 126.4], [231.6, 126.4]], SHROUD, 0.012, 0.003),
];
const buildCollar = () => [
  rail(mirrored([[0.068, 80.6], [SHROUD, 86.2], [SHROUD, 124.6], [SHROUD - 0.03, 128.8]]), 223, 230.4, 0.006),
];
const buildMagazineTrim = () => [
  ...plate(rect(233.6, 106.4, 247.6, 107.4), SHROUD + 0.004, 0.016, 0.002), ...plate(rect(236.6, 113.1, 260, 114.1), SHROUD + 0.004, 0.016, 0.002),
  ...plate(rect(236.6, 120, 271, 121), SHROUD + 0.004, 0.016, 0.002),
  ...sides((side) => [new THREE.CylinderGeometry(0.017, 0.017, 0.41, 20).rotateZ(Math.PI / 2).translate(X(251.4), Y(127.8), side * (SHROUD - 0.012)),
    screw(234.4, 119, side * SHROUD, 0.011), screw(226.8, 122.4, side * SHROUD, 0.013), screw(234, 90.4, side * SHROUD, 0.011), screw(269.4, 90.4, side * SHROUD, 0.011)]),
];
const buildMagazineDark = () => [
  // 옆면의 비스듬한 이음매와 세로 홈
  ...plate([[232.6, 100.6], [241.6, 100.6], [260.6, 110], [260.6, 111], [241.4, 101.6], [232.6, 101.6]], SHROUD + 0.0014, 0.01, 0.001),
  ...plate(rect(248.4, 113, 249, 126), SHROUD + 0.0014, 0.01, 0.001), ...plate(rect(261, 88, 261.6, 126), SHROUD + 0.0014, 0.01, 0.001),
  ...plate(rect(236, 87, 269.6, 89.4), SHROUD + 0.0014, 0.01, 0.001), ...plate(rect(230.4, 82, 231.4, 126), SHROUD + 0.0008, 0.02, 0.001),
  ...plate(rect(272.4, 82, 273.6, 126), SHROUD - 0.0005, 0.03, 0.001),
  ...[224.6, 226.6, 228.6].flatMap((px) => plate(rect(px, 88, px + 0.6, 118), SHROUD + 0.0012, 0.01, 0.001)),
  // 비스듬한 면에 파인 걸쇠 자리
  ...chamfer(246.4, 259, 0.0052),
];
const buildMagazineBand = () => [[225.4, 228.8], [229.8, 233.8], [235.2, 240], [241.2, 245.8], [259.6, 263], [264, 269.6], [270.4, 273]].flatMap(([a, b]) => chamfer(a, b));
const buildLatch = () => sides((side) => [
  rail([[0.085, 81.2], [0.091, 81], [0.111, 84], [0.106, 84.4]].map(([z, py]) => [side * z, py]), 249, 256.4, 0.0015)]);

/** 총열 덮개. 앞 끝이 비스듬하다 */
const buildShroud = () => [rake(rail(mirrored(SECTION), 273, 327, 0.005))];
const buildShroudBand = () => [...chamfer(274, 286), ...chamfer(314, 326.6)];
const buildShroudMark = () => chamfer(286, 314);
const buildShroudTrim = () => [
  ...plate(rect(274.6, 116.4, 322, 117.8), SHROUD + 0.004, 0.02, 0.003),
  ...sides((side) => [279.2, 298, 317].map((px) => screw(px, 116.2, side * (SHROUD + 0.002), 0.017))),
];
const buildShroudDark = () => plate([[309, 104.4], [323, 104.4], [323, 105], [309, 105]], SHROUD + 0.0012, 0.01, 0.001);

/** 총열 덮개 밑의 앞손잡이 */
const buildForegrip = () => [
  rail(mirrored([[SHROUD - 0.004, 117.6], [SHROUD - 0.004, 122.6], [SHROUD - 0.022, 126.4]]), 274, 322, 0.006),
];
const buildForegripDark = () => [
  ...Array.from({ length: 7 }, (_, i) => box(274.6 + i * 6.6, 125.4, 279.8 + i * 6.6, i % 6 ? 129.8 : 130.6, SHROUD - 0.024, 0.014)),
  ...[284, 293, 302, 311].flatMap((px) => plate(rect(px, 119, px + 0.6, 125), SHROUD - 0.0028, 0.01, 0.001)),
  // 총열 사이를 메우는 판과 맨 아래 받침
  slab(rect(316, 83.6, 331, 125.4), 0.075, 0.004), slab(rect(330, 83.6, 343, 125.4), 0.012, 0.003),
  ...BARREL_ROWS.slice(1).map((row) => box(330, row - 7.2, 343, row - 3.9, 0.075, 0.004)), slab(rect(318, 125, 339.4, 127.8), 0.094, 0.006),
];

/** 총열 여덟 개를 같은 모양으로 놓는다 */
const eachBarrel = (make) => BARREL_ROWS.flatMap((row) => both((side) => make(Y(row)).map((g) => g.translate(0, 0, side * BARREL_Z)))).flat();
const buildBarrels = () => eachBarrel((y) => [
  tube([[318, 0.04], [318, 0.053], [339, 0.053], [340.2, 0.047], [341.4, 0.055], [346.6, 0.055], [348.8, 0.0525], [350.4, 0.047], [351.3, 0.04], [351.6, BORE + 0.004],
    [351, BORE], [350.4, BORE]], y),
]);
/** 총열 속의 안쪽 벽. 앞에서 뒤로 적어 면이 안을 향한다. 깊은 곳은 빛이 닿지 않는다 */
const buildBores = () => eachBarrel((y) => [tube([[350.6, BORE], [345, BORE]], y)]);
const buildVoids = () => eachBarrel((y) => [tube([[345, BORE], [333, BORE]], y), plug(334, BORE + 0.001, y)]);
const buildBarrelTrim = () => sides((side) => BARREL_ROWS.map((row) => screw(333, row + 0.6, side * (BARREL_Z + 0.05), 0.011)));

const DEFAULT_DECALS = [
  ['maker', 0.38, 0.0557, 294, 99.6, SHROUD + 0.0012, THREE.MathUtils.degToRad(35)],
  ['model', 0.085, 0.02, 199, 86.8, BODY + 0.0072],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {Record<string, string>} [options.surfaces] 부품 표면 { 부품 이름: 표면 }
 * @param {[string, ...number[]][]} [options.decals] 덧붙일 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildZhuoParts({ surfaces = {}, decals = [] } = {}) {
  const parts = [
    ['pad', 'grip', buildPad(), 0.18],
    ['frame', 'frame', buildFrame(), 0.3],
    ['toe', 'shell', buildToe(), 0.25],
    ['accent', 'red', [...buildStockRed(), ...buildReceiverRed()], 0.3],
    ['grip', 'grip', buildGrip(), 0.18],
    ['guard', 'shell', buildGuard(), 0.25],
    ['trigger', 'red', buildTrigger(), 0.3],
    ['receiver', 'frame', buildReceiver(), 0.3],
    ['upper', 'shell', buildUpper(), 0.3],
    ['spine', 'steel', buildSpine(), 0.4],
    ['module', 'red', buildModule(), 0.3],
    ['module-frame', 'trim', buildModuleFrame(), 0.3],
    ['top-rear', 'shell', buildTopRear(), 0.3],
    ['top-front', 'frame', buildTopFront(), 0.3],
    ['scope', 'scope', buildScope(), 0.3],
    ['scope-core', 'scope', buildScopeCore(), 0.3],
    ['scope-barrel', 'scope', buildScopeBarrel(), 0.3],
    ['lens', 'lens', buildLens(), 0.3],
    ['collar', 'shell', buildCollar(), 0.3],
    ['magazine', 'shroud', buildMagazine(), 0.3],
    ['shroud', 'shroud', buildShroud(), 0.35],
    ['band', 'steel', [...buildMagazineBand(), ...buildShroudBand(), ...buildLatch()], 0.4],
    ['mark', 'steel', buildShroudMark(), 0.4],
    ['foregrip', 'shell', buildForegrip(), 0.25],
    ['barrels', 'barrel', buildBarrels(), 0.4],
    ['hoses', 'trim', buildHoses(), 0.3],
    ['trim', 'trim', [...buildSpineTrim(), ...buildScopeTrim(), ...buildMagazineTrim(), ...buildShroudTrim(), ...buildHoseBeads(), ...buildBarrelTrim(),
      ...plate([[57.4, 135], [64, 132.6], [64, 134], [58, 136.2]], 0.0392, 0.012, 0.002), ...buildKnobs()], 0.3],
    ['dark', 'dark', [...buildPadLines(), ...buildStockDark(), ...buildGripLines(), ...buildHoseBay(), ...buildHosePlugs(), ...buildUpperDark(), ...buildTopDark(),
      ...buildScopeDark(), ...buildLensRim(), ...buildMagazineDark(), ...buildShroudDark(), ...buildForegripDark(), ...buildBores()], 0.3],
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface: surfaces[name] ?? surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.14, strength: 1.5 });

  parts.push({ name: 'void', geometry: mergeGeometries(buildVoids().map((g) => finish(g, 1))), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries([...DEFAULT_DECALS, ...decals].flatMap((item) => place(DECALS, ...item))).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeZhuo(outputPath) {
  const { decal, ...surfaces } = await buildZhuoTextures();
  await writeModel(outputPath, 'zhuo', buildZhuoParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/zhuo.glb');
  await writeZhuo(output);
  const { size } = await stat(output);
  console.log(`models/zhuo.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
