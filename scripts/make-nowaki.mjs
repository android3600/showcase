// 아라사카 노와키 모델 만들기: 도형을 조립해 models/nowaki.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:nowaki 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loft, rect, stroke } from './make-shigure.mjs';
import { both, createShapes, finish, onSides, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildNowakiTextures, DECALS } from './nowaki-textures.mjs';

// 원본 그림(384x192)의 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
export const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;

const AXIS = 72.4; // 노리쇠와 총열 덮개를 꿰는 축의 높이(화소)
const BORE = 76; // 총구 중심의 높이(화소)
const STOCK_HALF = 0.115;
const LOWER_HALF = 0.11;
const WELL_HALF = 0.125; // 탄창이 꽂히는 자리
const SHROUD_HALF = 0.1;
const HANDLE_HALF = 0.052;
const MAGAZINE_HALF = 0.085;
export const BARREL_Y = Y(BORE);

const { slab: plainSlab, screw, box, ring, tube, pipe, plug, trigger, place } = createShapes(X, Y);

/** 넓이의 부호로 도는 방향을 안다 */
const turn = (points) => points.reduce((sum, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length];
  return sum + x * ny - nx * y;
}, 0) > 0;
/** 구멍의 모서리가 바르게 깎이도록 구멍을 윤곽과 반대로 돌린다 */
const slab = (outline, half, bevel, holes = []) =>
  plainSlab(outline, half, bevel, holes.map((hole) => (turn(hole) === turn(outline) ? [...hole].reverse() : hole)));

/** 옆면에만 붙인 얇은 판. reach 는 바깥 면의 위치 */
const plate = (outline, reach, bevel = 0.003) => onSides((half) => slab(outline, half, bevel), reach);
const sides = (make) => both((side) => make(side)).flat();
/** 축을 따라 놓은 통. [화소 x, 반지름] 을 뒤에서 앞으로 적는다 */
const drum = (points) => tube(points, Y(AXIS));

/** 개머리판의 윗몸통. 앞쪽은 노리쇠 밑을 받치며 탄창 자리까지 뻗는다 */
const buildStock = () => [
  slab([
    [32.4, 67], [33.6, 64.6], [36, 63.8], [150.4, 63.8], [150.4, 82.7], [53.8, 82.7], [49, 99.2], [32.8, 94.4],
  ], STOCK_HALF, 0.032),
  slab([[144, 81.8], [199, 81.8], [201, 83.4], [198, 87.8], [153.8, 87.8], [145.4, 82.7]], STOCK_HALF - 0.004, 0.012),
];

const THUMBHOLE = smoothOutline([
  [92.6, 97.4], [92.8, 92.4], [95.8, 88.5], [102, 87.7], [117, 87.7], [131, 87.9], [136.4, 90.4], [137.6, 94.6], [135.6, 99.8],
  [131, 106.6], [126.6, 112.8], [123.4, 114.8], [119.6, 114.4], [108, 109.4], [96, 103.4],
], 110);
/** 엄지 구멍이 뚫린 아랫몸통. 손잡이까지 한 덩어리다 */
const buildLower = () => [
  slab([
    [33.4, 95.4], [49.5, 100.1], [54.4, 83.5], [145.1, 83.5], [153.6, 88.6], [153.6, 93.4], [150.6, 95], [151.8, 104.4], [150.6, 108.4], [148.6, 109.8],
    [148.8, 112.4], [146.6, 114], [146.6, 117], [139.6, 128.2], [137.8, 131.4], [135, 132.6], [34.4, 101.4],
  ], LOWER_HALF, 0.024, [THUMBHOLE]),
];
/** 방아쇠 뭉치와 방아쇠울 */
const buildFrame = () => [
  slab([[152, 88.6], [197.4, 88.6], [194.6, 91.6], [189, 97.6], [185.6, 96.4], [177, 93.8], [152, 93.8]], 0.104, 0.012),
  slab(stroke([[145, 97], [150.4, 100.4], [157.4, 106.4], [174.8, 106.4], [177.4, 103.6]], 2.1), 0.055, 0.008),
];

/** 뺨을 대는 받침 */
const buildCheek = () => [
  slab([[47.8, 61.2], [48.6, 59.6], [110.8, 55.2], [112.6, 56.2], [112.4, 61.4], [106.4, 62.4], [106.4, 65], [48, 65]], 0.082, 0.026),
];

const buildWell = () => [
  slab([[187, 98], [191.6, 94.2], [196.2, 90.2], [201.3, 82.2], [235.8, 81.6], [232.6, 101.5], [229.8, 113.4], [187, 113.4]], WELL_HALF, 0.016),
  ...plate([[204, 86.4], [231, 86.4], [226.6, 104.6], [200.6, 104.6]], WELL_HALF + 0.006, 0.005),
];

