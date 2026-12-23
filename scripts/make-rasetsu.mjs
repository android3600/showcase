// 쓰나미 라세츠 모델 만들기: 도형을 조립해 models/rasetsu.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:rasetsu 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildRasetsuTextures, DECALS } from './rasetsu-textures.mjs';

// 그림(360x180)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 180) / SCALE;
export const Y = (py) => (92 - py) / SCALE;
const BARREL_PX = 89;
export const BARREL_Y = Y(BARREL_PX);
const BARREL = 0.026;
const BORE = 0.017;
export const BODY = 0.066; // 몸체 두께의 절반
export const COWL = 0.068; // 윗덮개 아래쪽 두께의 절반
const COWL_BASE = 92.4; // 윗덮개의 아랫변

export const { slab, screw, rail, place, tube, pipe, plug, trigger } = createShapes(X, Y);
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

/** 윗덮개의 비탈: 아랫변에서 위로 갈수록 옆면을 안으로 눕힌다 */
export function lean(geometry, basePx = COWL_BASE, amount = 0.24) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const z = p.getZ(i);
    p.setZ(i, z - Math.sign(z) * Math.min(Math.abs(z), amount * Math.max(0, p.getY(i) - Y(basePx))));
  }
  return geometry;
}

/** 어깨판 */
const buildPad = () => [
  slab([[36.2, 93.9], [42.6, 92.3], [43.6, 93], [44, 96], [44.2, 100], [45, 103], [45, 109.8], [44, 111], [38.4, 111], [37.8, 109.8], [38, 104], [37.4, 98]], 0.06, 0.012),
];
const buildPadPost = () => [slab(rect(42.6, 96, 48.4, 98), 0.03, 0.005)];
const buildPadDark = () => [
  slab(rect(43, 98, 50, 100.4), 0.036, 0.005),
  ...sides((side) => [tube([[43, 0], [43, 0.008], [50, 0.008], [50, 0]], Y(108.2), side * 0.026)]),
];

/** 개머리 아래 상자와 손잡이까지 이어지는 가는 버팀대 */
const buildStock = () => [
  slab([[48.6, 104], [82, 104], [85.6, 105.4], [85.6, 122.8], [50, 112.4], [48.6, 110.8]], 0.05, 0.008),
  slab([[84, 121], [104, 126.9], [104, 129], [84, 122.6]], 0.022, 0.005),
  slab([[56.6, 114], [60, 115], [60, 117.4], [57.4, 117]], 0.02, 0.004),
];
const buildStockTrim = () => [
  ...plate(rect(50.6, 104.6, 79.8, 107.6), 0.055, 0.02, 0.004),
  ...sides((side) => [screw(52.6, 110, side * 0.046, 0.009), screw(82.8, 108.4, side * 0.046, 0.011), screw(82.8, 119.4, side * 0.046, 0.011)]),
];

/** 어깨에서 총구 쪽까지 하나로 이어지는 긴 몸체 */
const buildBody = () => [
  slab([[47, 92], [156.6, 92], [156.6, 96], [312, 96], [312, 106.4], [146, 106.4], [146, 103.6], [105.4, 103.6], [102, 105.8], [84, 105.8], [81.6, 102.4], [48.6, 102.4], [48.6, 95]], BODY - 0.006, 0.006),
  // 겹쳐 붙인 옆면 판. 사이의 틈이 긴 줄로 보인다
  ...plate([[48, 92.6], [156, 92.6], [156, 96.6], [175.6, 97], [175.6, 97.4], [48.8, 97.4]], BODY, 0.02, 0.003),
  ...plate([[49, 98.2], [175.4, 98.2], [178, 100], [312, 100], [312, 104.6], [199, 104.6], [196.4, 102], [104, 102], [101.6, 105.2], [84.4, 105.2], [82, 101.8], [49, 101.8]], BODY, 0.02, 0.003),
  ...plate(rect(199, 105.4, 312, 106.6), BODY - 0.002, 0.02, 0.003),
];
/** 앞쪽 몸체의 밝은 모서리 */
const buildLedge = () => plate([[176.6, 98], [312, 98], [312, 99.4], [178.4, 99.4]], BODY + 0.002, 0.02, 0.003);

