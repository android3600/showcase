// 밀리테크 크러셔 모델 만들기: 도형을 조립해 models/crusher.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:crusher 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildCrusherTextures, DECALS } from './crusher-textures.mjs';
import { bend, loft as loftIn, rect, stroke } from './make-shigure.mjs';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';
import { sliceGeometry } from './shell-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
const [WIDTH, HEIGHT] = [384, 192];
export const X = (px) => (px - WIDTH / 2) / SCALE;
export const Y = (py) => (HEIGHT / 2 - py) / SCALE;
const AXIS = 46.8;
export const BARREL_Y = Y(AXIS);
const BARREL = 0.082;
const BORE = 0.056;
const BODY = 0.1; // 기관부 두께의 절반
const WELL = 0.11; // 탄창이 꽂히는 자리
const HOOD = 0.116; // 앞쪽 옆판
const COVER = 0.101; // 은빛 덮개
const PUMP = 0.112; // 앞손잡이
const GRIP = 0.08;
const MAGAZINE = 0.074;
const ROUND = 0.075; // 윗면 모서리의 반지름

const { slab, screw, box, rail, ring, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const loft = (stations) => loftIn(stations, [X, Y]);
const sides = (make) => both((side) => make(side)).flat();
/** 오른쪽 절반의 단면 [z, 화소 y] 을 좌우로 펼친다 */
const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.003, holes = []) =>
  sides((side) => [slab(outline, thickness / 2, bevel, holes).translate(0, 0, side * (z - thickness / 2))]);
/** 위쪽 모서리가 둥근 옆면에서 화소 높이 py 인 자리의 z */
const roundAt = (half, top) => (py) => half - ROUND + Math.sqrt(Math.max(0, ROUND ** 2 - (Math.max(0, top + ROUND * SCALE - py) / SCALE) ** 2));

/** 굽거나 기운 옆면을 따라 붙는 판. surface 는 높이마다 바깥 면의 z 를 준다 */
const cling = (outline, surface, thickness = 0.016, bevel = 0.003) => sides((side) => {
  const heights = outline.map(([, py]) => py);
  const [top, bottom] = [Math.min(...heights), Math.max(...heights)];
  const cuts = Array.from({ length: Math.ceil(bottom - top) }, (_, i) => Y(top + i + 0.5));
  const g = sliceGeometry(slab(outline, thickness / 2, bevel), 'y', cuts);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setZ(i, p.getZ(i) + side * (surface(HEIGHT / 2 - p.getY(i) * SCALE) - thickness / 2));
  return [g];
});

const TOP = 33.4;
const onBody = roundAt(BODY, TOP);
const onCover = roundAt(COVER, 31.2);
/** 옆으로 뚫린 긴 창 */
const WINDOW = { left: 94, right: 129, top: 49, bottom: 55.4 };