/** 윤이 나는 노리쇠 통과 약실, 가늠쇠 받침 */
const buildSteel = () => [
  drum([[156.6, 0], [156.6, 0.088], [196, 0.088], [196, 0]]),
  drum([[209, 0], [209, 0.08], [232, 0.08], [232, 0]]),
  ...plate([[210.6, 76.6], [231.8, 76.6], [231.4, 79.4], [211, 79.4]], 0.108, 0.006),
  ...plate([[201.6, 74.4], [209.4, 74.8], [209, 77], [204, 77]], 0.106),
  ...plate([[232.2, 74.8], [240.4, 74.4], [238, 77], [232.6, 77]], 0.122),
  slab(rect(207, 62.8, 233, 64.6), 0.045, 0.005),
  slab([[195.4, 61.4], [205.4, 58], [219.8, 57.2], [219.8, 59], [206, 60.6], [199, 63.4], [195.4, 63.4]], 0.036, 0.006),
  slab(rect(41, 62.8, 49, 64.8), 0.06, 0.006),
];

/** 회색 이음 고리와 총열 덮개 */
const buildRings = () => [
  drum([[149.2, 0], [149.4, 0.045], [151.6, 0.08], [154.6, 0.096], [157.6, 0.096], [157.6, 0]]),
  drum([[195.6, 0], [195.6, 0.092], [196.4, 0.1], [208, 0.1], [208.8, 0.092], [208.8, 0]]),
  drum([[232, 0], [232, 0.108], [233, 0.116], [241.8, 0.116], [242.8, 0.108], [242.8, 0]]),
  ...plate([[156.4, 71.2], [165.4, 71.2], [165.4, 77.6], [163.4, 78.8], [156.4, 78.8]], 0.104, 0.005),
];
const buildShroud = () => [
  drum([[242.4, 0], [242.4, SHROUD_HALF], [281, SHROUD_HALF], [281, 0]]),
  // 앞으로 갈수록 가늘어지다가 총구에서 벌어지고, 끝에서 안으로 접혀 움푹해진다
  loft([
    [279.6, SHROUD_HALF, 62.4, 95.4, 0.098, 0.03], [290.6, SHROUD_HALF, 63, 96, 0.098, 0.03], [331, 0.097, 65.4, 90.6, 0.094, 0.034], [341, 0.104, 65.8, 91, 0.09, 0.034],
    [346, 0.114, 66.2, 92.6, 0.084, 0.034], [350.4, 0.126, 66.6, 94.2, 0.076, 0.034], [352, 0.12, 67.4, 93.4, 0.07, 0.03],
    [351.4, 0.106, 69, 91.6, 0.06, 0.028], [348, 0.092, 70, 89.4, 0.05, 0.026], [341, 0.082, 70.8, 87.4, 0.044, 0.024],
  ], [X, Y]),
  // 접이식 막대를 붙드는 턱
  slab([[279.2, 90], [291, 90], [290, 99], [288.6, 99.8], [281.2, 99.8], [279.2, 97]], 0.06, 0.01),
];

/** 운반 손잡이 겸 가늠 막대 */
const buildHandle = () => [
  slab([[182.4, 41.2], [351.4, 41.2], [351.6, 49], [183, 49]], HANDLE_HALF - 0.002, 0.008),
  slab([[182.6, 41], [190, 41], [207, 48.4], [203.2, 64.4], [165, 64.4]], HANDLE_HALF, 0.008),
  slab([[328.6, 48.4], [333, 43.6], [351.2, 43.6], [352, 67.6], [324.6, 66.6]], HANDLE_HALF + 0.004, 0.01),
  slab([[333.4, 43.8], [339.4, 37.4], [341, 36.6], [350.4, 36.6], [351.4, 37.6], [351.4, 43.8]], 0.05, 0.008),
];
const buildRearSight = () => [
  slab([[182.4, 41.6], [183.6, 38.8], [199.6, 38.8], [199.6, 41.6]], 0.046, 0.006),
  ...sides((side) => [slab([[183, 39.6], [184.6, 37], [190.6, 36.8], [191.2, 35.6], [196.8, 35.6], [199.4, 37.2], [199.4, 39.6]], 0.014, 0.005).translate(0, 0, side * 0.031)]),
];

const buildMagazine = () => [slab([[193.2, 112], [227.2, 112], [215.8, 154.6], [183.8, 146]], MAGAZINE_HALF, 0.016)];

