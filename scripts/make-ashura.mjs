// 쓰나미 아슈라 모델 만들기: 도형을 조립해 models/ashura.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:ashura 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildAshuraTextures, DECALS } from './ashura-textures.mjs';
import { both, createShapes, finish, roll, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const AXIS = 84.5;
export const BARREL_Y = Y(AXIS);
const BORE = 0.026;
const BARREL = 0.064;
const BODY = 0.066; // 몸체 두께의 절반
const FORE = 0.062; // 총열 밑 앞덮개
const HOUSING = 0.064; // 조준 장치

const { slab, screw, box, rail, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
/** 오른쪽 절반의 단면 [z, 화소 y] 을 좌우로 펼친다 */
const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.003) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);
/** 총열 축을 따라 두른 고리 */
const band = (left, right, radius, py = AXIS) =>
  tube([[left, radius - 0.01], [left, radius - 0.002], [left + 0.3, radius], [right - 0.3, radius], [right, radius - 0.002], [right, radius - 0.01]], Y(py));

/** 어깨판: 가운데가 잘록한 고무판 */
const buildPad = () => [
  slab(smoothOutline([[32.4, 87], [33.4, 84.8], [37.6, 83.2], [42.8, 82], [46, 83.6], [46.8, 87], [46.6, 95], [46.6, 107], [46.8, 116], [46.2, 121.8],
    [43, 123.5], [38, 123.2], [35.3, 121], [35.4, 114.6], [36.4, 108], [36, 100], [34.2, 93.4]], 60), 0.07, 0.02),
];

/** 개머리: 볼 받침을 얹은 틀. 어깨판과의 사이와 앞쪽 고리가 뚫려 있다 */
const buildStock = () => [
  slab([[55.6, 90], [95.6, 90], [95.6, 101.8], [85, 101.8], [82, 103], [80.4, 105.4], [80, 108], [80, 118], [65, 118], [64, 119], [55.6, 119]], 0.048, 0.007),
  slab(rect(46, 91, 57, 98), 0.03, 0.005, [rect(51.2, 92.8, 55, 95.6).reverse()]),
  slab(rect(46, 115.8, 57, 118.6), 0.028, 0.006),
  slab([[66, 110], [83, 110], [84.6, 111.4], [84.6, 119.6], [83, 121.2], [67.6, 121.2], [66, 119.6]], 0.031, 0.004, [rect(80.2, 111.8, 83.1, 119.2).reverse()]),
  slab(rect(66, 117.6, 79.8, 121.4), 0.041, 0.006),
];
/** 볼 받침 */
const buildCheek = () => [
  slab(smoothOutline([[52, 82.6], [53.2, 79.4], [57.6, 77.6], [74, 77.4], [91, 77.6], [95.2, 79.4], [96.5, 82.6], [95.2, 85.4], [91, 86.6], [74, 86.8], [57.6, 86.6], [53.2, 85.4]], 60), 0.06, 0.027),
];
const buildStockTrim = () => [
  slab(rect(56, 88.8, 95.4, 90.4), 0.05, 0.004),
  ...plate(rect(67, 93.2, 85, 94.8), 0.0495, 0.012, 0.002),
  ...plate(rect(65, 107, 79.8, 108.4), 0.0495, 0.012, 0.002),
  ...plate(rect(56, 114.6, 63, 116.2), 0.0495, 0.012, 0.002),
  ...sides((side) => [screw(74.6, 110.8, side * 0.047, 0.011), screw(97.9, 94.4, side * 0.035, 0.013), screw(110.6, 97, side * 0.035, 0.009),
    screw(46.8, 90, side * 0.02, 0.01), screw(46.8, 115, side * 0.02, 0.01)]),
  tube([[102, 0.028], [104, 0.036], [110, 0.036]], Y(93)),
];
/** 목을 덮은 밝은 통 */
const buildSleeve = () => [tube([[109.4, 0.034], [109.6, 0.041], [118, 0.041], [118.8, 0.036], [120, 0.034]], Y(93))];
const buildStockDark = () => [
  slab([[59, 85.6], [93, 85.6], [94, 89.4], [58, 89.4]], 0.044, 0.004),
  ...plate(rect(56.6, 99.6, 94.8, 101), 0.0492, 0.012, 0.002),
  ...plate(rect(65, 101.4, 65.8, 117), 0.0492, 0.012, 0.002),
  slab([[57.8, 118.6], [62.2, 118.6], [62.2, 126], [63, 126.8], [63, 128.6], [57, 128.6], [57, 126.8], [57.8, 126]], 0.021, 0.005),
];
/** 몸체와 개머리를 잇는 목 */
const buildNeck = () => [
  slab([[94, 91], [103, 91], [104.6, 93], [120, 93], [120, 98.8], [94, 98.8]], 0.036, 0.007),
];