/** 기관부. 뒤는 비스듬히 낮아지고, 가운데 창은 위아래 덩어리로 나눠 비운다 */
const buildReceiver = () => {
  const { left, right, top, bottom } = WINDOW;
  return [
    loft([[41, 0.066, 50, 61, 0.04, 0.02], [42, 0.076, 49, 62.4, 0.05, 0.022], [57, 0.088, 45.4, 75.4, 0.064, 0.022], [60, 0.09, 44.8, 77, 0.066, 0.02], [81.6, 0.096, 39.9, 77, 0.07, 0.016]]),
    loft([[81, 0.091, 40.8, 76.4, 0.066, 0.016], [84, 0.091, 40.2, 76.4, 0.066, 0.016]]),
    loft([[82.8, 0.097, 39.8, 77, ROUND, 0.016], [84, BODY, 39.2, 77, ROUND, 0.016], [left, BODY, 36.6, 77, ROUND, 0.016]]),
    loft([[left - 0.1, BODY, 36.6, top, ROUND, 0.002], [104, BODY, 34.4, top, ROUND, 0.002], [113, BODY, TOP, top, ROUND, 0.002], [right + 0.1, BODY, TOP, top, ROUND, 0.002]]),
    loft([[left - 0.1, BODY, bottom, 77, 0.002, 0.016], [right + 0.1, BODY, bottom, 77, 0.002, 0.016]]),
    loft([[right, BODY, TOP, 77, ROUND, 0.016], [197.6, BODY, TOP, 77, ROUND, 0.016], [198.8, 0.096, 34, 76.6, ROUND - 0.004, 0.014]]),
    // 창 위에서 내려온 톱니
    ...Array.from({ length: 9 }, (_, i) => 97.6 + i * 3.7).map((px) => slab([[px - 0.8, 48.6], [px + 0.8, 48.6], [px + 0.4, 52.6], [px - 0.4, 52.6]], BODY - 0.004, 0.002)),
  ];
};
/** 노리쇠 덮개와 옆면에 덧댄 판 */
const buildPanel = () => [
  ...cling([[133, 45], [136.4, 42], [143.6, 36.8], [183.2, 36.8], [185, 38.4], [185, 42], [156, 42], [146, 44.8]], (py) => onBody(py) + 0.007, 0.02, 0.004),
  // 위를 보고 기운 긴 턱
  ...cling([[128, 57.8], [200.6, 57.8], [200.6, 60.6], [189, 63.8], [136, 63.8]], (py) => BODY + 0.002 + 0.0035 * Math.max(0, py - 57.8), 0.024, 0.003),
];
const buildBars = () => [
  ...plate(rect(131, 46.6, 164.4, 48.6), BODY + 0.004, 0.014, 0.004),
  ...plate(rect(131, 52, 179.4, 53.6), BODY + 0.004, 0.014, 0.004),
];
const buildBodyTrim = () => [
  ...plate(rect(86, 56.8, 129, 58.2), BODY + 0.004, 0.012, 0.003),
  ...plate([[168.4, 43], [184.6, 43], [184.6, 48.6], [169.6, 48.6], [168, 47]], BODY + 0.004, 0.014, 0.003),
  ...sides((side) => [screw(89.4, 52, side * (BODY - 0.004), 0.03), screw(183, 53.8, side * (BODY - 0.003), 0.016), screw(194, 53, side * (BODY - 0.003), 0.014)]),
  // 탄창을 빼는 단추
  ...[67.2, 69.8, 72.4].flatMap((py) => plate(rect(115.6, py, 127, py + 1.9), BODY + 0.012, 0.03, 0.004)),
  ...plate(rect(157, 69.6, 185.6, 70.6), WELL + 0.003, 0.01, 0.002),
];
const buildBodyDark = () => [
  ...plate(rect(130.6, 44.9, 166, 46.6), BODY + 0.0012, 0.012, 0.001),
  ...plate(rect(130.6, 49.8, 179.6, 52), BODY + 0.0012, 0.012, 0.001),
  ...plate([[165, 44.6], [168.2, 42.6], [167.4, 49.4], [165.4, 49.4]], BODY + 0.0016, 0.012, 0.001),
  ...plate(rect(114.6, 66, 127.8, 74.8), BODY + 0.0012, 0.012, 0.001),
  ...sides((side) => [screw(89.4, 52, side * (BODY - 0.003), 0.021)]),
  ...plate(rect(156, 66.6, 186, 69.6), WELL + 0.0012, 0.01, 0.001),
];

/** 탄창이 꽂히는 자리와 그 앞의 턱 */
const buildWell = () => [
  slab([[128.8, 60], [198, 60], [197, 63.4], [190, 66.6], [190, 81], [129.4, 94], [127.6, 92.6]], WELL, 0.008),
  slab([[186, 64], [198.4, 64], [198.4, 75], [196, 78], [186, 80.6]], BODY - 0.012, 0.007),
];
const buildLip = () => [
  slab([[127.2, 92.6], [128.4, 91.4], [191.4, 78.4], [193.8, 79.2], [194.2, 82.4], [192.8, 83.8], [129.8, 96.4], [127.4, 95.6]], WELL + 0.014, 0.014),
];