/** 비탈진 윗덮개. 앞쪽은 총열 위로 뾰족하게 뻗는다 */
const buildCowl = () => [
  slab([[46, COWL_BASE], [46, 91], [47.4, 90.2], [52.4, 89.8], [77, 84.8], [92, 84.4], [104, 82], [146, 82], [150, 79.6], [168, 79.8], [180, 81.2], [205, 84.2], [205, 85.6], [156.4, 85.8], [156.4, COWL_BASE]], COWL, 0.007),
].map((g) => lean(g));
/** 윗덮개의 이음 틈 */
const buildCowlSeams = () => [
  ...plate(rect(52.2, 90, 52.7, 92.2), COWL + 0.001, 0.01, 0.001),
  ...plate(rect(146, 85.2, 156.4, 85.7), COWL + 0.001, 0.01, 0.001),
  ...plate(circle(141.4, 83.4, 0.9), COWL + 0.002, 0.01, 0.002), ...plate(circle(107.4, 83.4, 0.9), COWL + 0.002, 0.01, 0.002),
  ...plate(rect(186, 82.8, 190, 84.8), COWL + 0.001, 0.01, 0.001),
].map((g) => lean(g));

/** 조준 장치를 받치는 둥근 꼬투리 */
const buildPodDark = () => [
  slab(smoothOutline([[82, 85], [83.4, 82.2], [86.6, 80.4], [92, 79.6], [105, 79.6], [105.2, 85], [105, 90.6], [95, 90.6], [87, 90.6], [83.4, 88.2]], 60), 0.07, 0.008),
];
const buildPod = () => [
  slab([[84.4, 85.4], [88.6, 83.6], [91.6, 80.2], [104.6, 80.2], [107, 82.4], [105.6, 84.8], [105.6, 88.6], [88, 88.6], [85.4, 87.4]], 0.077, 0.008),
];
const buildPodLine = () => plate(rect(88, 85.8, 104.4, 87), 0.081, 0.02, 0.003);

/** 방아쇠 위 틀과 방아쇠울 */
const buildFrame = () => [
  slab([[105, 103.2], [107, 101.8], [146.4, 101.8], [146.4, 108.2], [111.4, 108.2], [108.4, 105.6]], BODY + 0.004, 0.007),
  slab([[116.8, 113.4], [119.2, 114], [121.4, 115.4], [123.6, 116.2], [126.4, 116.1], [128.4, 115], [129.7, 112.8], [130.2, 110], [130.2, 107.6], [146, 107.6], [146, 113.4], [137.4, 113.6],
    [135.6, 114.8], [133.6, 116.8], [130.4, 118.2], [126.6, 118.8], [122.8, 118.6], [119.6, 117.4], [116.6, 115.8]], 0.036, 0.007),
];
const buildFrameDark = () => [
  ...plate([[136.4, 104.6], [140, 104.6], [140, 105.6], [136.4, 105.6]], BODY + 0.005, 0.01, 0.001),
  ...plate(rect(112, 107.9, 145.6, 108.7), 0.062, 0.01, 0.001),
  ...plate(rect(124, 100.8, 128, 102), BODY + 0.003, 0.01, 0.001),
];
/** 은빛 단추와 나사 */
const buildPins = () => sides((side) => [
  screw(132.6, 102.6, side * (BODY + 0.004), 0.011), screw(141.4, 112, side * 0.036, 0.013),
  screw(221.6, 111, side * 0.05, 0.01), screw(248.4, 112.6, side * 0.05, 0.008), screw(251.6, 112.6, side * 0.05, 0.008),
  screw(311.2, 101.4, side * 0.071, 0.009), screw(91.4, 104, side * BODY, 0.009),
]);
const buildGrip = () => [
  slab([[109.8, 107], [119.8, 107], [119, 111], [117.2, 116.6], [114.6, 122.6], [110.8, 131.2], [101.6, 128], [103.4, 121.6], [107.4, 115.2], [109.4, 111.4]], 0.052, 0.018),
];
const buildGripTrim = () => [
  ...plate([[109, 113.4], [117.2, 115], [116.8, 116], [108.3, 114.4]], 0.0535, 0.012, 0.002),
  slab([[101.6, 127], [110.8, 130.2], [110, 132], [101, 129]], 0.05, 0.007),
];
const buildTrigger = () => [
  trigger([[121.6, 107.4, 3.2], [122.1, 109.6, 2.8], [122.7, 111.4, 2.3], [122.7, 113, 1.8], [122, 114.4, 1.2]], 0.022),
];