/** 기관부: 뒤쪽 덩어리와 앞으로 뻗은 옆벽 */
const buildBody = () => [
  slab([[118.2, 92.4], [121.6, 88.2], [158.6, 88.2], [158.6, 99.4], [119.2, 99.4], [118.6, 98.8]], BODY, 0.01),
  slab([[156, 84], [207, 84], [207, 88], [212, 90], [212, 100.6], [186, 100.6], [186, 98.2], [156, 98.2]], BODY - 0.006, 0.007),
  ...plate([[158, 85.6], [186.4, 85.6], [188, 84.6], [196, 84.6], [198.4, 88.6], [158, 88.6]], BODY, 0.02, 0.004),
  ...plate([[134, 92.4], [155.4, 92.4], [155.4, 95.4], [134, 95.4]], BODY + 0.004, 0.02, 0.004),
];
/** 손잡이와 방아쇠가 달리는 아래 몸체 */
const buildLower = () => [
  slab([[119, 98.6], [158.6, 98.6], [158.6, 101.6], [155.6, 105.6], [140.4, 105.6], [134, 104.2], [122, 102.4]], BODY - 0.003, 0.008),
  ...plate([[134, 99.8], [156.6, 99.8], [156.6, 101], [154, 103.4], [134, 103.4]], BODY + 0.001, 0.02, 0.004),
];
const buildBodyTrim = () => [
  ...plate(rect(134.4, 96, 155.4, 97), BODY + 0.003, 0.012, 0.002),
  ...plate(rect(160.6, 93, 197, 94), BODY - 0.002, 0.014, 0.002),
  ...plate(rect(160.6, 96, 184.6, 97), BODY - 0.002, 0.014, 0.002),
  ...sides((side) => [screw(130.4, 95, side * (BODY - 0.004), 0.012), screw(150.4, 101.6, side * (BODY - 0.001), 0.012), screw(189.6, 87.2, side * (BODY - 0.004), 0.011),
    screw(123.6, 99.4, side * (BODY - 0.005), 0.009)]),
];
const buildBodyDark = () => [
  ...plate([[141, 88.6], [155.6, 88.6], [153.8, 91.4], [142.4, 91.4]], BODY + 0.0015, 0.012, 0.001),
  ...plate(rect(133, 89, 133.7, 98.6), BODY + 0.0015, 0.012, 0.001),
  ...plate(rect(161.6, 89, 197, 91.8), BODY - 0.0045, 0.012, 0.001),
  ...plate(rect(156.6, 84.6, 159.4, 101), BODY + 0.006, 0.03, 0.004),
  slab(rect(158, 97.6, 188, 99.8), 0.046, 0.004),
  // 방아쇠를 감싸는 앞쪽 울과 그 앞의 지렛대
  slab([[147.4, 105], [156, 105], [155.6, 108], [152, 111.4], [147.6, 114.4], [146, 115], [141.4, 115], [141.2, 114], [144.6, 113.4], [147, 111.4], [148, 108.6]], 0.03, 0.006),
  slab([[156.6, 101.6], [160, 102.4], [158.4, 114.8], [156, 114.8]], 0.022, 0.005),
];