/** 윗레일과 뒤 가늠쇠 */
const buildRail = () => [
  rail(mirrored([[0.044, 29.2], [0.05, 29.8], [0.05, 31], [0.038, 31.8], [0.038, 32.4], [0.05, 32.8], [0.05, 34.4]]), 115, 198.4, 0.004),
  ...sides((side) => [slab([[120.4, 29.6], [122.4, 26], [125.6, 22.6], [128.4, 20.4], [133, 20], [134.8, 21.6], [136, 29.6]], 0.009, 0.003).translate(0, 0, side * 0.034)]),
  box(120.6, 27, 135.8, 29.6, 0.036, 0.004),
  slab([[127.4, 27.4], [128.6, 23], [133, 23], [133.6, 27.4]], 0.012, 0.003),
  // 앞 가늠쇠
  slab([[286, 31.6], [288, 29.2], [307.4, 29.2], [308.2, 30], [308.2, 32], [286, 32]], 0.04, 0.004),
  slab([[296.2, 29.6], [298.4, 25.6], [301, 20], [304.8, 20], [304.8, 24.8], [301.6, 24.8], [300.8, 26.6], [305.4, 26.6], [306, 29.6]], 0.017, 0.004),
];
const buildRailDark = () => [
  ...Array.from({ length: 13 }, (_, i) => box(139 + i * 4.5, 28.7, 141 + i * 4.5, 30, 0.052, 0.002)),
  ...sides((side) => [screw(130.6, 24.4, side * 0.034, 0.018), screw(291, 30.6, side * 0.0315, 0.007)]),
];

/** 기관부와 총열 덮개를 잇는 고리 */
const buildCollar = () => [
  loft([[198.4, 0.094, 34.6, 66, 0.07, 0.03], [206.8, 0.094, 34.6, 66, 0.07, 0.03]]),
  loft([[200.4, 0.103, 33.2, 65.4, ROUND, 0.03], [205.4, 0.103, 33.2, 65.4, ROUND, 0.03]]),
  // 덮개 아래의 옆벽
  loft([[206, COVER - 0.004, 44, 50.2, 0.004, 0.004], [286, COVER - 0.004, 44, 50.2, 0.004, 0.004]]),
];
/** 총열을 덮은 은빛 판. 앞 끝은 비스듬히 낮아진다 */
const buildCover = () => [
  loft([[207, COVER - 0.004, 32.2, 45.2, ROUND, 0.004], [208.6, COVER + 0.004, 31.4, 45.2, ROUND, 0.004], [211.2, COVER + 0.004, 31.4, 45.2, ROUND, 0.004], [211.8, COVER, 31.8, 45.2, ROUND, 0.004]]),
  loft([[211.8, COVER, 31.2, 45.4, ROUND, 0.004], [313, COVER, 31.2, 45.4, ROUND, 0.004], [321, COVER, 32.6, 45.4, ROUND, 0.004], [329, COVER - 0.003, 35.2, 45.4, ROUND, 0.004], [333.6, COVER - 0.01, 37.8, 45.4, 0.066, 0.004]]),
];
const buildCoverDark = () => [
  ...[222.4, 247].flatMap((px) => cling([[px, 36.4], [px + 15, 36.4], [px + 16.4, 37.3], [px + 15, 38.5], [px + 11, 38.5], [px + 10.6, 37.6], [px + 0.6, 37.6]], (py) => onCover(py) + 0.0015, 0.012, 0.0006)),
  // 덮개 밑으로 보이는 어두운 속
  loft([[206, 0.078, 49, 65.8, 0.01, 0.03], [331, 0.078, 49, 65.8, 0.01, 0.03]]),
  ...[219.6, 244, 268.2].flatMap((px) => sides((side) => [screw(px, 47, side * (COVER + 0.002), 0.011)])),
];
/** 덮개를 조이는 걸쇠 셋 */
const buildClips = () => [219.6, 244, 268.2].flatMap((px) => [
  ...plate([[px - 1.9, 43.4], [px + 1.9, 43.4], [px + 2, 51], [px - 2, 51]], COVER + 0.007, 0.018, 0.004),
  ...sides((side) => [ring(px, 47, side * (COVER + 0.008), 0.021, 0.0065)]),
]);

