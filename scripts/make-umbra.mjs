// 다라 폴리테크닉 DA8 움브라 모델 만들기: 도형을 조립해 models/umbra.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:umbra 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';
import { buildUmbraTextures } from './umbra-textures.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
export const SCALE = 100;
const X = (px) => (px - 192) / SCALE;
const Y = (py) => (96 - py) / SCALE;
const BORE = 72.4; // 총열 중심의 높이(화소)
export const BARREL_Y = Y(BORE);
export const FRAME_HALF = 0.058; // 총 위와 앞을 두르는 틀
export const STOCK_HALF = 0.045;
const BODY_HALF = 0.118;
const COVER_HALF = 0.126; // 은빛 덮개
export const GRIP_HALF = 0.068;
const MAGAZINE_HALF = 0.076;
const GUARD_HALF = 0.075; // 총열 아래 손받침
const WEB_HALF = 0.03; // 총열 뒤의 붉은 앞판

export const shapes = createShapes(X, Y);
const { screw, box, ring, tube, pipe, plug, trigger } = shapes;

/** 구멍이 윤곽과 반대로 돌아야 모서리가 바깥으로 깎이므로 도는 방향을 맞춘다 */
const turn = (points, clockwise) => {
  const area = points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    return sum + x * ny - nx * y;
  }, 0);
  return area > 0 === clockwise ? points : [...points].reverse();
};
const slab = (outline, half, bevel, holes = []) => shapes.slab(turn(outline, true), half, bevel, holes.map((hole) => turn(hole, false)));
const sides = (make) => both((side) => make(side)).flat();

/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
export const plate = (outline, z, thickness = 0.02, bevel = 0.003) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);

/** 화소 범위의 네 꼭짓점 */
export const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];

/** 두 점을 잇는 가는 띠의 네 꼭짓점 */
export function strip([ax, ay], [bx, by], width) {
  const reach = width / 2 / Math.hypot(bx - ax, by - ay);
  const [nx, ny] = [(ay - by) * reach, (bx - ax) * reach];
  return [[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]];
}

/** 어깨에 대는 뼈대 개머리판 */
const buildStock = () => [
  slab([
    [32.4, 64], [34.4, 62], [99.4, 62], [99.4, 67.2], [89.4, 67.2], [88, 69], [76.6, 69.2], [74.6, 71.4], [74.6, 83.4], [72.4, 85.6], [69.6, 85.6], [67.2, 86.6],
    [67.2, 90], [62, 90], [62, 91.4], [69.2, 91.4], [69.2, 95.8], [66, 95.8], [66, 97.2], [68, 97.4], [68, 105], [70, 107], [84, 107], [89, 112.8], [98.6, 112.8],
    [98.6, 122], [33.8, 122], [32.2, 120.4], [32.2, 98.6], [38.8, 98.6], [38.8, 108.6], [40.4, 108.6], [40.4, 97], [35.2, 97], [32.4, 94],
  ], STOCK_HALF, 0.007, [rect(38, 83, 39.8, 90), rect(55.4, 68, 61.2, 70.6)]),
  // 위아래의 두꺼운 가로대와 어깨판
  slab([[33, 64.4], [34.8, 62.6], [98.8, 62.6], [98.8, 66.2], [40, 66.2], [37.2, 68.8], [37.2, 93], [35.8, 95.4], [33, 93.2]], STOCK_HALF + 0.016, 0.01),
  slab([[32.8, 99.2], [37.8, 99.2], [37.8, 113.4], [40, 116], [98, 116], [98, 121.4], [34.2, 121.4], [32.8, 120]], STOCK_HALF + 0.016, 0.01),
  // 가운데에 덧댄 판
  ...plate([[42, 68.6], [53.4, 68.6], [53.4, 79], [51.4, 81], [51.4, 104], [42.4, 104]], STOCK_HALF + 0.008),
  ...plate([[55, 82], [66, 82], [66, 88.8], [60.6, 88.8], [60.6, 96.6], [66.8, 98.4], [66.8, 105.8], [69, 108.2], [83.2, 108.2], [86.4, 111.8], [55, 111.8]], STOCK_HALF + 0.007),
  ...plate([[63, 69], [73.6, 69], [73.6, 79], [63, 79]], STOCK_HALF + 0.008),
];