/** 노리쇠: 뒤로 튀어나온 뭉치와 은빛 통, 손잡이 */
const buildBolt = () => [
  tube([[154, 0], [154, 0.04], [155, 0.045], [209, 0.045], [209, 0]], BARREL_Y),
  tube([[143.4, 0], [143.4, 0.024], [144.2, 0.03], [147.4, 0.03], [148.2, 0.024], [150, 0.024], [150.8, 0.033], [154.6, 0.033], [154.6, 0]], BARREL_Y),
  ...sides((side) => [new THREE.CylinderGeometry(0.013, 0.015, 0.05, 24).rotateX(Math.PI / 2).translate(X(148), Y(85.8), side * 0.05)]),
];
const buildBoltDark = () => [
  tube([[148, 0.026], [150.6, 0.026]], BARREL_Y),
  slab([[143, 86.4], [157, 86.4], [157, 89], [146, 89]], 0.036, 0.005),
];
/** 노리쇠 통 위의 밝은 판 */
const buildLabel = () => [slab([[176, 79.6], [194, 79.6], [194.6, 80.2], [194.6, 83.4], [175.4, 83.4], [175.4, 80.2]], 0.05, 0.006)];

/** 총열 밑 앞덮개. 기관부와 맞닿는 뒤쪽은 따로 만든다 */
const buildCollar = () => [slab([[198, 89.6], [212, 89], [212, 103.9], [198, 100.8]], FORE + 0.001, 0.007)];
const buildFore = () => [
  slab([[211, 89], [336, 89], [336, 97.8], [294.4, 97.8], [293.4, 96.8], [282, 96.8], [281.2, 98], [281.2, 105], [278, 105.6], [275, 104.2], [213, 104.2], [211, 103.8]], FORE, 0.009),
];
const buildForeTrim = () => [
  ...[[231.4, 234.2], [264.8, 267.8]].map(([left, right]) => slab(rect(left, 88.8, right, 104.6), FORE + 0.004, 0.005)),
  ...plate([[287, 91.6], [325, 91.6], [327, 93], [325, 94.4], [287, 94.4]], FORE + 0.004, 0.02, 0.004),
];
const buildForeDark = () => [
  // 아래쪽의 어두운 층
  slab([[196, 100], [214, 101.4], [276, 101.4], [276, 104.8], [214, 104.8], [198, 101.6]], FORE + 0.0015, 0.004),
  slab(rect(294, 97.2, 326, 99.4), 0.036, 0.004),
  ...[303.4, 324.6].map((px) => slab(rect(px - 0.8, 96.8, px + 0.8, 101.4), 0.05, 0.004)),
  ...sides((side) => [screw(332, 94, side * (FORE - 0.006), 0.017), screw(236.4, 102.4, side * (FORE - 0.005), 0.01)]),
];

/** 접어 넣은 받침 다리 뭉치. 앞 끝이 둥글다 */
const buildPack = () => [
  slab([[282, 99.8], [325, 99.4], [329.4, 100.2], [332.6, 102.6], [334.2, 106], [333.4, 109.4], [330.6, 111.4], [326, 112.4], [283, 112.4], [279.6, 109], [280, 103.4]], 0.056, 0.016),
  slab([[277.4, 109.6], [279.4, 108], [290, 108], [290, 112.8], [279, 112.8], [277.4, 111.6]], 0.05, 0.008),
  slab(rect(276, 100, 286, 109), 0.036, 0.006),
];
const buildPackTrim = () => [
  slab([[283.4, 112], [325, 112], [327.4, 113.4], [327.4, 114.8], [283.4, 114.8]], 0.034, 0.005),
  ...plate([[290, 103], [326, 103], [328, 105.4], [326, 108.2], [298, 108.2], [295, 109.4], [290, 109.4]], 0.0595, 0.02, 0.004),
  ...sides((side) => [screw(283.6, 106, side * 0.05, 0.016)]),
];
const buildPackDark = () => [
  ...plate(rect(288, 101.4, 297, 102.4), 0.0572, 0.012, 0.001),
  ...plate(rect(288, 110.2, 326, 111.2), 0.0572, 0.012, 0.001),
  ...plate(rect(287.6, 102, 288.6, 110.4), 0.0572, 0.012, 0.001),
];