/** 앞쪽 옆판: 비스듬한 구멍 셋으로 총열이 들여다보인다 */
const SLOTS = [0, 7.2, 14.4];
const slot = (dx) => [[300.4 + dx, 59.4], [304 + dx, 59.4], [310 + dx, 45], [306.4 + dx, 45]].reverse();
const buildHood = () => [
  ...plate([[276, 46.4], [284, 38.2], [315, 37.8], [326, 40.2], [333.4, 42.4], [334.2, 44], [334.2, 64], [333, 65.4], [279, 65.4], [276, 60]], HOOD, 0.03, 0.007, SLOTS.map(slot)),
  slab([[327, 42.6], [333.2, 43.6], [333.8, 45], [333.8, 63.8], [332.6, 65.2], [327, 65.2]], HOOD - 0.008, 0.006),
];
const buildHoodTrim = () => [
  ...SLOTS.flatMap((dx) => plate(stroke([[304.4 + dx, 59.8], [310.4 + dx, 45.2]], 0.9), HOOD + 0.004, 0.014, 0.002)),
  ...sides((side) => [screw(328.6, 47, side * (HOOD - 0.007), 0.011), screw(328.6, 60, side * (HOOD - 0.007), 0.011)]),
];
/** 옆판 아래를 막은 검은 받침 */
const buildUnder = () => [slab([[279, 63.4], [333.8, 63.4], [333, 66.4], [280, 66.4]], HOOD + 0.001, 0.006)];

/** 굵은 총열과 그 아래 탄창 통 */
const buildBarrel = () => [
  pipe(290, 352, BARREL, BORE, BARREL_Y),
  tube([[334, BARREL], [334, BARREL + 0.004], [335.4, BARREL + 0.004], [335.4, BARREL]], BARREL_Y),
  tube([[290, 0], [290, 0.043], [341.2, 0.043], [342, 0.036], [342, 0.026], [340, 0.024], [340, 0]], Y(60)),
];

/** 앞손잡이: 테를 두르고 가로로 골을 냈다 */
const buildPump = () => [
  slab([[201, 72], [202.4, 69], [214, 55.6], [217, 53.8], [268, 53.8], [272, 55.8], [280.6, 70.6], [279, 75], [276.6, 76.4], [204, 76.4], [201.4, 75]], PUMP, 0.012),
  ...[
    [[216.6, 57], [234, 57], [234, 64], [212, 64]], [[236, 57], [251, 57], [251, 64], [236, 64]], [[253, 57], [268, 57], [273.4, 64], [253, 64]],
    [[210.6, 66], [234, 66], [234, 71], [207, 71]], [[236, 66], [251, 66], [251, 71], [236, 71]], [[253, 66], [274.4, 66], [277.2, 71], [253, 71]],
    [[205.6, 72.6], [217.4, 72.6], [217.4, 76], [204.6, 76]], [[219.4, 72.6], [233, 72.6], [233, 76], [219.4, 76]], [[235, 72.6], [250, 72.6], [250, 76], [235, 76]],
    [[252, 72.6], [266, 72.6], [266, 76], [252, 76]], [[268, 72.6], [277.6, 72.6], [276, 76], [268, 76]],
  ].flatMap((outline) => plate(outline, PUMP + 0.012, 0.03, 0.008)),
];
const buildPumpTrim = () => [
  ...plate(stroke([[202.4, 73.4], [214.6, 56.8], [218, 55.2], [267.4, 55.2], [271.6, 57.2], [279.4, 70.8]], 1.5), PUMP + 0.012, 0.03, 0.004),
  ...[[216.4, 62], [271.6, 62]].flatMap(([px, py]) => sides((side) => [screw(px, py, side * (PUMP + 0.007), 0.016)])),
];
/** 앞손잡이 앞의 걸쇠와 멜빵 고리 */
const buildLatch = () => [
  slab([[278, 65], [290, 65], [290, 71.6], [284, 73], [279, 72]], 0.045, 0.006),
  slab([[284, 69.4], [296, 69.4], [296, 74.6], [285, 75]], 0.03, 0.006),
];
const buildLoop = () => [
  slab([[291.6, 70.6], [293.4, 68.2], [299.4, 68.2], [300, 69.4], [300, 74], [293, 75]], 0.036, 0.007),
  slab([[291.6, 73.6], [300, 73.6], [299.2, 80.6], [297.4, 80.8], [292, 76.4]], 0.011, 0.003, [[[294, 75], [298.4, 75], [298, 78.8]].reverse()]),
];