/** 개머리판과 몸체를 잇는 이음새 */
const buildLinks = () => [
  slab([[98.6, 63.4], [109.8, 62.6], [110, 63.6], [111, 63.6], [111, 62.8], [120.4, 62.6], [124.6, 63.6], [124.6, 67.4], [98.6, 67]], 0.04, 0.005,
    [rect(103.2, 64.4, 105, 65.8), rect(106.4, 64.4, 108.2, 65.8), rect(112.6, 63.8, 114.8, 66)]),
  slab([[97.6, 116.8], [104, 117.4], [105.6, 118.2], [105.6, 120.4], [103, 121.4], [97.6, 121.4]], 0.05, 0.006),
  slab(rect(104.6, 118.2, 112.6, 120.2), 0.022, 0.004),
  slab([[110.4, 117.2], [113, 115.6], [121.6, 115.6], [121.6, 123.2], [115, 123.2], [114.6, 121], [110.4, 120.8]], 0.05, 0.006, [rect(113, 118, 119, 119.6)]),
  ...sides((side) => [screw(100.6, 119.2, side * 0.05, 0.011), screw(117, 121.4, side * 0.05, 0.008)]),
];

/** 총 위를 지나 앞에서 아래로 꺾이는 틀. 위에 홈이 두 군데 있다 */
const buildFrame = () => [
  slab([
    [121, 63.2], [124.6, 63], [133.2, 50.8], [171.8, 50.8], [171.8, 54.2], [174.4, 54.2], [174.4, 50.8], [249.4, 50.8], [249.8, 53], [251.4, 53], [251.8, 50.8], [305.2, 50.8],
    [309, 54.8], [309, 81.8], [305.2, 85.8], [268, 85.8], [268, 81.8], [273.8, 81.8], [275, 79.8], [283.6, 79.8], [284.8, 81.8], [304, 81.8], [305, 80.8], [305, 57.6], [303.2, 55.8],
    [292.6, 55.8], [291, 57.6], [283.4, 57.6], [281.4, 55.8], [135.4, 55.8], [128, 66.8], [121, 66.8],
  ], FRAME_HALF, 0.008),
];

/** 총열 뒤를 막은 얇은 앞판. 귀퉁이와 아래가 조금 뚫려 있다 */
const buildFront = () => [
  slab(rect(266, 54, 306.4, 83), WEB_HALF, 0.003, [[[298, 57.8], [301.8, 57.8], [301.8, 60.4]], rect(286.8, 78.6, 291, 80)]),
  ...plate([[292.4, 56.6], [296.6, 56.6], [303.6, 63.6], [303.6, 67.4], [294, 67.4], [292.8, 65]], WEB_HALF + 0.012),
  ...plate([[270, 56.6], [281, 56.6], [283, 58.4], [291.6, 58.4], [291.6, 60.6], [270, 60.6]], WEB_HALF + 0.012),
];

/** 몸통: 어두운 속 덩어리 위에 옆판을 덧댔다 */
const buildCore = () => [
  slab([
    [127.8, 74], [128.6, 67.6], [135, 57.6], [269.8, 57.6], [269.8, 79.8], [210.4, 79.8], [200.8, 91.4], [198.6, 92], [173.6, 91.8], [169.4, 87.6], [169.4, 85.6], [174, 81.2], [128.6, 81.2],
  ], BODY_HALF - 0.016, 0.014),
  // 방아쇠 위의 바닥판
  slab([[122.4, 79.6], [176, 79.6], [174.4, 81.8], [148, 81.8], [147, 83], [125.4, 83], [122.4, 80.8]], 0.066, 0.008),
  ...sides((side) => [
    screw(134.4, 76.4, side * (BODY_HALF + 0.001), 0.014), screw(262.6, 70.4, side * (BODY_HALF + 0.001), 0.016),
    ring(163.2, 67, side * (COVER_HALF + 0.002), 0.024, 0.006),
  ]),
];
const buildBody = () => [
  slab([
    [130.6, 72.4], [137.6, 64.4], [264.6, 64.4], [268.6, 69.6], [266, 75.2], [208.8, 75.2], [206, 78.2], [197.4, 90.2], [175.6, 90.2], [174, 87.6], [177.4, 79], [130, 78.6],
  ], BODY_HALF, 0.012),
  ...plate([[170.6, 86], [174.6, 82], [176.2, 82], [174.8, 87], [174.4, 89.6], [172.8, 89.2]], BODY_HALF - 0.006, 0.04, 0.006),
  ...plate(rect(142.8, 71.4, 155.4, 77.4), BODY_HALF + 0.006),
  ...plate([[161.4, 66], [165, 66], [165.4, 69], [163.8, 71.6], [161.8, 71.6]], COVER_HALF + 0.004, 0.03, 0.004),
];

