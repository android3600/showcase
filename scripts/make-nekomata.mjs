// 쓰나미 네코마타 모델 만들기: 도형을 조립해 models/nekomata.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:nekomata 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildNekomataTextures, DECALS } from './nekomata-textures.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const BARREL_PX = 86;
export const BARREL_Y = Y(BARREL_PX);
const BORE = 0.021;
const BODY = 0.062; // 몸체 두께의 절반
export const FORE = 0.056; // 앞덮개
export const MAGAZINE = 0.088;
const SCOPE = 0.06;

export const { slab, screw, box, rail, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
/** 오른쪽 절반의 단면 [z, 화소 y] 을 좌우로 펼친다 */
const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.003) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);
const circle = (px, py, radius, count = 24) => Array.from({ length: count }, (_, i) => {
  const angle = (i / count) * 2 * Math.PI;
  return [px + radius * Math.cos(angle), py + radius * Math.sin(angle)];
});
/** 총열과 나란히 좌우에 하나씩 놓은 통 */
const twins = (points, py, z) => sides((side) => [tube(points, Y(py), side * z)]);

/** 어깨판: 가운데가 잘록한 고무판 */
const buildPad = () => [
  slab(smoothOutline([[32.6, 87], [34, 84.8], [39, 83.9], [44.6, 83.2], [46, 85], [46, 91], [45.8, 99], [45.8, 109], [45.8, 117.6], [44.6, 121.4],
    [42, 122.6], [37.4, 122.2], [35, 119.8], [35.4, 114.6], [36.6, 109], [36.6, 101], [35.4, 94.4], [33.4, 90]], 60), 0.068, 0.02),
];

/** 개머리: 볼 받침을 얹은 틀. 앞뒤와 아래가 뚫려 있다 */
const buildStock = () => [
  slab([[54.4, 90.6], [91.6, 90.6], [91.6, 101.6], [80.4, 101.6], [78.4, 103.2], [77.4, 105.6], [77.4, 109], [62.6, 109], [62.6, 119.6], [54.4, 119.6]], 0.046, 0.007),
  // 어깨판을 잇는 위아래 막대
  slab([[45, 91.6], [55, 91.6], [55, 99], [47, 99], [45, 98]], 0.03, 0.005, [[[49, 93.4], [54, 93.4], [54, 96.8], [51, 96.8]].reverse()]),
  slab(rect(45, 115.8, 56, 119), 0.028, 0.006),
  // 아래쪽 고리
  slab([[62, 108.8], [80.6, 108.8], [82, 110.2], [82, 119.4], [80.6, 120.8], [64, 120.8], [62, 119]], 0.03, 0.006, [rect(78, 111, 80.6, 118.4).reverse()]),
  slab(rect(62, 116.4, 77.6, 120.6), 0.04, 0.006),
];
/** 몸체와 개머리를 잇는 목 */
const buildNeck = () => [
  slab([[90, 91.4], [100.4, 91.4], [101.4, 92.4], [104.6, 92.4], [106, 94.6], [114, 94.6], [114, 99.8], [90, 99.8]], 0.034, 0.007, [circle(94.4, 94.8, 1.5).reverse()]),
  slab([[99.6, 93.4], [104.8, 93.4], [104.8, 98.8], [99.6, 98.8]], 0.042, 0.005),
];
/** 볼 받침 */
const buildCheek = () => [
  slab(smoothOutline([[51.6, 84], [53, 80.4], [57, 78.6], [72, 78.4], [87, 78.6], [91.4, 80.4], [92.8, 84], [91.4, 86.6], [87, 87.6], [72, 87.8], [57, 87.6], [53, 86.6]], 60), 0.058, 0.026),
];
const buildStockTrim = () => [
  slab(rect(54.6, 89.6, 91.4, 91), 0.05, 0.004),
  ...plate(rect(65, 94, 81, 95), 0.0475, 0.012, 0.002),
  ...plate(rect(63, 107, 77.2, 108), 0.0485, 0.012, 0.002),
  ...plate(circle(67.4, 112.4, 2), 0.037, 0.02, 0.003), ...plate(rect(71, 109.6, 73.4, 114), 0.037, 0.02, 0.003),
  ...sides((side) => [screw(58.4, 104, side * 0.045, 0.012), screw(58.4, 113.6, side * 0.045, 0.012), screw(45.4, 90.6, side * 0.02, 0.01),
    screw(88, 95, side * 0.045, 0.011), screw(110, 97.2, side * 0.033, 0.012)]),
];
const buildStockDark = () => [
  slab([[58, 87], [87, 87], [89.6, 90], [56.6, 90]], 0.042, 0.004),
  ...plate(rect(56, 99.6, 90.4, 100.8), 0.0475, 0.012, 0.002),
  slab([[56.6, 119], [60, 119], [60, 125.4], [61, 126], [61, 127.2], [56, 127.2], [56, 126], [56.6, 125.4]], 0.02, 0.005),
  slab(rect(63.4, 108, 76.8, 117), 0.03, 0.003),
];