/** 굵은 총열. 끝은 둥글게 오므라들고 그 안쪽에 총구가 있다 */
const buildCoupling = () => [tube([[208, 0.04], [211, 0.046], [214, 0.058], [219, 0.058], [221, 0.054], [226, 0.054]], BARREL_Y)];
const buildBarrel = () => [tube([[225.6, 0.054], [225.6, BARREL], [302.3, BARREL]], BARREL_Y)];
const buildBarrelFront = () => [tube([[302.3, BARREL], [344.9, BARREL]], BARREL_Y)];
const buildMuzzle = () => [
  tube([[344.9, BARREL], [348, 0.0635], [350, 0.061], [351.4, 0.055], [352, 0.046], [352, 0.036], [351, BORE + 0.004], [351, BORE]], BARREL_Y),
];
/** 질감을 돌려 감을 부품 */
const ROUND = ['coupling', 'barrel', 'barrel-front', 'muzzle'];
const buildBarrelDark = () => [
  // 총열 속: 빛을 받아 번쩍이지 않게 어둡게 둔다
  pipe(300, 351.2, BORE + 0.006, BORE, BARREL_Y),
  band(212.6, 214.4, 0.0595), band(217, 218.6, 0.0605), band(225, 228.4, BARREL + 0.0025), band(274, 275, BARREL + 0.001), band(280.4, 281.4, BARREL + 0.001),
  band(302, 302.6, BARREL + 0.001), band(344.6, 345.2, BARREL + 0.001),
  // 노리쇠 통에서 총열로 넘어가는 전선
  ...sides((side) => [new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[194, 80.4, 0.03], [199, 79.7, 0.036], [203.6, 80.6, 0.043], [207.4, 83.4, 0.053], [210, 87.6, 0.06]]
    .map(([px, py, z]) => new THREE.Vector3(X(px), Y(py), side * z))), 40, 0.006, 10)]),
];
const buildBarrelTrim = () => [
  band(275, 280.4, BARREL + 0.003),
  slab([[225.6, 78.4], [226.4, 76.8], [228, 76.8], [228.6, 78.4]], 0.014, 0.003),
  ...sides((side) => [screw(346.8, 86, side * (BARREL - 0.008), 0.011)]),
];

/** 윗레일 */
const buildRail = () => [
  rail(mirrored([[0.034, 71], [0.041, 71.8], [0.041, 74.4], [0.034, 75.2], [0.034, 77.4]]), 147, 276, 0.004),
  slab([[136.6, 71.6], [138, 70.4], [141, 70.8], [142, 72], [148, 71.8], [148, 77], [142.6, 77], [141.4, 78], [138.4, 78], [136.6, 76.4]], 0.045, 0.007),
  slab([[275, 71.4], [283.6, 71.4], [284, 72.6], [283, 76], [280.6, 77.8], [275, 77.8]], 0.045, 0.006),
  slab([[147, 76.6], [195, 76.6], [195, 78.8], [149, 78.8]], 0.03, 0.004),
];
const buildRailDark = () => [
  ...plate(rect(174, 75.4, 250, 76.6), 0.0355, 0.01, 0.001),
  ...Array.from({ length: 6 }, (_, i) => box(245.4 + i * 5, 70.3, 247.6 + i * 5, 71.8, 0.034, 0.003)),
  ...sides((side) => [screw(279.6, 74.6, side * 0.038, 0.016), screw(139.6, 74.2, side * 0.038, 0.018)]),
  ...[152, 196, 240, 268].map((px) => slab(rect(px, 77, px + 5, 80), 0.022, 0.004)),
];
const buildRailTrim = () => sides((side) => [251.8, 254.8].map((px) => screw(px, 74.4, side * 0.0375, 0.0105)));