/** 방아쇠 앞의 아랫덮개와 그 위를 따라가는 밝은 테 */
const buildFore = () => [
  slab([[146, 104.4], [192.6, 104.4], [195.4, 106], [199.4, 109.8], [199.4, 111.6], [180, 112.2], [148, 113.2], [146, 112.4]], 0.06, 0.012),
  slab(rect(198, 106, 212, 109.4), 0.034, 0.005),
];
const buildForeTrim = () => plate([[146.2, 102.6], [193, 102.6], [196, 104.2], [199.8, 108.6], [199.4, 110], [198.2, 109.6], [194.6, 105.6], [192, 104.2], [146.2, 104.2]], BODY + 0.004, 0.02, 0.004);

/** 앞쪽 아래에 접어 넣은 받침 다리 덮개 */
const buildUnder = () => [
  slab([[214, 106.2], [280, 106.2], [280, 110], [276, 114.6], [246, 115.4], [214, 116]], 0.05, 0.01),
  ...plate([[218, 107.6], [277.4, 107.2], [277.4, 109.6], [274.6, 112.6], [218, 113.6]], 0.053, 0.02, 0.003),
];
const buildUnderDark = () => [
  slab([[210.6, 108], [215, 107], [215, 116], [213.8, 117.6], [210.8, 117.6]], 0.04, 0.006),
];

/** 전자석 다섯 덩이가 놓이는 자리의 왼쪽 끝 */
export const COILS = Array.from({ length: 5 }, (_, i) => 165.8 + i * 29.8);
const COIL_WIDTH = 17.2;
const HOLE = [[BARREL_PX, BARREL - 0.0005]];
/** 총열을 감싼 하얀 전자석 */
const buildCoils = () => COILS.flatMap((px) => [
  rail(mirrored([[0.03, 86.1], [0.05, 87.2], [0.05, 90.8], [0.03, 91.9]]), px, px + COIL_WIDTH, 0.004, HOLE),
  slab(rect(px, 92.5, px + COIL_WIDTH, 93.9), 0.05, 0.004),
]);
const buildCoilBands = () => COILS.map((px) => slab(rect(px + 0.2, 91.4, px + COIL_WIDTH - 0.2, 93), 0.045, 0.003));
const buildCoilPockets = () => COILS.flatMap((px) => [
  ...plate(rect(px + 2.2, 87.3, px + 8.4, 88.9), 0.0515, 0.012, 0.002),
  // 윗면의 홈
  slab(rect(px + 2.6, 85.9, px + 8, 86.6), 0.018, 0.002),
]);
/** 전자석 밑의 빗살 */
const buildCoilRibs = () => COILS.flatMap((px) => Array.from({ length: 6 }, (_, i) => {
  const at = px + 0.4 + i * 2.8;
  return slab([[at + 1, 93.8], [at + 2.7, 93.8], [at + 1.7, 97], [at, 97]], 0.056, 0.003);
}));