/** 기관부 */
const buildBody = () => [
  slab([[111, 95.6], [117, 90], [121, 88.8], [199.6, 88.8], [199.6, 98.4], [188, 99.4], [152, 99.4], [150, 101.4], [115.4, 101.4], [111, 98.8]], BODY, 0.01),
  // 옆면의 두 판
  ...plate(rect(128, 91.4, 147.4, 95.2), BODY + 0.005, 0.02, 0.004),
  ...plate(rect(155.4, 91.4, 186.6, 93.8), BODY + 0.005, 0.02, 0.004),
];
const buildLower = () => [
  slab([[113.6, 100.6], [150.6, 100.6], [150.6, 104.6], [146, 105.2], [130, 105.2], [126, 104.4], [114, 103]], 0.05, 0.008),
  // 방아쇠를 감싸는 앞쪽 울
  slab([[126, 103.6], [150.4, 103.6], [149.4, 106.4], [145.4, 110], [141.6, 113], [139.6, 114.2], [134.2, 114.2], [133.6, 113.4], [134.4, 112.6], [137, 112.4],
    [139.4, 111.4], [141, 109.4], [141, 107.2], [139.8, 105.4], [138, 104.6], [126, 104.6]], 0.034, 0.005),
  // 탄창 멈치
  slab([[148.4, 105], [150.4, 105], [150.2, 113.6], [148.4, 114]], 0.026, 0.004),
];

/** 노리쇠를 덮은 은빛 통 */
const buildSilver = () => [
  slab([[125, 80.2], [126, 79.6], [136, 79.2], [202.6, 78.8], [207.4, 81.4], [207.4, 83.4], [125, 83.8]], 0.05, 0.012),
  tube([[206, 0], [206, 0.026], [208, 0.03], [212.6, 0.03], [213, 0.022], [244, 0.022], [244, 0]], Y(82)),
  slab([[213, 80.2], [214.6, 78], [216, 77], [218, 79.6], [242, 79.6], [246, 80.6], [246, 84], [213, 84.2]], 0.034, 0.007),
  // 노리쇠와 그것을 잡는 고리
  slab([[134.6, 87], [138, 86.2], [174.4, 86.2], [174.4, 90], [139.6, 90], [135.8, 88.6]], 0.057, 0.008),
  slab([[174, 82.6], [179, 82.6], [179, 85], [181.4, 86], [181.4, 88.6], [174, 88.6]], 0.057, 0.006),
  ...sides((side) => [new THREE.CylinderGeometry(0.013, 0.015, 0.045, 24).rotateX(Math.PI / 2).translate(X(182.4), Y(86.6), side * 0.075)]),
  // 기관부의 가는 선
  ...plate(rect(128, 96.4, 150, 97.2), BODY + 0.003, 0.012, 0.002), ...plate(rect(155.4, 94.8, 187, 95.7), BODY + 0.003, 0.012, 0.002),
  slab(rect(186, 88.2, 198.8, 89.6), 0.052, 0.004),
];
/** 축전기에서 앞판까지 가는 막대 */
const buildRods = () => twins([[314, 0], [314, 0.012], [346, 0.012], [346, 0]], 81.8, 0.03);
/** 총열 밑을 지나는 은빛 선과 나사 */
const buildTrim = () => [
  ...plate(rect(206.6, 89.6, 344, 90.5), 0.046, 0.012, 0.002),
  ...sides((side) => [
    // 앞덮개의 나사
    ...[[203.6, 93], [256.6, 93], [256.6, 98.4], [340.2, 95.2]].map(([px, py]) => screw(px, py, side * ((px > 260 ? 0.05 : FORE) - 0.004), 0.009)),
    screw(122.6, 91.8, side * (BODY + 0.004), 0.017), screw(120.6, 99, side * BODY, 0.012), screw(192.6, 94, side * BODY, 0.013),
    // 윗레일의 두 단추
    ...[238, 241].map((px) => screw(px, 75.9, side * 0.036, 0.009)),
    screw(347.6, 94.4, side * 0.05, 0.009), screw(347.6, 103.6, side * 0.05, 0.009),
  ]),
];