/** 권총 손잡이 */
const buildGrip = () => [
  slab([[56, 73], [57, 80], [54.4, 86], [49.4, 93], [43, 99.6], [38, 105.6], [34.2, 112], [32.2, 120], [32.2, 128], [33.6, 132.4], [36.4, 134.8], [58.6, 141], [61.8, 140.6], [63.8, 138],
    [64.4, 130], [66, 126], [70, 118.6], [74.4, 109.6], [77.6, 101.6], [80.6, 98.6], [86, 97], [90.6, 96], [88.4, 92.8], [85.8, 89.4], [85, 85], [85.6, 81], [88.4, 77.8], [93, 76.4], [93, 73]], GRIP, 0.026),
];
const buildGripLines = () => Array.from({ length: 7 }, (_, i) => {
  const [px, py] = [52.4 - i * 1.6, 100.4 + i * 3.4];
  return plate(stroke([[px, py], [px + 16, py + 4.8]], 0.7), GRIP + 0.003, 0.012, 0.002);
}).flat();
const DIMPLES = [[61, 81.8], [67, 82.2], [73.2, 82.4], [60, 86.2], [66.4, 87], [72.4, 87.4], [59, 90.8], [65.4, 91.4], [71.4, 92], [57.6, 95.6], [64.2, 96.6], [70, 97.2]];
const buildGripDark = () => DIMPLES.flatMap(([px, py]) => sides((side) => [screw(px, py, side * (GRIP - 0.0085), 0.0125)]));
const buildTrigger = () => [trigger([[103.6, 74.5, 4], [101.8, 81, 3.6], [101.8, 87, 3], [104, 92, 2.4], [107.4, 95.4, 1.5]], 0.034)];
/** 방아쇠울. 앞쪽 절반은 탄창과 색이 같다 */
const buildGuard = () => [slab(stroke(bend([[84.6, 93.4], [90, 94.6], [97, 97.8], [103.4, 100.4], [108, 100], [113.4, 97.2]]), 2.4), 0.034, 0.008)];
const buildGuardFront = () => [
  slab([[112.4, 96.4], [120, 92.6], [124, 89.6], [125.4, 86], [125.4, 76], [128.6, 76], [128.6, 92], [130.4, 97.6], [132.8, 98], [133.2, 101.4], [131.6, 101.8], [128.8, 99.4], [123.6, 98.4], [121, 95], [113.6, 98.6]], 0.036, 0.008),
  slab([[129, 98.6], [133, 99.4], [132.6, 106], [132, 109.8], [130.2, 109.8], [129.2, 104]], 0.026, 0.006),
];

/** 비스듬히 꽂힌 상자형 탄창 */
const buildMagazine = () => [
  slab([[133.6, 92], [187, 81], [187.6, 97], [189, 109], [191.6, 123.4], [195.4, 141.6], [196.6, 148], [186, 153], [150, 161.6], [147, 161.6], [145, 158], [142.4, 147], [139, 131], [136.4, 114], [134.6, 100]], MAGAZINE, 0.012),
  // 가운데 등줄기와 양옆의 턱
  ...plate([[156, 92], [170, 89], [182, 151], [166, 155]], MAGAZINE + 0.006, 0.02, 0.005),
  ...[
    [[135.6, 114.8], [154.6, 111.2], [155.8, 116], [137, 119.6]], [[138.8, 133], [157.6, 129], [158.8, 133.8], [140.4, 137.8]], [[142.4, 150.4], [161.6, 146.2], [162, 147.8], [143, 152]],
    [[171.6, 109.4], [190, 105.8], [190.4, 110.8], [172.6, 114.4]], [[174.8, 126.4], [192.4, 122.4], [193.2, 127], [175.8, 131.2]], [[178, 142.4], [196, 138.4], [196.4, 140], [178.4, 144]],
  ].flatMap((outline) => plate(outline, MAGAZINE + 0.01, 0.03, 0.005)),
  slab([[145.2, 158.6], [186, 149.4], [186.6, 153.4], [170, 157.8], [150, 162.4], [146.8, 162]], MAGAZINE + 0.01, 0.006),
  slab([[185.6, 149], [188.4, 146.4], [197, 143.8], [199.4, 144.8], [200.6, 147.6], [200, 150.6], [197.4, 152.4], [186.4, 154.4]], MAGAZINE + 0.012, 0.012),
  slab([[154.6, 159], [169.2, 156], [168.6, 160], [170, 168.8], [158, 171.6], [156.4, 167]], 0.05, 0.01),
];
const buildMagazineDark = () => [
  ...plate(stroke([[135.6, 101.2], [153.4, 98.8]], 0.9), MAGAZINE + 0.0012, 0.01, 0.001),
  ...plate(stroke([[171, 97.6], [187, 94.6]], 0.9), MAGAZINE + 0.0012, 0.01, 0.001),
  ...sides((side) => [screw(196.8, 148, side * (MAGAZINE + 0.006), 0.013)]),
];

