// 밀리테크 M-179E 아킬레스 모델 만들기: 도형을 조립해 models/achilles.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:achilles 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildAchillesTextures, DECALS } from './achilles-textures.mjs';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
const MIDDLE = 95;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (MIDDLE - py) / SCALE;
const BARREL_PX = 72.6;
export const BARREL_Y = Y(BARREL_PX);
const BORE = 0.036;
const TUBE_PX = 84.4; // 아래쪽 가는 관
// 좌우 두께의 절반
const STOCK = 0.084;
export const FRAME = 0.07;
const RECEIVER = 0.082;
const SHROUD = 0.1; // 위쪽 긴 총열 덮개
export const GUARD = 0.112; // 앞덮개
const FOREGRIP = 0.066;
const RACK = 0.076; // 앞쪽 아래의 칸칸이 나뉜 상자

const { slab, screw, box, rail, ring, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
/** 오른쪽 절반의 단면 [z, 화소 y] 을 좌우로 펼친다 */
const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.014, bevel = 0.002) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);
/** 위로 갈수록 좁아지는 지붕. low 높이에서 제 두께, top 높이에서 narrow 배가 된다 */
function roof(outline, half, top, low, narrow) {
  const g = slab(outline, half, 0.004);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const rise = Math.min(1, Math.max(0, (low - (MIDDLE - p.getY(i) * SCALE)) / (low - top)));
    p.setZ(i, p.getZ(i) * (1 - (1 - narrow) * rise));
  }
  return g;
}
/** 둥근 홈에 앉은 나사 */
const bolt = (px, py, z, radius = 0.02) => sides((side) => [ring(px, py, side * z, radius, 0.004), screw(px, py, side * (z - 0.007), radius * 0.62)]);

/** 뒤쪽이 톱니처럼 깎인 어깨받이 */
const buildPad = () => {
  const teeth = Array.from({ length: 14 }, (_, i) => [[33.8, 103 - i * 2], [32.6, 102.4 - i * 2], [32.6, 101.6 - i * 2]]).flat();
  return [slab([[40.4, 73.2], [40.4, 105.4], [32.6, 105.4], [32.4, 103.4], ...teeth, [32.4, 74.2], [33.4, 73]], STOCK + 0.004, 0.008)];
};

/** 개머리판: 위로 갈수록 좁아지는 긴 몸체와 어깨 쪽으로 내려온 판 */
const buildStock = () => [
  slab([[39.6, 76], [156, 76], [157.6, 78.4], [157, 80], [137, 80], [137, 84.8], [56, 84.8], [56, 103.4], [63, 105.4], [39.6, 105.4]], STOCK, 0.006),
];
const buildStockRoof = () => [
  roof([[39.6, 73.8], [115, 72.4], [117.6, 71], [149.4, 70.8], [155.6, 75], [156, 76.4], [39.6, 76.4]], STOCK, 71.6, 76.4, 0.62),
];
/** 지붕이 꺾이는 곳의 밝은 선 */
const buildStockLine = () => plate([[39.8, 75], [115.4, 74.6], [118, 73], [149.6, 72.9], [154.6, 76], [154.6, 77.4], [149, 74.4], [118.6, 74.4], [116, 76.4], [39.8, 76.8]], STOCK + 0.003, 0.02, 0.003);
/** 지붕 등의 낮은 턱과 홈 */
const buildStockTrim = () => [
  slab(rect(45, 72.8, 113, 74.6), 0.03, 0.004),
  slab([[130, 71.4], [130.6, 69], [135, 69], [136.8, 70], [137, 71.4]], 0.026, 0.004),
  slab([[141.6, 71.4], [142.4, 69.8], [149.4, 69.8], [150.4, 71.4]], 0.032, 0.004),
  ...plate(rect(143.6, 76.6, 151, 78.8), RECEIVER + 0.012, 0.024, 0.004),
];