/** 총열. 전자석 사이마다 고리를 둘렀다 */
const buildBarrel = () => [pipe(154, 322, BARREL, BORE, BARREL_Y)];
const buildBarrelRings = () => [152.4, ...COILS].flatMap((px, i) => [0.6, 1.8, 3, 4.2, 5.4].map((step) => {
  const at = (i ? px + COIL_WIDTH : 156) + 1 + step;
  return tube([[at, BARREL - 0.002], [at, BARREL + 0.0015], [at + 0.7, BARREL + 0.0015], [at + 0.7, BARREL - 0.002]], BARREL_Y);
}));
/** 총구 안쪽 벽. 빛이 덜 드는 검은 면으로 두른다 */
const buildBore = () => [pipe(299, 321.8, BORE + 0.003, BORE - 0.001, BARREL_Y)];
const buildMuzzle = () => [pipe(312.4, 322.6, 0.031, BORE, BARREL_Y)];
/** 총열을 받치는 검은 발과 심 */
const buildFeet = () => [
  ...[...COILS, 311.2].map((px) => slab([[px - 2.8, 90.8], [px + 0.6, 90.8], [px + 0.6, 95.6], [px - 2.2, 95.6]], 0.03, 0.004)),
  slab(rect(150, 86, 157.4, 92), 0.04, 0.004),
  slab(rect(157, 95.6, 312, 98.4), 0.05, 0.004),
  slab(rect(156.6, 94, 312, 96), 0.04, 0.003),
];
/** 총열 밑을 따라가는 옆면의 회색 줄 */
const buildBed = () => plate(rect(156.6, 94.2, 312, 95.8), 0.045, 0.012, 0.003);

/** 총구 밑의 은빛 받침과 검은 앞덩이 */
const buildFrontSilver = () => [
  slab([[311.4, 91], [314.4, 91], [316.2, 92.4], [317.4, 92.4], [319.4, 91], [322, 91], [321.4, 95.6], [311.8, 95.6]], 0.042, 0.005),
];
const buildFront = () => [
  slab([[309, 98], [312, 97.4], [313, 95.4], [322, 95.4], [324, 98], [324, 107], [322.8, 108.2], [320, 108.2], [318.6, 106.8], [309, 106.8]], 0.072, 0.008),
];
const buildFrontTrim = () => [313.6, 320.4].flatMap((px) => plate(rect(px - 0.8, 95.8, px + 0.8, 98.6), 0.0755, 0.02, 0.003));
/** 앞덩이 정면의 움푹한 판과 빗살 */
const buildFrontPanel = () => [slab(rect(323.4, 99.4, 324.2, 105.8), 0.052, 0.003)];
const buildFrontBars = () => [101, 102.6, 104.2].map((py) => slab(rect(323.6, py - 0.35, 324.6, py + 0.35), 0.046, 0.002));