/** 총알이 드나드는 창 안의 판과 걸쇠 */
const buildLatch = () => [
  ...plate(rect(200.4, 71.2, 205.6, 75.6), BODY_HALF + 0.004),
  ...plate([[193.6, 69], [199.4, 69], [199.4, 78.2], [198, 79.4], [195, 79.4], [193.6, 78.2]], BODY_HALF + 0.014, 0.04, 0.006),
];

/** 위를 덮은 은빛 판 */
const buildCover = () => [
  slab([[128, 68.4], [135, 57], [143.6, 57], [144.8, 58.8], [160.4, 58.8], [161.8, 57], [270.2, 57], [266.4, 65], [137.4, 65], [131.4, 71.4]], COVER_HALF - 0.004, 0.024),
  ...plate([
    [129.4, 68.8], [136, 59.4], [268, 59.4], [265, 65.8], [259.4, 65.8], [257, 68.6], [256.4, 68.2], [256.4, 66], [253, 62.4], [251.8, 65.6], [246, 65.6], [245, 66.8], [233, 66.8], [231.4, 65.8],
    [167, 65.8], [164.8, 63.4], [161.4, 63.4], [159.6, 65.4], [137.2, 65.2], [131.4, 71],
  ], COVER_HALF, 0.02, 0.004),
];

const buildDark = () => [
  // 덮개의 톱니 홈과 이음선
  ...plate(rect(202.4, 61, 253.4, 61.7), COVER_HALF + 0.002, 0.01, 0.001),
  ...Array.from({ length: 17 }, (_, i) => plate(rect(204 + i * 2.8, 61.4, 205.5 + i * 2.8, 62.5), COVER_HALF + 0.002, 0.01, 0.001)).flat(),
  ...plate(strip([252.8, 61.4], [256.8, 66.6], 0.9), COVER_HALF + 0.002, 0.01, 0.001),
  ...plate(rect(175, 64, 197, 64.6), COVER_HALF + 0.002, 0.01, 0.001),
  ...sides((side) => [screw(141, 61.4, side * (COVER_HALF - 0.006), 0.007), screw(263.4, 61.4, side * (COVER_HALF - 0.006), 0.007), screw(190.4, 60.4, side * (COVER_HALF - 0.006), 0.006)]),
  slab(rect(144.4, 55.6, 161, 59), 0.05, 0.004),
  // 옆판의 네모 틀, 총알이 드나드는 창, 탄창 입구 위의 홈
  ...plate(rect(141.4, 68.6, 156.6, 78.4), BODY_HALF + 0.001, 0.02, 0.002),
  ...plate([[179.6, 67.4], [207.4, 67.4], [207.4, 75], [204, 79.2], [193, 79.2], [192, 77], [179, 77]], BODY_HALF + 0.001, 0.02, 0.002),
  ...plate(rect(175.6, 85.4, 195, 87), BODY_HALF + 0.002, 0.02, 0.002),
  // 개머리판의 홈과 나사 구멍
  ...plate(rect(54, 79.2, 73.6, 80.2), STOCK_HALF + 0.009, 0.02, 0.001),
  ...plate(rect(53.9, 98, 54.6, 112.4), STOCK_HALF + 0.009, 0.02, 0.001),
  ...sides((side) => [
    screw(45.4, 118.6, side * (STOCK_HALF + 0.012), 0.013), screw(91.6, 119.4, side * (STOCK_HALF + 0.012), 0.013), screw(82.4, 109.6, side * (STOCK_HALF + 0.006), 0.017),
    ring(71.6, 82.6, side * STOCK_HALF, 0.017, 0.006), screw(56.4, 64.2, side * (STOCK_HALF + 0.012), 0.009),
    screw(242, 53.2, side * FRAME_HALF, 0.009), screw(182, 53.2, side * FRAME_HALF, 0.009), screw(296.4, 53.2, side * FRAME_HALF, 0.012), screw(278.4, 83.6, side * FRAME_HALF, 0.013),
    screw(287, 55, side * FRAME_HALF, 0.012),
  ]),
  // 총열을 받치는 토막
  slab(rect(270, 66.4, 293, 68.8), 0.034, 0.003),
];