/** 개머리판 아래로 이어진 뼈대. 손이 들어가는 자리가 뚫려 있다 */
const buildFrame = () => [
  slab([
    [52, 84.6], [138, 84.6], [138, 90.6], [96.4, 90.6], [93.6, 91.8], [91.6, 94], [90.5, 97], [90.6, 101], [91.8, 104.2], [94.6, 106.8], [98, 108.6], [122.4, 119.6],
    [131, 120], [138.6, 121.8], [140.8, 124.2], [141, 127.4], [139.8, 128.6], [125, 128.6], [121.6, 127.4], [62, 104.8], [52, 103.6],
  ], FRAME + 0.022, 0.012),
];
/** 뼈대 위의 덧판과 가장자리 */
const buildFramePanels = () => [
  ...plate([[53, 86], [60, 86], [60, 103], [53, 102.6]], FRAME + 0.029),
  ...plate([[76.4, 86.4], [88.6, 86.4], [87.4, 92], [86.6, 98], [87.6, 104], [90.6, 108.6], [91, 114], [76.4, 108.6]], FRAME + 0.027),
  ...plate(rect(99, 86, 112, 89.4), FRAME + 0.028),
  ...plate(rect(48.4, 95.4, 52.4, 99), STOCK + 0.014, 0.03, 0.005),
  ...plate([[122, 121.4], [137.6, 122.6], [139.4, 124.6], [139.4, 127], [126, 127], [122, 125.6]], FRAME + 0.027),
];

const buildGrip = () => [
  slab(smoothOutline([
    [130, 89], [136, 89], [141, 93], [143, 99], [142.6, 104], [141.2, 110], [140, 116], [139.4, 121.4], [131, 121.6], [123, 121], [123.4, 116.4], [125, 110], [127, 104.4], [129.4, 99.4], [130.2, 94],
  ], 90), 0.088, 0.034),
];

const GUARD_HOLE = [[146, 98.4], [147, 97.2], [160, 97.2], [159, 99.8], [156.8, 102.2], [147, 102.2], [146, 101.4]];
/** 방아쇠집과 방아쇠울 */
const buildHousing = () => [
  slab([[137, 93.4], [163, 93.4], [163, 98], [160.6, 101], [158, 104], [154, 104.8], [143.6, 104.4], [141.8, 107.2], [139.6, 106.4], [136.8, 103.4]], 0.052, 0.008, [GUARD_HOLE]),
  ...plate(rect(138.4, 95.6, 145, 103), 0.074, 0.03, 0.006),
];
const buildTrigger = () => [trigger([[150.6, 95.6, 3.2], [149.9, 97.6, 3], [149.7, 99.4, 2.5], [150.4, 101.4, 1.5]], 0.034)];