/** 어두운 틈과 속 */
const buildDark = () => [
  slab(rect(125, 83, 207, 89.4), 0.046, 0.004),
  slab(rect(207, 83.6, 250, 86), 0.03, 0.003),
  slab(rect(138, 76.6, 214, 79.6), 0.026, 0.003),
  ...plate(rect(133, 91, 145, 92.6), BODY + 0.0065, 0.01, 0.002),
  slab([[150, 98.6], [189, 98.6], [189, 101], [150, 101]], 0.052, 0.004),
  ...plate(circle(122.6, 91.8, 2.4), BODY + 0.004, 0.02, 0.003),
  // 앞덮개의 이음 틈
  ...plate(rect(223.4, 99.8, 224.2, 104), 0.0475, 0.01, 0.002),
];

/** 앞덮개: 뒤쪽은 두툼하고 앞쪽은 총열을 받치는 긴 보 */
const buildFore = () => [
  rail(mirrored([[0.038, 90], [FORE, 91.6], [FORE, 100], [0.046, 101], [0.04, 104.2]]), 203, 260.6, 0.005),
  slab([[199, 90], [205, 90], [205, 104.2], [202, 103.6], [190, 100], [190, 98.4], [199, 98.4]], FORE - 0.002, 0.007),
  rail(mirrored([[0.038, 90.2], [0.05, 91.6], [0.05, 97.2], [0.042, 98.6]]), 260, 344.4, 0.005),
];
const buildForeTrim = () => [
  ...plate([[206, 101.4], [222.6, 101.4], [222.6, 102.6], [208, 102.6]], 0.0475, 0.014, 0.002),
  ...[246, 256].map((px) => slab(rect(px, 103, px + 3.4, 105), 0.034, 0.004)),
  // 앞쪽 보의 얕은 띠
  slab(rect(281.6, 89.8, 285.4, 99.2), 0.055, 0.005),
  ...plate(rect(308, 94.4, 336, 96), 0.052, 0.012, 0.002),
];

/** 접어 넣은 받침 다리와 앞판까지 가는 아랫레일 */
const buildUnder = () => [
  slab([[267, 104.2], [345, 104.2], [345, 106.6], [269, 106.6]], 0.026, 0.005),
  slab([[281, 97], [289.6, 97], [289.6, 106.8], [286, 107.6], [281.4, 107.4]], 0.04, 0.005),
  ...twins([[262, 0], [262, 0.011], [304, 0.011], [305, 0.008], [305, 0]], 100.4, 0.03),
  slab(rect(259.6, 97, 264, 105), 0.043, 0.006),
];
/** 다리 옆의 상자 */
const buildPack = () => [
  slab([[265.4, 98.4], [282, 98.4], [282.6, 99.4], [282.6, 104], [267, 104.4], [265.4, 103]], 0.05, 0.007),
];
/** 총열 위에 두 줄로 늘어선 축전기 */
const buildCells = () => [
  ...[[247, 257], [258.4, 268], [272, 281.4], [283, 293.4], [295.4, 306], [307.4, 316.6]].flatMap(([left, right]) =>
    twins([[left, 0], [left, 0.022], [left + 1.2, 0.03], [right - 1.2, 0.03], [right, 0.022], [right, 0]], 80.4, 0.031)),
];
const buildCellBands = () => [
  ...[257.7, 282.2, 294.4, 306.7].flatMap((px) => twins([[px - 1, 0], [px - 1, 0.033], [px + 1, 0.033], [px + 1, 0]], 80.4, 0.031)),
  slab([[267.6, 77], [272.4, 77], [271.4, 84.6], [268.6, 84.6]], 0.058, 0.006),
  slab(rect(246, 80, 318, 84), 0.02, 0.003),
  slab([[315.8, 78], [317.6, 78], [317.6, 84.4], [315.8, 84.4]], 0.058, 0.004),
];