/** 조준 장치: 은빛 윗판, 검은 몸통 */
const buildSightTop = () => [
  slab([[88, 68], [111, 68], [119, 67.4], [127.4, 65.8], [138, 65.8], [143.4, 68], [158, 68.4], [180, 70], [202, 71.4], [202, 72.4], [150, 72.4], [149, 71.6], [117, 71.6], [116, 72.4], [88, 72.4]], 0.05, 0.006),
].map((g) => lean(g, 72, 0.3));
const buildSight = () => [
  slab([[88, 71.8], [150, 71.8], [202.2, 72], [202.2, 75.6], [198, 76.8], [180, 77.8], [150, 78.2], [88.4, 77.8], [87, 76.6], [87, 75.2], [88, 74.6]], 0.046, 0.006),
  ...plate([[116, 71.2], [148.8, 71.2], [150, 72.4], [150, 75.4], [113, 75.4]], 0.051, 0.02, 0.004),
];
const buildSightTrim = () => [
  ...plate(rect(88.6, 73.8, 94, 74.7), 0.049, 0.012, 0.002),
  ...plate(rect(114, 76, 150, 76.9), 0.049, 0.012, 0.002),
  ...plate(rect(168.6, 72.8, 174, 74.6), 0.049, 0.012, 0.002),
  ...sides((side) => [screw(127.8, 73.6, side * 0.047, 0.008), screw(131.2, 73.6, side * 0.047, 0.008), screw(98, 75.6, side * 0.043, 0.01)]),
  // 몸통과 꼬투리를 잇는 기둥
  ...[91.2, 97.6].map((px) => slab(rect(px, 77, px + 2, 81), 0.03, 0.003)),
];
const buildSightDark = () => [
  slab(rect(99.4, 77.6, 150.6, 80), 0.04, 0.005),
  ...Array.from({ length: 4 }, (_, i) => slab(rect(160.2 + i * 1.3, 72, 160.9 + i * 1.3, 77.8), 0.049, 0.002)),
  slab(rect(202, 72.8, 202.6, 75), 0.036, 0.002),
];
/** 조준 장치와 윗덮개 사이의 은빛 막대 */
const buildSightRod = () => [slab(rect(103.6, 79.9, 145.4, 81.1), 0.034, 0.004), ...[106, 140].map((px) => slab(rect(px, 80.6, px + 3, 82.6), 0.028, 0.003))];

/** 비스듬히 세운 화면: 뿌리에서 끝까지의 길이 t 와 두께 방향 w 를 화소 위치로 바꾼다 */
const HINGE = [107.8, 74.2];
const alongScreen = (t, w) => [HINGE[0] + 0.794 * t - 0.608 * w, HINGE[1] - 0.608 * t - 0.794 * w];
const screenBar = (from, to, low, high) => [alongScreen(from, low), alongScreen(to, low), alongScreen(to, high), alongScreen(from, high)];
const buildScreen = () => [
  slab([alongScreen(-0.6, -1.4), alongScreen(1, -2), alongScreen(13, -2), alongScreen(14, -1.4), alongScreen(33.4, -1.4), alongScreen(33.4, 1.2), alongScreen(13, 1.6), alongScreen(1, 1.8), alongScreen(-0.6, 1.2)], 0.056, 0.007),
  slab(screenBar(33, 36.4, -0.7, 0.7), 0.05, 0.004),
];
const buildScreenGlass = () => [slab(screenBar(14.6, 31.6, 1, 1.75), 0.047, 0.003)];
const buildScreenDark = () => [
  slab([[104.8, 70.8], [107, 70.8], [109.6, 73.4], [109.6, 76], [104.8, 76]], 0.06, 0.006),
  slab(screenBar(6, 12, -2.5, -1.8), 0.04, 0.003),
];
const buildScreenTip = () => [slab(screenBar(36, 40.4, -1.2, 1.2), 0.054, 0.007)];