const DEFAULT_DECALS = [
  ['name', 0.2, 0.0293, 146, 74, WELL + 0.0012],
  ['serial', 0.12, 0.0194, 172, 75.6, WELL + 0.0012],
  ['mark', 0.05, 0.05, 243.6, 60.6, PUMP + 0.0132],
];

/** 옆모습 그림 한 장을 총 전체에 비춘다. 자리마다 색이 다른 칠에 쓴다 */
function project(g) {
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, (p.getX(i) * SCALE + WIDTH / 2) / WIDTH, (HEIGHT / 2 - p.getY(i) * SCALE) / HEIGHT);
  return g;
}

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {Record<string, string>} [options.surfaces] 부품 표면 { 부품 이름: 표면 }
 * @param {string} [options.coat] 옆모습 그림(384x192 비율) 한 장으로 된 표면의 이름. 이 표면을 쓰는 부품은 그림을 옆에서 비춘다
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z]
 * @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]}
 */
export function buildCrusherParts({ surfaces = {}, coat, decals = DEFAULT_DECALS } = {}) {
  const parts = [
    ['receiver', 'body', buildReceiver(), 0.4],
    ['panel', 'panel', buildPanel(), 0.4],
    ['bars', 'steel', buildBars(), 0.4],
    ['body-trim', 'lip', buildBodyTrim(), 0.3],
    ['well', 'body', buildWell(), 0.4],
    ['lip', 'lip', buildLip(), 0.4],
    ['rail', 'black', buildRail(), 0.3],
    ['collar', 'body', buildCollar(), 0.3],
    ['cover', 'silver', buildCover(), 0.5],
    ['clips', 'lip', buildClips(), 0.3],
    ['hood', 'body', buildHood(), 0.4],
    ['hood-trim', 'lip', buildHoodTrim(), 0.3],
    ['under', 'black', buildUnder(), 0.3],
    ['barrel', 'barrel', buildBarrel(), 0.4],
    ['pump', 'black', buildPump(), 0.3],
    ['pump-trim', 'lip', buildPumpTrim(), 0.3],
    ['latch', 'body', buildLatch(), 0.3],
    ['loop', 'lip', buildLoop(), 0.3],
    ['grip', 'grip', [...buildGrip(), ...buildGripLines()], 0.25],
    ['trigger', 'lip', buildTrigger(), 0.2],
    ['guard', 'grip', buildGuard(), 0.2],
    ['guard-front', 'magazine', buildGuardFront(), 0.5],
    ['magazine', 'magazine', buildMagazine(), 0.5],
    ['dark', 'dark', [...buildBodyDark(), ...buildRailDark(), ...buildCoverDark(), ...buildGripDark(), ...buildMagazineDark()], 0.3],
  ].map(([name, original, pieces, tile]) => {
    const surface = surfaces[name] ?? original;
    const geometry = mergeGeometries(pieces.map((g) => finish(g, tile)));
    return { name, geometry: surface === coat ? project(geometry) : geometry, material: { surface } };
  });
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.14, strength: 1.5 });

  parts.push({ name: 'void', geometry: finish(plug(337, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => place(DECALS, ...item))).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeCrusher(outputPath) {
  const { decal, ...surfaces } = await buildCrusherTextures();
  await writeModel(outputPath, 'crusher', buildCrusherParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/crusher.glb');
  await writeCrusher(output);
  const { size } = await stat(output);
  console.log(`models/crusher.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