/** 윗레일 */
const buildRail = () => [
  rail(mirrored([[0.03, 73], [0.036, 73.6], [0.036, 75], [0.028, 75.6], [0.028, 77.2]]), 136, 329, 0.004),
  slab([[328, 74.2], [346, 74.2], [346, 76.8], [328, 76.8]], 0.022, 0.004),
  slab([[130.2, 73.6], [131, 72.6], [138, 72.4], [138, 78.6], [130.2, 78.6]], 0.042, 0.007),
  ...Array.from({ length: 22 }, (_, i) => slab(rect(197 + i * 5.8, 72.2, 200 + i * 5.8, 73.6), 0.032, 0.003)),
];
const buildRailMounts = () => [212, 262, 326].map((px) => slab(rect(px, 76, px + 4, 79), 0.024, 0.004));

/** 총열과 전자석 고리 */
const RIBS = Array.from({ length: 30 }, (_, i) => 208 + i * 4.5);
const buildBarrel = () => [pipe(200, 346, 0.026, BORE, BARREL_Y)];
const buildCoils = () => RIBS.map((px) =>
  tube([[px, 0.024], [px, 0.029], [px + 0.8, 0.032], [px + 2, 0.032], [px + 2.8, 0.029], [px + 2.8, 0.024]], BARREL_Y));

/** 총구를 붙드는 앞판. 가운데로 총열이 지나간다 */
const buildFront = () => [
  rail(mirrored([[0.03, 74], [0.042, 76], [0.042, 80], [0.056, 82], [0.056, 104.6], [0.044, 107]]), 345, 350.2, 0.006, [[BARREL_PX, 0.03]]),
];
/** 앞판 정면의 움푹한 판과 네 귀의 나사 */
const buildFrontPanel = () => [slab(rect(349.8, 92.4, 350.6, 102), 0.03, 0.003)];
const buildFrontScrews = () => [79.4, 104.4].flatMap((py) => twins([[349.6, 0.009], [350.6, 0.009], [350.8, 0.007], [350.8, 0]], py, py < 90 ? 0.028 : 0.036));
const buildMuzzle = () => [pipe(343.4, 352.2, 0.037, BORE, BARREL_Y)];
const buildMuzzleRim = () => [
  tube([[350, 0.036], [350, 0.046], [350.6, 0.048], [351.4, 0.046], [351.4, 0.036], [350, 0.036]], BARREL_Y),
];

/** 색 표시: 앞판 위의 마개, 노리쇠 덮개의 집게 */
const buildCap = () => [slab([[342, 75], [343.6, 72.6], [346, 71.4], [349.4, 71.4], [350.4, 72.4], [350.4, 76.4], [348, 77.4], [343.4, 77.2]], 0.038, 0.009)];
const buildAccent = () => [
  slab([[162.6, 79.4], [165.4, 76.6], [167.4, 75.9], [171, 75.9], [172.2, 79.4]], 0.041, 0.006),
  ...plate([[177, 82.6], [177.4, 81], [179.4, 81], [179.4, 82.6]], 0.053, 0.02, 0.002),
  ...plate(rect(150, 83.4, 166, 84), 0.0495, 0.012, 0.001),
];

/** 조준경: 뒤쪽 접안부와 앞쪽의 각진 풀빛 통 */
const buildScope = () => [
  slab([[152.4, 60.4], [155, 58.4], [160, 58.2], [191, 60.4], [192.8, 61.8], [192.8, 70], [190.6, 72], [152.4, 72]], SCOPE, 0.013),
];
const buildEyepiece = () => [
  tube([[133, 0.042], [133, 0.058], [134.4, 0.064], [136.8, 0.064], [137.4, 0.056], [137.4, 0.042], [133, 0.042]], Y(64.8)),
];
const buildScopeDark = () => [
  tube([[136, 0], [136, 0.055], [147, 0.055], [147, 0]], Y(64.8)),
  slab([[146, 61], [153.6, 61], [153.6, 70.6], [146, 70.6]], 0.05, 0.007),
  ...plate(rect(153.4, 63, 159.4, 68), SCOPE + 0.004, 0.02, 0.004),
  slab([[134.6, 70.4], [152, 70.4], [152, 73.4], [134.6, 73.4]], 0.032, 0.005),
  // 통을 조이는 집게
  ...[[165.4, 58.2, 61.6], [175.4, 58.8, 62.2], [187.2, 59.8, 62.8], [171.2, 69.6, 72.6], [187.2, 69.4, 72.4]].map(([px, top, bottom]) => box(px - 0.9, top, px + 0.9, bottom, SCOPE + 0.004, 0.004)),
  slab(rect(158, 71, 188, 73.4), 0.028, 0.004),
];
const buildScopeRings = () => [
  ...[139.4, 143].map((px) => tube([[px, 0.05], [px, 0.06], [px + 1.6, 0.06], [px + 1.6, 0.05]], Y(64.8))),
  slab([[139.6, 58.4], [144, 58.4], [144.8, 60], [139, 60]], 0.026, 0.005),
  ...sides((side) => [new THREE.CylinderGeometry(0.017, 0.017, 0.03, 24).rotateX(Math.PI / 2).translate(X(149.6), Y(65.6), side * 0.056)]),
];
const buildLens = () => [
  tube([[134.6, 0.043], [134.6, 0]].reverse(), Y(64.8)),
  tube([[192.4, 0.04], [193.1, 0.036], [193.4, 0]], Y(66)),
];