/** 창의 테와 탄창 모서리. 칠이 다른 변형에서도 맨 쇠로 남는다 */
const buildBright = () => [
  ...plate(rect(180.6, 67.8, 193, 70.4), BODY_HALF + 0.006, 0.02, 0.003),
  ...plate(rect(199.8, 67.8, 206.8, 70.4), BODY_HALF + 0.006, 0.02, 0.003),
  ...plate(rect(179.8, 76, 193, 76.8), BODY_HALF + 0.005, 0.02, 0.002),
  // 탄창 옆면의 닳은 모서리
  ...plate(strip([189.4, 92.4], [163, 138], 0.6), MAGAZINE_HALF + 0.003, 0.02, 0.001),
];
/** 눈에 띄는 작은 부품: 표시판, 가로대, 나사, 손잡이 마개 */
const buildTrim = () => [
  ...plate(rect(54.4, 70.8, 61.8, 72.4), STOCK_HALF + 0.013, 0.02, 0.004),
  ...plate([[55, 100.2], [62.4, 100.2], [63, 101.4], [62.4, 102.6], [55, 102.6]], STOCK_HALF + 0.013, 0.02, 0.004),
  ...plate([[37.6, 113.8], [98.4, 113.4], [98.4, 115.6], [39.8, 115.8]], STOCK_HALF + 0.018, 0.02, 0.004),
  ...plate(rect(142, 69, 156, 70.6), BODY_HALF + 0.006, 0.02, 0.003),
  ...plate(rect(176, 87.4, 194.6, 88.8), BODY_HALF + 0.005, 0.02, 0.003),
  ...plate([[246.4, 67.4], [253.6, 67.4], [252.6, 69], [246.4, 69]], BODY_HALF + 0.005, 0.02, 0.003),
  ...plate(rect(161.6, 70, 165, 71.4), COVER_HALF + 0.006, 0.02, 0.003),
  // 손잡이 밑의 은빛 마개
  slab([[123, 108.6], [137.4, 108.6], [139.4, 112.2], [142, 113.4], [142, 115], [121.4, 115]], 0.08, 0.008),
  ...sides((side) => [
    screw(67, 74, side * (STOCK_HALF + 0.004), 0.018), screw(82.4, 109, side * (STOCK_HALF + 0.009), 0.012), screw(35.2, 102.6, side * (STOCK_HALF + 0.012), 0.011),
    screw(262.6, 70.4, side * (BODY_HALF + 0.003), 0.009), screw(143.8, 93.8, side * 0.076, 0.01), screw(131, 105.6, side * GRIP_HALF, 0.007),
  ]),
];

/** 개머리판의 비스듬한 홈 */
const buildGroove = () => plate(strip([46, 73.4], [53, 81], 1.6), STOCK_HALF + 0.009, 0.02, 0.002);
const buildGrooveEdge = () => plate(strip([44.6, 76], [50.2, 82.6], 1.2), STOCK_HALF + 0.012, 0.02, 0.003);

/** 변형 모델의 개머리판에 비스듬히 걸친 두 줄의 끈 */
export const buildStraps = () => [
  ...plate(strip([39.4, 85], [56.4, 69.4], 2), STOCK_HALF + 0.022, 0.03, 0.004),
  ...plate(strip([57.6, 69.4], [40.4, 98.4], 2), STOCK_HALF + 0.026, 0.03, 0.004),
];