/** 기관부: 칸칸이 나뉜 상자들 */
const buildReceiver = () => [
  slab([[137, 80], [181, 80], [181, 96.6], [176, 97.4], [161, 97.4], [160, 95], [137, 95]], RECEIVER - 0.014, 0.006),
  ...plate([[156, 82], [160.4, 82], [160.4, 95], [156, 95]], RECEIVER + 0.008, 0.034, 0.005),
  ...plate(rect(160, 81.4, 180, 84), RECEIVER + 0.004, 0.03, 0.004),
  ...plate(rect(161, 85.6, 180, 89.6), RECEIVER, 0.026, 0.004),
  // 앞덮개로 이어지는 목
  slab(rect(179, 80, 192, 87.6), RECEIVER - 0.006, 0.006),
  // 전지가 들어앉은 둥근 통
  tube([[161.4, 0], [161.4, 0.07], [162.4, 0.078], [176.6, 0.078], [177.6, 0.07], [177.6, 0]], Y(92.4)),
];
/** 기관부 뒤쪽 상자 */
const buildBreech = () => [
  ...plate([[137.6, 81.6], [150.6, 81.6], [150.6, 90.6], [137.6, 90.6]], RECEIVER + 0.004, 0.03, 0.005),
  ...plate([[142, 83.6], [147.4, 83.6], [148.8, 85], [148.8, 87.6], [147.4, 89], [142, 89], [140.6, 87.6], [140.6, 85]], RECEIVER + 0.011, 0.02, 0.004),
  ...plate([[142.8, 85], [147, 85], [147.6, 85.6], [147.6, 87.2], [147, 87.8], [142.8, 87.8], [142.2, 87.2], [142.2, 85.6]], RECEIVER + 0.017, 0.02, 0.004),
];
/** 뒤쪽 상자를 두른 밝은 띠 */
const buildBreechEdge = () => [
  ...plate(rect(137, 78.8, 142.4, 81), RECEIVER + 0.012, 0.03, 0.004), ...plate(rect(142.9, 78.5, 151.4, 81), RECEIVER + 0.014, 0.03, 0.004),
  ...plate(rect(151.9, 78.8, 156, 81), RECEIVER + 0.01, 0.03, 0.004),
  ...plate(rect(152, 83.2, 156, 84), RECEIVER - 0.002, 0.02), ...plate(rect(152, 87, 156, 87.8), RECEIVER - 0.002, 0.02),
];
/** 기관부 앞쪽의 밝은 띠 */
const buildReceiverEdge = () => [
  ...plate(rect(164.6, 84.1, 175, 85.1), RECEIVER + 0.004, 0.02),
  ...plate([[160.8, 89.5], [177.8, 89.5], [177.8, 91.6], [172, 91.6], [171, 90.4], [166.6, 90.4], [165.6, 91.6], [160.8, 91.6]], RECEIVER + 0.012, 0.03, 0.004),
  ...plate(rect(142, 94.8, 160, 95.8), 0.056, 0.016),
];

/** 위쪽 긴 총열 덮개의 뒤쪽 옆면. 앞뒤 끝이 비스듬히 깎였다 */
const buildCover = () => [
  slab([[157, 78], [173.4, 66.4], [278.2, 66.4], [290.6, 76], [290.6, 80], [157, 80.4]], SHROUD, 0.006),
];
/** 총열 덮개의 앞쪽 */
const buildShroud = () => [
  slab([[277, 66.4], [342, 66.4], [342, 79.8], [289.4, 79.8], [289.4, 76.2]], SHROUD - 0.003, 0.006),
  // 총구 쪽 테두리: 총열이 지나는 구멍이 뚫려 있다
  rail(mirrored([[0.046, 63.8], [SHROUD - 0.004, 67], [SHROUD - 0.004, 77.4], [0.08, 79.8]]), 341.6, 345, 0.004, [[BARREL_PX, BORE + 0.006]]),
];
/** 은빛 지붕과 비스듬한 뒤 모서리 */
const buildSilver = () => [
  roof([[173.6, 67], [173.6, 64], [175, 62.9], [219.6, 62.8], [221, 61.7], [276, 61.7], [277.2, 62.8], [277.2, 67]], SHROUD + 0.004, 61.7, 67, 0.46),
  slab([[156, 77.8], [155.8, 75.2], [164, 70.4], [171, 65], [173.8, 63.8], [173.8, 67], [161.6, 75.6]], SHROUD + 0.004, 0.012),
  ...sides((side) => [box(163.4, 65.6, 172, 68, 0.012, 0.004).translate(0, 0, side * 0.034)]),
];
/** 앞쪽 지붕과 총구 위쪽 */
const buildFrontRoof = () => [
  roof([[278, 66.2], [278, 62.9], [280.6, 62.9], [282, 63.7], [342.6, 63.7], [344.4, 65], [344.4, 66.2]], SHROUD + 0.002, 61.9, 66.2, 0.46),
  slab([[345, 66.4], [351, 66.4], [351.6, 67.2], [351.6, 68], [345, 68]], 0.05, 0.004),
];
/** 덮개 옆면의 선과 표식 */
const buildShroudTrim = () => [
  ...plate([[277.8, 66.8], [279, 66.8], [291.4, 76.2], [291.4, 77.2], [289.8, 76.8]], SHROUD + 0.003, 0.01, 0.001),
  ...Array.from({ length: 6 }, (_, i) => plate(rect(295 + i * 8, 68.6, 296 + i * 8, 71), SHROUD + 0.002, 0.01, 0.001)).flat(),
  ...plate(rect(217, 78.2, 290, 79.1), SHROUD + 0.002, 0.01, 0.001),
  ...[[222.8, 73.6], [267, 73.6], [174.8, 69.2], [276, 69]].flatMap(([px, py]) => sides((side) => [screw(px, py, side * (SHROUD - 0.006), 0.009)])),
];
/** 앞쪽 아래의 옅은 띠 */
const buildFrontBand = () => plate([[291.8, 77.2], [342, 77.2], [342, 79.6], [291.8, 79.6]], SHROUD + 0.004);
/** 뒤쪽 옆면 아래를 지나는 색 띠. 변형에만 있다 */
const buildCoverBand = () => plate([[163, 74.8], [288, 74.8], [289.8, 76.4], [289.8, 78], [159.4, 78]], SHROUD + 0.0025, 0.01, 0.001);
/** 이름판 */
const buildNamePlate = () => [
  ...plate([[176.8, 77.2], [179.8, 71], [199.6, 71], [205, 75], [204, 77.2]], SHROUD + 0.008, 0.024, 0.004),
];
/** 네모난 총구. 총열 구멍이 앞으로 뚫려 있다 */
const buildMuzzle = () => [
  rail(mirrored([[0.05, 67.4], [0.066, 69], [0.066, 76.4], [0.05, 78.8]]), 344.6, 352, 0.006, [[BARREL_PX, BORE]]),
];
const buildMuzzleRim = () => [pipe(350.4, 352.8, BORE + 0.012, BORE, BARREL_Y)];