/** 조준 장치: 뒤쪽 조작부, 잿빛 통, 검붉은 앞쪽 통 */
const buildSensor = () => [
  slab([[160.6, 57], [161.8, 55.8], [170.6, 55.8], [170.6, 66.2], [162, 66.2], [160.6, 65]], HOUSING - 0.004, 0.009),
  slab([[161, 65.4], [196.4, 65.4], [196.4, 71.6], [163, 71.6], [161, 70]], 0.05, 0.006),
];
/** 조준 장치 앞쪽을 받치는 판 */
const buildSensorMount = () => [slab([[195.6, 65.4], [228, 65.4], [228, 70.6], [226, 71.6], [195.6, 71.6]], 0.049, 0.006)];
const buildHousing = () => [
  slab(rect(173.6, 55.6, 198, 68.4), HOUSING, 0.01),
];
const buildHood = () => [
  slab([[196.6, 57], [240.4, 57], [242.6, 58.8], [242.6, 67.6], [240.4, 69.6], [196.6, 69.6]], HOUSING + 0.002, 0.011),
];
const buildSensorDark = () => [
  slab(rect(170, 56.4, 174.2, 69), HOUSING - 0.007, 0.004),
  ...plate(rect(170.8, 56.2, 172, 68), HOUSING - 0.001, 0.02, 0.003),
  ...plate(rect(162, 66.4, 171, 67.2), 0.052, 0.012, 0.001),
  tube([[159.2, 0], [159.2, 0.036], [160, 0.042], [161.4, 0.042], [161.4, 0]], Y(61.6)),
  ...plate(rect(196.4, 57.8, 197.2, 68.6), HOUSING + 0.0035, 0.012, 0.001),
  // 앞 창을 둘러싼 테
  slab(rect(242, 59.2, 243.2, 68), 0.052, 0.003),
];
const buildSensorTrim = () => [
  ...plate(rect(175, 67.4, 196, 68.2), HOUSING + 0.0015, 0.012, 0.001),
  ...plate([[161.6, 60.8], [163, 60.4], [165.4, 61], [165.4, 62.4], [162, 62.6]], HOUSING, 0.014, 0.003),
  slab(rect(162, 55.2, 165, 56.4), 0.044, 0.003), slab(rect(166.4, 55.2, 169.2, 56.4), 0.044, 0.003), slab(rect(171.2, 55.2, 172.8, 56.8), 0.044, 0.003),
  ...sides((side) => [screw(186.4, 61.6, side * (HOUSING - 0.007), 0.008)]),
];
/** 앞뒤의 붉은 창 */
const buildLens = () => [
  slab(rect(242.6, 60.4, 243.6, 66.8), 0.042, 0.003),
  tube([[159, 0], [159, 0.03], [160, 0.03], [160, 0]], Y(61.6)),
];

/** 손잡이와 받침 */
const buildGrip = () => [
  slab([[120, 100.4], [134.6, 100.4], [132.4, 106.6], [130.4, 112.6], [129.4, 118], [127.4, 123], [126.6, 130.4], [109.4, 123.2], [112.8, 116], [115, 111], [119, 106.6], [120.8, 103.6]], 0.058, 0.018),
  slab([[129, 112.2], [131.4, 113], [133.8, 112.4], [134.8, 113.6], [133.6, 115.4], [129, 115]], 0.027, 0.006),
];
const buildGripLines = () => [0, 1, 2, 3, 4].flatMap((i) => {
  const [px, py] = [124.4 - i * 1.7, 106 + i * 3.6];
  return plate([[px, py], [px + 5.4, py + 1.8], [px + 5.2, py + 2.8], [px - 0.3, py + 1]], 0.06, 0.014, 0.002);
});
const buildGripBase = () => [
  slab([[105, 126.4], [106.8, 122.4], [108.4, 121.8], [129, 130.6], [127.8, 134.4], [126.4, 135.4], [105.4, 127.4]], 0.06, 0.009),
  slab([[110.6, 129], [115.8, 131], [114.4, 136.4], [112.8, 136.8], [108.6, 135], [108.8, 133]], 0.03, 0.008),
];
const buildTrigger = () => [
  trigger([[137.6, 104.4, 3.6], [138.4, 106.6, 3.2], [139.2, 108.6, 2.6], [139.6, 110.4, 2], [139.4, 112, 1.3]], 0.026),
];