/** 손잡이와 받침 */
const buildGrip = () => [
  slab([[113.6, 101], [127.4, 101], [125, 107], [123, 112.4], [122.4, 118.6], [120.8, 122], [120.8, 128.6], [105, 122], [108.4, 116.6], [109.6, 111], [112, 107], [114.8, 103.8]], 0.056, 0.018),
  slab([[122, 111.4], [124.4, 112.2], [127.6, 112], [128.4, 113.2], [127, 114.8], [122, 114]], 0.026, 0.006),
];
const buildGripLines = () => [0, 1, 2, 3, 4].flatMap((i) => {
  const [px, py] = [117.8 - i * 1.2, 105.4 + i * 3.4];
  return plate([[px, py], [px + 5.4, py + 1.8], [px + 5.2, py + 2.8], [px - 0.3, py + 1]], 0.058, 0.014, 0.002);
});
const buildGripBase = () => [
  slab([[101.4, 123.6], [104.2, 121], [122.6, 128.8], [121.8, 132.8], [120, 133.6], [101, 126]], 0.058, 0.009),
  slab([[105.4, 127], [110.4, 129], [108.6, 134.6], [104, 132.8]], 0.03, 0.008),
];
const buildTrigger = () => [
  trigger([[130.4, 103.4, 3.6], [131, 105.6, 3.2], [131.4, 107.6, 2.6], [131, 109.6, 2], [130.2, 111.2, 1.3]], 0.024),
];

/** 탄창 */
const buildMagazine = () => [
  slab([[152, 101.4], [156, 99], [159, 97], [180, 97], [184, 98.8], [187.4, 100.6], [187.4, 111], [184, 112], [173.4, 114], [154, 114], [152, 112.4]], MAGAZINE, 0.014),
];
const buildMagazineRibs = () => [
  ...plate(rect(161.6, 103.4, 177.6, 111.6), MAGAZINE + 0.005, 0.02, 0.005),
  ...[[156.2, 113], [180, 111]].flatMap(([px, bottom]) => plate(rect(px, 102, px + 3.4, bottom), MAGAZINE + 0.005, 0.02, 0.005)),
];
const buildMagazineDark = () => plate([[165, 100], [175, 100], [174, 101.8], [166, 101.8]], MAGAZINE + 0.001, 0.012, 0.002);

/** 틈새 그림자가 든 정점 색에 자리마다 다른 색을 곱한다 */
function applyTint(geometry, tintAt) {
  const [p, color] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
  for (let i = 0; i < p.count; i += 1) {
    const tint = tintAt(p.getX(i) * SCALE + 192, 96 - p.getY(i) * SCALE);
    if (!tint) return; // 칠하지 않는 부품
    color.setXYZ(i, color.getX(i) * tint[0], color.getY(i) * tint[1], color.getZ(i) * tint[2]);
  }
}