/** 위쪽 손잡이 겸 가늠 막대 */
const buildTop = () => [
  slab([[152.4, 72], [153.6, 69.2], [156.4, 68.4], [160.4, 64.4], [161.8, 60], [163, 58.9], [209, 58.9], [210.8, 60], [210.8, 61.6], [209.4, 62.6], [176, 62.6], [172.4, 65], [164, 65], [164, 72]], 0.044, 0.006),
];
const buildTopGroove = () => [
  ...plate([[164, 60.4], [206, 60.4], [206, 61.6], [164, 61.6]], 0.046, 0.01, 0.001),
];

/** 아래쪽 가는 관과 그 앞머리 */
const buildTube = () => [
  tube([[179, 0], [179, 0.04], [342.6, 0.04], [343.2, 0.036], [343.2, 0]], Y(TUBE_PX)),
  // 관을 덮개에 매다는 고리
  ...[[249, 255], [256, 262], [263, 269], [299.6, 305], [307, 313]].map(([left, right]) => box(left, 79.4, right, 82, 0.034, 0.004)),
];
const buildTubeCap = () => [pipe(343, 349, 0.036, 0.018, Y(TUBE_PX)), tube([[342, 0], [342, 0.03], [344, 0.03], [344, 0]], Y(TUBE_PX))];

/** 앞쪽 아래의 칸막이 상자 */
const buildRack = () => [
  slab([[272, 85.4], [340.4, 85.4], [340.4, 88], [339, 95.8], [272, 95.8]], RACK - 0.012, 0.005),
  ...Array.from({ length: 11 }, (_, i) => {
    const left = 274 + i * 5.9;
    return plate([[left, 86.4], [left + 4.9, 86.4], [left + 4.9, 95.2], [left, 95.2]], RACK, 0.024, 0.004);
  }).flat(),
];
const buildRackMount = () => [
  slab([[264, 84.4], [272.8, 84.4], [272.8, 96.6], [264, 96.6]], RACK + 0.01, 0.008),
];
const buildRackEdge = () => [
  ...[[273.6, 276], [277, 284], [311, 317], [318, 324], [325, 336]].flatMap(([left, right]) => plate(rect(left, 88.2, right, 88.9), RACK + 0.003, 0.01, 0.001)),
  ...bolt(268.6, 92.2, RACK + 0.012, 0.016),
];