const buildEdge = () => [
  slab(rect(186.6, 112.6, 230.6, 114.6), WELL_HALF + 0.006, 0.006),
  ...plate(stroke([[206, 115], [199.6, 146]], 3), MAGAZINE_HALF + 0.008, 0.006),
  ...plate(stroke([[185, 146], [215, 154.2]], 0.9), 0.104),
  ...plate(rect(187, 43.6, 350.6, 44.6), HANDLE_HALF + 0.004),
  ...plate(rect(244.6, 81.8, 280, 82.6), 0.081),
  // 총열 밑의 접이식 막대
  slab(stroke([[238.6, 99.4], [284, 90.6]], 3.6), 0.08, 0.016),
  pipe(341, 348.6, 0.056, 0.034, BARREL_Y),
];

const buildBright = () => [
  ...sides((side) => [
    // 노리쇠 손잡이
    screw(191.2, 69.6, side * 0.098, 0.024), screw(191.2, 69.6, side * 0.112, 0.019),
    screw(152.8, 74.6, side * 0.088, 0.014),
    screw(238.3, 89.2, side * 0.088, 0.013),
    ...[[59, 99.4], [142, 102.8], [133.9, 121]].map(([px, py]) => screw(px, py, side * (LOWER_HALF - 0.006), 0.009)),
  ]),
  // 총열 덮개의 틈으로 비치는 총열
  ...plate([[303, 79.2], [315, 79.2], [316, 81.2], [303, 81.2]], SHROUD_HALF + 0.003, 0.002),
  ...plate(rect(288.6, 73.8, 294.4, 75.4), SHROUD_HALF + 0.003, 0.002),
  ...plate(rect(319.2, 73.8, 325, 75.4), SHROUD_HALF + 0.002, 0.002),
  ...plate([[199.6, 143.6], [203.4, 144.6], [203, 146], [199.2, 145]], MAGAZINE_HALF + 0.01),
];
const buildRed = () => plate(rect(210, 72.4, 231.6, 73.2), 0.0835, 0.001);

const buildDark = () => [
  // 몸통 이음새 사이로 보이는 속
  slab([[34, 90], [52, 80], [146, 80], [156, 86], [196, 86], [196, 90], [152, 90], [143, 86], [56, 86], [51, 101], [34, 97]], 0.092, 0.004),
  slab([[31.6, 67], [34.4, 65.4], [34.4, 100.4], [32.2, 99.6]], 0.1, 0.006),
  // 뺨받침 앞의 걸쇠
  slab([[107.2, 63], [111.4, 61], [123, 61.6], [125, 64], [115, 65], [114.6, 67.6], [107.2, 67.6]], STOCK_HALF + 0.003, 0.02),
  // 노리쇠 밑의 받침과 손잡이 홈
  slab(rect(156, 77, 245, 83.4), 0.096, 0.006),
  ...plate([[177.4, 67.4], [180.6, 68.2], [193.6, 68.2], [193.6, 71.2], [178.6, 71.2]], 0.09),
  ...plate(rect(209, 73.6, 232, 77), 0.09),
  // 방아쇠 뒤쪽과 탄창 멈치
  slab([[149, 93], [157, 93], [152.6, 101.6], [149, 99]], 0.07, 0.006),
  box(174.6, 95, 189, 105.4, 0.084, 0.012),
  ...plate(rect(177.6, 98, 181, 103.4), 0.092, 0.005), ...plate(rect(182.4, 98, 185.8, 103.4), 0.092, 0.005),
  // 탄창 자리 앞의 이음쇠, 총열 덮개 밑의 움푹한 판
  slab([[232, 80], [244.6, 80], [244.6, 98.6], [240.4, 101.6], [232.2, 101.4]], 0.085, 0.01),
  slab([[243, 80], [282, 80], [282, 92], [262, 94], [243, 97.4]], 0.072, 0.006),
  ...plate([[233.4, 83], [234.8, 83], [231.6, 101.4], [229, 112.4], [226.8, 112.4], [230, 101]], WELL_HALF + 0.002, 0.001),
  // 탄창의 등, 홈, 밑판
  ...plate([[194.8, 115], [203.2, 115], [195.4, 148], [186, 145.4]], MAGAZINE_HALF + 0.003),
  ...plate(stroke([[209.8, 115], [203.2, 146]], 2), MAGAZINE_HALF + 0.002),
  slab([[183.4, 145.8], [215.8, 154.6], [215.6, 157.2], [214, 157.8], [183.8, 149.4], [182.8, 148]], 0.1, 0.01),
  // 운반 손잡이의 패인 자리
  ...plate([[179.4, 46.6], [182.2, 44.6], [187.6, 49], [206.8, 49], [206.4, 50.4], [186.4, 50.4]], HANDLE_HALF + 0.002),
  ...plate([[185, 54.2], [201, 54.2], [200.6, 55.4], [186, 55.4], [182, 61.6], [180.4, 61.4]], HANDLE_HALF + 0.002),
  ...plate(rect(216.4, 45.8, 229, 47), HANDLE_HALF),
  ...plate([[325.2, 65], [329.6, 49.4], [332.8, 49.4], [329.4, 65]], HANDLE_HALF + 0.006),
  ...plate([[329, 65], [351.6, 66], [351.8, 67.2], [329, 66.4]], HANDLE_HALF + 0.008),
  ...plate(stroke([[334.8, 42.6], [339.8, 38]], 1), 0.052),
  // 가늠쇠
  slab([[200, 62.8], [207, 60.4], [226, 58.8], [226.6, 63.4], [200, 63.8]], 0.03, 0.004),
  ...sides((side) => [slab([[220.2, 60], [221, 52.8], [222.8, 52.8], [223.6, 56.2], [227, 53.8], [228.2, 55], [226.6, 60]], 0.008, 0.003).translate(0, 0, side * 0.024)]),
  // 총열 덮개의 틈
  ...plate(rect(288, 73.2, 301.4, 76), SHROUD_HALF + 0.001, 0.001),
  ...plate(rect(318.6, 73.2, 332, 76), SHROUD_HALF, 0.001),
  ...sides((side) => [
    screw(238.3, 89.2, side * 0.084, 0.026),
    ring(152.8, 74.6, side * 0.09, 0.02, 0.005),
    screw(142.2, 85.8, side * (LOWER_HALF - 0.008), 0.008),
    ...[[59, 99.4], [142, 102.8], [133.9, 121]].flatMap(([px, py]) => [screw(px, py, side * (LOWER_HALF - 0.009), 0.019)]),
  ]),
];