const DEFAULT_DECALS = [
  ['maker', 0.26, 0.0406, 224, 95.6, FORE + 0.0012],
  ['name', 0.17, 0.0216, 295.6, 95.6, 0.0512],
  ['serial', 0.09, 0.0203, 73, 97.4, 0.0472],
  ['caution', 0.13, 0.0325, 169.6, 107.4, MAGAZINE + 0.0062],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.body] 기관부
 * @param {string} [options.stock] 개머리
 * @param {string} [options.cheek] 볼 받침
 * @param {string} [options.fore] 앞덮개
 * @param {string} [options.cover] 노리쇠를 덮은 통
 * @param {string} [options.cells] 축전기
 * @param {string} [options.pack] 다리 옆의 상자
 * @param {string} [options.coils] 총열을 감은 고리
 * @param {string} [options.scope] 조준경 통
 * @param {string} [options.eyepiece] 조준경 뒤쪽의 테
 * @param {string} [options.magazine] 탄창
 * @param {boolean} [options.ribs] 탄창 옆면의 판과 홈을 넣을지
 * @param {string} [options.cap] 앞판 위의 마개
 * @param {string} [options.accent] 노리쇠 덮개의 색 표시
 * @param {string} [options.grip] 손잡이
 * @param {Record<string, string>} [options.surfaces] 그 밖의 부품 표면 { 부품 이름: 표면 }
 * @param {(name: string, px: number, py: number) => number[] | null} [options.tint] 부품과 화소 위치에 따라 표면 색에 곱할 색. 뿌린 칠처럼 번지는 색에 쓴다
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildNekomataParts({
  body = 'body', stock = 'shell', cheek = 'pad', fore = 'shell', cover = 'silver', cells = 'cell', pack = cells, coils = 'silver', scope = 'scope', eyepiece = scope,
  magazine = 'magazine', ribs = true, cap = 'magazine', accent = 'brass', grip = 'grip', surfaces = {}, tint = () => null, decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['pad', 'grip', buildPad(), 0.18],
    ['stock', stock, buildStock(), 0.25],
    ['neck', 'polymer', buildNeck(), 0.2],
    ['cheek', cheek, buildCheek(), 0.4],
    ['stock-trim', 'silver', buildStockTrim(), 0.3],
    ['stock-dark', 'dark', buildStockDark(), 0.3],
    ['body', body, buildBody(), 0.5],
    ['lower', 'polymer', buildLower(), 0.2],
    ['cover', cover, buildSilver(), 0.4],
    ['rods', 'silver', buildRods(), 0.3],
    ['trim', 'silver', buildTrim(), 0.3],
    ['dark', 'dark', buildDark(), 0.3],
    ['fore', fore, buildFore(), 0.25],
    ['fore-trim', 'polymer', buildForeTrim(), 0.2],
    ['under', 'polymer', buildUnder(), 0.2],
    ['pack', pack, buildPack(), 0.3],
    ['cells', cells, buildCells(), 0.3],
    ['cell-bands', 'dark', buildCellBands(), 0.3],
    ['rail', 'polymer', buildRail(), 0.2],
    ['rail-mounts', 'dark', buildRailMounts(), 0.3],
    ['barrel', 'dark', buildBarrel(), 0.3],
    ['coils', coils, buildCoils(), 0.2],
    ['front', 'polymer', buildFront(), 0.12],
    ['front-panel', 'dark', buildFrontPanel(), 0.2],
    ['front-screws', 'silver', buildFrontScrews(), 0.2],
    ['muzzle', 'polymer', buildMuzzle(), 0.2],
    ['muzzle-rim', 'silver', buildMuzzleRim(), 0.2],
    ['cap', cap, buildCap(), 0.2],
    ['accent', accent, buildAccent(), 0.2],
    ['scope', scope, buildScope(), 0.4],
    ['eyepiece', eyepiece, buildEyepiece(), 0.4],
    ['scope-dark', 'dark', buildScopeDark(), 0.3],
    ['scope-rings', 'silver', buildScopeRings(), 0.2],
    ['lens', 'lens', buildLens(), 0.3],
    ['grip', grip, buildGrip(), 0.18],
    ['grip-lines', 'dark', buildGripLines(), 0.2],
    ['grip-base', 'polymer', buildGripBase(), 0.2],
    ['trigger', 'silver', buildTrigger(), 0.2],
    ['magazine', magazine, buildMagazine(), 0.25],
    ...(ribs ? [['magazine-ribs', magazine, buildMagazineRibs(), 0.25], ['magazine-dark', 'dark', buildMagazineDark(), 0.2]] : []),
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface: surfaces[name] ?? surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.14, strength: 1.5 });
  for (const { name, geometry } of parts) applyTint(geometry, (px, py) => tint(name, px, py));

  parts.push({ name: 'void', geometry: finish(plug(334, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => place(sheet, ...item))).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeNekomata(outputPath) {
  const { decal, ...surfaces } = await buildNekomataTextures();
  await writeModel(outputPath, 'nekomata', buildNekomataParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/nekomata.glb');
  await writeNekomata(output);
  const { size } = await stat(output);
  console.log(`models/nekomata.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