/** 옆판에 비스듬히 칠한 회색 줄 */
const buildStripe = () => plate([[231, 66.9], [235.4, 66.9], [230.4, 74.6], [225.6, 74.6]], BODY_HALF + 0.0015, 0.01, 0.001);

const buildGrip = () => [
  slab([[135.4, 80.6], [151.6, 80.6], [151.6, 89], [146.4, 96.4], [138.6, 109.4], [123.6, 109.4], [135.4, 90]], GRIP_HALF, 0.022),
  slab([[135, 81], [152.4, 81], [152.4, 88.8], [149.6, 92], [145.6, 95.6], [140, 92.4], [135, 91.4]], GRIP_HALF + 0.008, 0.014),
  box(151.6, 87.2, 155, 89, 0.03, 0.006),
];

const buildBase = () => [slab([[120.8, 115], [142, 115], [142, 122.6], [140.4, 124], [122.4, 124], [120.8, 123]], 0.086, 0.012)];

const buildTrigger = () => [trigger([[155.6, 80.4, 3.6], [154.9, 84.4, 3], [154.6, 88, 2.7], [155.2, 91.4, 2.4], [156.4, 94.2, 1.8]], 0.05)];

/** 앞으로 길게 뻗은 네모난 탄창 */
const buildMagazine = () => [
  slab([[173.4, 88], [192, 88], [163.4, 138], [151.2, 130.2]], MAGAZINE_HALF, 0.014),
  ...plate([[175, 93.4], [186.4, 93.4], [162.4, 134.6], [153.8, 129.2]], MAGAZINE_HALF + 0.007, 0.03, 0.009),
];
const buildMagazineBack = () => [
  slab([[186, 88], [198, 88], [195.8, 92.6], [185.8, 109.8], [184.4, 110], [183.8, 113.6], [182, 114], [181.4, 117.4], [179.8, 118], [179, 121.4], [177.6, 122], [177, 124.6], [168, 140.4], [160, 135.4]], MAGAZINE_HALF - 0.012, 0.01),
  slab([[149, 130.6], [151, 128.2], [168.8, 139.4], [166.8, 142]], MAGAZINE_HALF + 0.006, 0.006),
];

/** end 는 앞 끝의 위치(화소) */
const buildGuard = (end) => [
  slab([[218.8, 81.4], [221.4, 80], [end, 80], [end, 85.4], [222.4, 85.4], [218.8, 84.6]], GUARD_HALF, 0.01),
  slab(rect(222, 77.4, 268, 81), 0.05, 0.006),
  // 밑면
  slab([[222.6, 84], [end - 0.4, 84], [end - 0.4, 86.4], [end - 1.6, 87.8], [224.4, 87.8], [222.6, 86]], GUARD_HALF - 0.008, 0.008),
];

/** 뒤로 튀어나온 완충통 */
const buildBuffer = () => [
  tube([[83.2, 0], [83.2, 0.04], [84.4, 0.052], [110.8, 0.052], [111.4, 0.047], [111.4, 0]], Y(75.2)),
  ...[106.6, 108.6].map((px) => tube([[px, 0.045], [px, 0.0535], [px + 0.9, 0.0535], [px + 0.9, 0.045]], Y(75.2))),
];
/** 완충통과 몸체를 잇는 목 */
const buildNeck = () => [
  tube([[111, 0], [111, 0.042], [115, 0.042], [115.4, 0.038], [129.6, 0.038], [129.6, 0]], Y(74.8)),
];
const buildBarrel = () => [
  tube([[268, 0], [268, 0.036], [292, 0.036], [292.8, 0.03], [292.8, 0]], Y(63.6)),
  tube([[268, 0], [268, 0.038], [281.6, 0.038], [282, 0.043], [284.4, 0.043], [284.8, 0.04], [295, 0.04], [295.4, 0.046], [304.6, 0.046], [305, 0.036], [310, 0.036], [310.4, 0.04], [314, 0.04], [314.4, 0.034], [316, 0.034], [316, 0]], BARREL_Y),
  pipe(314.8, 351.8, 0.047, 0.026, BARREL_Y),
];