const buildTrigger = () => [
  trigger([[160.4, 91.6, 5.2], [159.6, 96, 5], [160.2, 99.4, 4.2], [162, 102.4, 3.2], [164, 104.4, 1.9]], 0.036),
];

/** 총열 덮개의 이름 각인 */
const buildDecals = (sheet) => place(sheet, 'name', 0.2, 0.0375, 266.4, 74.2, SHROUD_HALF + 0.0015).map((g) => g.toNonIndexed());

/**
 * 변형 모델은 바꿀 표면 이름과 덧붙일 부품만 넘긴다
 * @param {object} [options]
 * @param {string} [options.stock] 개머리판 윗몸통
 * @param {string} [options.lower] 손잡이까지 이어지는 아랫몸통
 * @param {string} [options.frame] 방아쇠 뭉치 (생략하면 lower)
 * @param {string} [options.cheek] 뺨받침
 * @param {string} [options.well] 탄창이 꽂히는 자리
 * @param {string} [options.shroud] 총열 덮개와 이음 고리
 * @param {string} [options.handle] 운반 손잡이
 * @param {string} [options.magazine] 탄창
 * @param {string} [options.steel] 윤이 나는 노리쇠와 가늠자
 * @param {string} [options.edge] 밝은 회색 모서리와 총구
 * @param {string} [options.bright] 나사와 은빛 부품
 * @param {string} [options.dark] 검은 부품
 * @param {Record<string, [number, number, number, number]> | null} [options.sheet] 각인 자리. null 이면 각인을 뺀다
 * @param {[string, string, import('three').BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]}
 */
export function buildNowakiParts({
  stock = 'stock', lower = 'lower', frame = lower, cheek = 'cheek', well = 'well', shroud = 'shroud', handle = 'handle',
  magazine = 'magazine', steel = 'steel', edge = 'edge', bright = 'bright', dark = 'dark', sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['stock', stock, buildStock(), 1],
    ['lower', lower, buildLower(), 1],
    ['frame', frame, buildFrame(), 0.8],
    ['cheek', cheek, buildCheek(), 0.8],
    ['well', well, buildWell(), 1],
    ['steel', steel, buildSteel(), 0.8],
    ['rings', shroud, buildRings(), 0.8],
    ['shroud', shroud, buildShroud(), 1],
    ['handle', handle, buildHandle(), 1],
    ['rear-sight', steel, buildRearSight(), 0.6],
    ['magazine', magazine, buildMagazine(), 1],
    ['edge', edge, buildEdge(), 0.6],
    ['bright', bright, buildBright(), 0.4],
    ['red', 'red', buildRed(), 0.4],
    ['dark', dark, buildDark(), 0.6],
    ['trigger', edge, buildTrigger(), 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.2, strength: 1.7 });
  parts.push({ name: 'void', geometry: finish(plug(342, 0.035, BARREL_Y), 1), material: { surface: 'void' } });
  if (sheet) parts.push({ name: 'decal', geometry: mergeGeometries(buildDecals(sheet)), material: { surface: 'decal' } });
  return parts;
}

export async function writeNowaki(outputPath) {
  const { decal, ...surfaces } = await buildNowakiTextures();
  await writeModel(outputPath, 'nowaki', buildNowakiParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/nowaki.glb');
  await writeNowaki(output);
  const { size } = await stat(output);
  console.log(`models/nowaki.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