const DEFAULT_DECALS = [
  ['maker', 0.27, 0.0422, 249, 95.2, FORE + 0.0012],
  ['name', 0.16, 0.0267, 306, 93, FORE + 0.0052],
  ['serial', 0.09, 0.0156, 74, 97.4, 0.0492],
  ['sensor', 0.19, 0.0372, 219, 63.4, HOUSING + 0.0032],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {Record<string, string>} [options.surfaces] 부품 표면 { 부품 이름: 표면 }
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildAshuraParts({ surfaces = {}, decals = DEFAULT_DECALS, sheet = DECALS, extra = [] } = {}) {
  const parts = [
    ['pad', 'grip', buildPad(), 0.18],
    ['stock', 'shell', buildStock(), 0.25],
    ['cheek', 'pad', buildCheek(), 0.4],
    ['neck', 'polymer', buildNeck(), 0.2],
    ['sleeve', 'silver', buildSleeve(), 0.3],
    ['body', 'body', buildBody(), 0.3],
    ['lower', 'body', buildLower(), 0.3],
    ['bolt', 'silver', buildBolt(), 0.4],
    ['label', 'label', buildLabel(), 0.4],
    ['collar', 'shell', buildCollar(), 0.3],
    ['fore', 'shell', buildFore(), 0.3],
    ['fore-trim', 'body', buildForeTrim(), 0.25],
    ['pack', 'polymer', buildPack(), 0.25],
    ['pack-trim', 'shell', buildPackTrim(), 0.25],
    ['coupling', 'barrel', buildCoupling(), 1.3],
    ['barrel', 'barrel', buildBarrel(), 1.3],
    ['barrel-front', 'barrel', buildBarrelFront(), 1.3],
    ['muzzle', 'barrel', buildMuzzle(), 1.3],
    ['barrel-trim', 'barrel', buildBarrelTrim(), 0.4],
    ['rail', 'polymer', buildRail(), 0.25],
    ['sensor', 'body', buildSensor(), 0.25],
    ['sensor-mount', 'body', buildSensorMount(), 0.25],
    ['housing', 'housing', buildHousing(), 0.4],
    ['hood', 'hood', buildHood(), 0.4],
    ['lens', 'lens', buildLens(), 0.3],
    ['grip', 'grip', buildGrip(), 0.18],
    ['grip-base', 'polymer', buildGripBase(), 0.2],
    ['trigger', 'silver', buildTrigger(), 0.2],
    ['trim', 'silver', [...buildStockTrim(), ...buildBodyTrim(), ...buildRailTrim(), ...buildSensorTrim()], 0.3],
    ['dark', 'dark', [...buildStockDark(), ...buildBodyDark(), ...buildBoltDark(), ...buildForeDark(), ...buildPackDark(), ...buildBarrelDark(),
      ...buildRailDark(), ...buildSensorDark(), ...buildGripLines()], 0.3],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => (ROUND.includes(name) ? roll(finish(g, tile), tile, BARREL_Y) : finish(g, tile)))), material: { surface: surfaces[name] ?? surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.14, strength: 1.5 });

  parts.push({ name: 'void', geometry: finish(plug(334, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => place(sheet, ...item))).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeAshura(outputPath) {
  const { decal, ...surfaces } = await buildAshuraTextures();
  await writeModel(outputPath, 'ashura', buildAshuraParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/ashura.glb');
  await writeAshura(output);
  const { size } = await stat(output);
  console.log(`models/ashura.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