/**
 * 변형 모델은 바꿀 표면 이름과 덧붙일 부품만 넘긴다
 * @param {object} [options]
 * @param {string} [options.frame] 위와 앞을 두르는 틀
 * @param {string} [options.stock] 개머리판 (생략하면 frame)
 * @param {string} [options.body] 몸통 옆판
 * @param {string} [options.cover] 위를 덮은 판
 * @param {string} [options.front] 총열 뒤의 앞판
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.guard] 총열 아래 손받침
 * @param {string} [options.magazine] 탄창
 * @param {string} [options.barrel] 총열과 총구
 * @param {string} [options.neck] 완충통과 몸체를 잇는 목 (생략하면 barrel)
 * @param {string} [options.buffer] 완충통
 * @param {string} [options.core] 옆판 밑에 드러난 속 덩어리
 * @param {string} [options.base] 손잡이 밑동 (생략하면 grip)
 * @param {string} [options.latch] 창 안의 판과 걸쇠 (생략하면 body)
 * @param {string} [options.bright] 창의 테와 탄창 모서리
 * @param {string} [options.trim] 표시판, 가로대, 나사 (생략하면 bright)
 * @param {number} [options.guardEnd] 손받침 앞 끝의 위치(화소)
 * @param {boolean} [options.groove] 개머리판의 비스듬한 홈. 끈을 걸칠 때는 뺀다
 * @param {(px: number, py: number, name: string) => number} [options.soot] 자리마다 색을 어둡게 할 배율(0~1). 그을리거나 칠이 닳은 곳에 쓴다
 * @param {string} [options.dark] 검은 부품
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildUmbraParts({
  frame = 'frame', stock = frame, body = 'body', cover = 'cover', front = 'front', grip = 'body', guard = 'body',
  magazine = 'magazine', barrel = 'barrel', neck = barrel, buffer = 'dark', core = 'dark', base = grip, latch = body,
  bright = 'bright', trim = bright, dark = 'dark', guardEnd = 269, groove = true, soot = null, extra = [],
} = {}) {
  const parts = [
    ['stock', stock, buildStock(), 1],
    ['links', dark, buildLinks(), 0.6],
    ['frame', frame, buildFrame(), 1],
    ['front', front, buildFront(), 0.8],
    ['core', core, buildCore(), 0.6],
    ['body', body, buildBody(), 1],
    ['latch', latch, buildLatch(), 0.8],
    ['cover', cover, buildCover(), 1],
    ['stripe', trim, buildStripe(), 0.6],
    ['grip', grip, buildGrip(), 0.8],
    ['base', base, buildBase(), 0.8],
    ['trigger', dark, buildTrigger(), 0.4],
    ['magazine', magazine, buildMagazine(), 0.8],
    ['magazine-back', dark, buildMagazineBack(), 0.6],
    ['guard', guard, buildGuard(guardEnd), 0.8],
    ['buffer', buffer, buildBuffer(), 0.6],
    ['neck', neck, buildNeck(), 0.6],
    ['barrel', barrel, buildBarrel(), 0.6],
    ['bright', bright, buildBright(), 0.4],
    ['trim', trim, buildTrim(), 0.4],
    ...(groove ? [['groove', dark, buildGroove(), 0.4], ['groove-edge', bright, buildGrooveEdge(), 0.4]] : []),
    ['dark', dark, buildDark(), 0.6],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.2, strength: 1.6 });
  if (soot) {
    for (const { name, geometry } of parts) {
      const [p, color] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
      for (let i = 0; i < p.count; i += 1) {
        const level = soot(p.getX(i) * SCALE + 192, 96 - p.getY(i) * SCALE, name);
        color.setXYZ(i, color.getX(i) * level, color.getY(i) * level, color.getZ(i) * level);
      }
    }
  }
  // 구멍 속은 그림자 계산에 넣지 않는다
  parts.push({ name: 'void', geometry: finish(plug(318, 0.027, BARREL_Y), 1), material: { surface: 'void' } });
  return parts;
}

export async function writeUmbra(outputPath) {
  await writeModel(outputPath, 'umbra', buildUmbraParts(), await buildUmbraTextures());
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/umbra.glb');
  await writeUmbra(output);
  const { size } = await stat(output);
  console.log(`models/umbra.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