/** 두툼한 앞덮개. 위쪽으로 긴 홈이 났다 */
const buildHandguard = () => [
  slab([[180.4, 87.4], [181.6, 86], [191, 85.6], [191.6, 88], [253.6, 88], [255, 86.8], [265, 86.8], [265, 96.4], [262.8, 100], [205.6, 100.4], [204, 101.8], [182.4, 101.8], [180, 99.6]], GUARD, 0.034),
];
const buildGuardDark = () => [
  slab(rect(190, 84.4, 256, 90), 0.078, 0.006),
  ...Array.from({ length: 6 }, (_, i) => box(193 + i * 7.2, 84.8, 199 + i * 7.2, 87.6, 0.088, 0.005)),
  // 옆면의 세모 홈과 이음 선
  ...plate([[239.4, 90], [248.6, 90], [245.6, 94], [242.4, 94]], GUARD + 0.002, 0.012, 0.002),
  ...plate(rect(184.4, 91, 185, 97), GUARD + 0.001, 0.01, 0.0005), ...plate(rect(259.4, 90, 260, 96.6), GUARD + 0.001, 0.01, 0.0005),
];
const buildGuardEdge = () => [
  ...plate([[180.8, 86.4], [184, 86.4], [182.8, 88.6], [180.8, 88.8]], GUARD - 0.008, 0.03, 0.004),
  ...plate([[238.4, 91.2], [239.6, 91.2], [241.8, 94.4], [246.2, 94.4], [248.4, 91.2], [249.6, 91.2], [246.8, 95.4], [241.2, 95.4]], GUARD + 0.004, 0.014, 0.002),
];

/** 앞손잡이: 아래로 크게 두른 테 */
const buildForegrip = () => [
  slab([
    [162.4, 97], [177, 97], [176.6, 99.6], [174, 100.8], [171.4, 101.4], [170.2, 103], [170.6, 106], [172.8, 109.8], [179.2, 119], [182, 120.4], [203.2, 120.4], [205.8, 119], [213.2, 106.4], [214.4, 103], [213, 99],
    [235, 99], [233.4, 101], [230.2, 102.4], [217.2, 123], [216.6, 125.2], [218, 126.8], [218, 129.4], [216.8, 130.6], [175, 130.6], [172.4, 129], [160, 110.8], [157.4, 107.2], [153.6, 106.6], [153, 104.4], [157.4, 103.2], [160.6, 99.4],
  ], FOREGRIP, 0.012),
  slab(rect(204, 98, 246, 101.8), 0.05, 0.006),
  slab([[244, 98], [257.6, 98], [255.4, 106.8], [247.2, 106.8], [244.6, 102]], 0.058, 0.01),
];