const DEFAULT_DECALS = [
  ['maker', 0.26, 0.0406, 129, 87.2, COWL + 0.0012, true],
  ['maker', 0.2, 0.0312, 233, 102.3, BODY + 0.0012],
  ['tick', 0.0142, 0.026, 67.4, 110, 0.0512],
  ['name', 0.105, 0.018, 74.4, 109.6, 0.0512],
  ['code', 0.06, 0.0183, 257.6, 110.4, 0.0542],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.body] 긴 몸체
 * @param {string} [options.cowl] 비탈진 윗덮개
 * @param {string} [options.stock] 개머리 상자
 * @param {string} [options.fore] 아랫덮개
 * @param {string} [options.coils] 총열을 감싼 전자석
 * @param {string} [options.sight] 조준 장치의 윗판
 * @param {string} [options.grip] 손잡이
 * @param {Record<string, string>} [options.surfaces] 그 밖의 부품 표면 { 부품 이름: 표면 }
 * @param {[string, ...number[], boolean?][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 윗덮개 비탈에 붙일지]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildRasetsuParts({
  body = 'body', cowl = 'cowl', stock = 'polymer', fore = 'polymer', coils = 'coil', sight = 'silver', grip = 'grip',
  surfaces = {}, decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['pad', 'grip', buildPad(), 0.18],
    ['pad-post', 'silver', buildPadPost(), 0.2],
    ['pad-dark', 'dark', buildPadDark(), 0.2],
    ['stock', stock, buildStock(), 0.25],
    ['stock-trim', 'steel', buildStockTrim(), 0.3],
    ['body', body, buildBody(), 0.5],
    ['ledge', 'steel', buildLedge(), 0.4],
    ['cowl', cowl, buildCowl(), 0.5],
    ['cowl-seams', 'dark', buildCowlSeams(), 0.2],
    ['pod-dark', 'dark', buildPodDark(), 0.2],
    ['pod', cowl, buildPod(), 0.4],
    ['pod-line', 'silver', buildPodLine(), 0.3],
    ['frame', 'polymer', buildFrame(), 0.2],
    ['frame-dark', 'dark', buildFrameDark(), 0.2],
    ['pins', 'silver', buildPins(), 0.2],
    ['grip', grip, buildGrip(), 0.18],
    ['grip-trim', 'steel', buildGripTrim(), 0.2],
    ['trigger', 'steel', buildTrigger(), 0.2],
    ['fore', fore, buildFore(), 0.25],
    ['fore-trim', 'steel', buildForeTrim(), 0.3],
    ['under', fore, buildUnder(), 0.25],
    ['under-dark', 'dark', buildUnderDark(), 0.2],
    ['coils', coils, buildCoils(), 0.4],
    ['coil-bands', 'steel', buildCoilBands(), 0.3],
    ['coil-pockets', 'dark', buildCoilPockets(), 0.2],
    ['coil-ribs', 'dark', buildCoilRibs(), 0.2],
    ['barrel', 'body', buildBarrel(), 0.3],
    ['barrel-rings', 'body', buildBarrelRings(), 0.3],
    ['muzzle', 'body', buildMuzzle(), 0.2],
    ['bore', 'dark', buildBore(), 0.2],
    ['feet', 'dark', buildFeet(), 0.3],
    ['bed', 'steel', buildBed(), 0.3],
    ['front', body, buildFront(), 0.3],
    ['front-silver', 'silver', buildFrontSilver(), 0.2],
    ['front-trim', 'steel', buildFrontTrim(), 0.2],
    ['front-panel', 'dark', buildFrontPanel(), 0.2],
    ['front-bars', 'steel', buildFrontBars(), 0.2],
    ['sight-top', sight, buildSightTop(), 0.4],
    ['sight', 'polymer', buildSight(), 0.25],
    ['sight-trim', 'steel', buildSightTrim(), 0.2],
    ['sight-dark', 'dark', buildSightDark(), 0.2],
    ['sight-rod', 'silver', buildSightRod(), 0.3],
    ['screen', 'polymer', buildScreen(), 0.25],
    ['screen-glass', 'lens', buildScreenGlass(), 0.3],
    ['screen-dark', 'dark', buildScreenDark(), 0.2],
    ['screen-tip', 'steel', buildScreenTip(), 0.2],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface: surfaces[name] ?? surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.14, strength: 1.4 });

  parts.push({ name: 'void', geometry: finish(plug(300, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  const planes = decals.flatMap(([name, width, height, px, py, z, sloped]) =>
    place(sheet, name, width, height, px, py, z).map((g) => (sloped ? lean(g) : g)));
  parts.push({ name: 'decals', geometry: mergeGeometries(planes).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeRasetsu(outputPath) {
  const { decal, ...surfaces } = await buildRasetsuTextures();
  await writeModel(outputPath, 'rasetsu', buildRasetsuParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/rasetsu.glb');
  await writeRasetsu(output);
  const { size } = await stat(output);
  console.log(`models/rasetsu.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