/** 손이 닿아 닳은 밝은 모서리 */
const buildEdge = () => [
  ...plate([[90.8, 101.4], [92.2, 104.6], [95, 107.2], [98.4, 109], [122.4, 119.8], [121.8, 121], [97.6, 110.2], [93.8, 108.2], [90.8, 105.4], [89.6, 101.6]], FRAME + 0.0245, 0.012, 0.002),
  ...plate([[181.6, 120.8], [203.4, 120.8], [206, 119.6], [207.2, 120.4], [204, 123], [181, 123], [177.6, 119.8], [178.8, 119]], FOREGRIP + 0.0025, 0.012, 0.002),
  ...plate([[171, 107.4], [178.6, 118.6], [177.4, 119.4], [169.8, 108.2]], FOREGRIP + 0.0025, 0.012, 0.002),
  ...plate([[213, 107.6], [214.4, 108.4], [207.4, 120], [206.2, 119]], FOREGRIP + 0.0025, 0.012, 0.002),
  ...plate([[162.6, 97.8], [176.4, 97.8], [176.2, 98.9], [163.2, 98.9], [158.4, 104], [157.2, 103.8]], FOREGRIP + 0.0025, 0.012, 0.002),
];
/** 뼈대와 앞손잡이의 둥근 나사 */
const buildBolts = () => [
  ...[[82.6, 97.8], [94, 112.2], [114.4, 121]].flatMap(([px, py]) => bolt(px, py, FRAME + (px < 90 ? 0.029 : 0.024))),
  ...[[168.6, 114.2], [193, 126.6]].flatMap(([px, py]) => bolt(px, py, FOREGRIP + 0.002)),
  ...bolt(251, 103.2, 0.06, 0.017), ...bolt(114, 87.4, FRAME + 0.022, 0.008),
];
/** 뼈대를 두른 흰 띠 */
const buildStripe = () => plate([[72, 86], [74.6, 86], [74.6, 108.2], [72, 107.2]], FRAME + 0.026, 0.014, 0.002);

/** 그늘진 틈과 검은 밑면 */
const buildDark = () => [
  ...plate(rect(52, 84, 137, 85.4), STOCK + 0.002, 0.012, 0.001),
  slab([[39, 104.4], [61.6, 104.4], [122, 127.2], [122, 128.8], [61, 106], [39, 106]], 0.066, 0.004),
  ...plate(rect(120.6, 87.4, 137, 89.4), FRAME + 0.024, 0.012, 0.001),
  slab(rect(164, 68, 173, 72), 0.04, 0.004),
  ...plate(rect(116.6, 77, 117.2, 84), STOCK + 0.001, 0.01, 0.0005),
  slab(rect(158, 79, 340, 82), 0.06, 0.004),
];

/** 각인 [이름, 폭, 높이, 화소 x, 화소 y, z] */
export const LABELS = [
  ['maker', 0.36, 0.046, 72, 79.8, STOCK + 0.0012],
  ['model', 0.17, 0.0316, 190, 74.2, SHROUD + 0.0092],
  ['tag', 0.024, 0.112, 73.3, 96.6, FRAME + 0.0272],
  ['warning', 0.17, 0.032, 207, 94.4, GUARD + 0.0012],
  ['emblem', 0.062, 0.0455, 104, 79.6, STOCK + 0.0012],
];

/**
 * 변형 모델(위도우 메이커, X-MOD2)은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.stock] 개머리판
 * @param {string} [options.ridge] 개머리판의 빗면
 * @param {string} [options.line] 빗면 아래의 밝은 선
 * @param {string} [options.cover] 위쪽 총열 덮개의 뒤쪽 옆면
 * @param {string} [options.band] 뒤쪽 옆면 아래를 지나는 띠 (생략하면 없다)
 * @param {string} [options.shroud] 총열 덮개의 앞쪽과 총구
 * @param {string} [options.top] 덮개의 지붕
 * @param {string} [options.frontTop] 앞쪽 지붕
 * @param {string} [options.frontBand] 앞쪽 아래의 띠
 * @param {string} [options.namePlate] 덮개의 이름판
 * @param {string} [options.frame] 개머리판 아래 뼈대
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.guard] 앞덮개
 * @param {string} [options.foregrip] 앞손잡이
 * @param {string} [options.receiver] 기관부
 * @param {string} [options.breech] 기관부 뒤쪽 상자
 * @param {string} [options.breechEdge] 뒤쪽 상자의 밝은 띠
 * @param {string} [options.rack] 앞쪽 아래의 칸막이 상자
 * @param {string} [options.stripe] 뼈대를 두른 띠
 * @param {string} [options.bolts] 뼈대와 앞손잡이의 나사
 * @param {string} [options.edge] 밝은 모서리
 * @param {[string, ...number[]][]} [options.labels] 옆면 각인
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, import('three').BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]}
 */
export function buildAchillesParts({
  stock = 'stock', ridge = stock, line = 'silver', cover = 'black', band, shroud = 'black', top = 'silver', frontTop = top, receiver = 'receiver', frontBand = receiver,
  namePlate = receiver, frame = 'frame', grip = 'grip', guard = 'guard', foregrip = frame, breech = receiver, breechEdge = 'steel', rack = shroud,
  stripe = 'stripe', edge = 'edge', bolts = edge, labels = LABELS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['pad', receiver, buildPad(), 0.25],
    ['stock', stock, buildStock(), 0.5],
    ['stock-roof', ridge, buildStockRoof(), 0.5],
    ['stock-line', line, buildStockLine(), 0.4],
    ['stock-trim', stock, buildStockTrim(), 0.3],
    ['frame', frame, buildFrame(), 0.3],
    ['frame-panels', frame, buildFramePanels(), 0.3],
    ['grip', grip, buildGrip(), 0.35],
    ['housing', receiver, buildHousing(), 0.3],
    ['trigger', edge, buildTrigger(), 0.2],
    ['receiver', receiver, buildReceiver(), 0.25],
    ['receiver-edge', 'steel', buildReceiverEdge(), 0.3],
    ['breech', breech, buildBreech(), 0.25],
    ['breech-edge', breechEdge, buildBreechEdge(), 0.3],
    ['cover', cover, buildCover(), 0.5],
    ...(band ? [['cover-band', band, buildCoverBand(), 0.4]] : []),
    ['shroud', shroud, buildShroud(), 0.5],
    ['shroud-roof', top, buildSilver(), 0.5],
    ['shroud-trim', edge, buildShroudTrim(), 0.3],
    ['front-roof', frontTop, buildFrontRoof(), 0.5],
    ['front-band', frontBand, buildFrontBand(), 0.4],
    ['name-plate', namePlate, buildNamePlate(), 0.25],
    ['muzzle', shroud, buildMuzzle(), 0.3],
    ['muzzle-rim', 'steel', buildMuzzleRim(), 0.3],
    ['top', receiver, buildTop(), 0.25],
    ['top-groove', edge, buildTopGroove(), 0.3],
    ['tube', 'steel', buildTube(), 0.4],
    ['tube-cap', shroud, buildTubeCap(), 0.3],
    ['rack', rack, buildRack(), 0.4],
    ['rack-mount', receiver, buildRackMount(), 0.3],
    ['rack-edge', edge, buildRackEdge(), 0.3],
    ['handguard', guard, buildHandguard(), 0.3],
    ['guard-dark', 'dark', buildGuardDark(), 0.3],
    ['guard-edge', edge, buildGuardEdge(), 0.3],
    ['foregrip', foregrip, buildForegrip(), 0.3],
    ['edge', edge, buildEdge(), 0.3],
    ['bolts', bolts, buildBolts(), 0.3],
    ['stripe', stripe, buildStripe(), 0.3],
    ['dark', 'dark', buildDark(), 0.3],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({ name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.18, strength: 1.6 });

  const holes = [plug(342.4, BORE + 0.007, BARREL_Y), plug(344.4, 0.019, Y(TUBE_PX))];
  parts.push({ name: 'void', geometry: mergeGeometries(holes.map((g) => finish(g, 1))), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(labels.flatMap((item) => place(sheet, ...item))).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeAchilles(outputPath) {
  const { decal, ...surfaces } = await buildAchillesTextures();
  await writeModel(outputPath, 'achilles', buildAchillesParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/achilles.glb');
  await writeAchilles(output);
  const { size } = await stat(output);
  console.log(`models/achilles.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
