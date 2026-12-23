// 노코타 D5 코퍼헤드 모델 만들기: 도형을 조립해 models/copperhead.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:copperhead 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildCopperheadTextures, DECALS } from './copperhead-textures.mjs';
import { rect } from './make-senko.mjs';
import { loft, stroke, X, Y } from './make-shigure.mjs';
import { both, createShapes, decalPlane, finish, onSides, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓴다. 축척은 시구레와 같아 100화소가 길이 1 이다. 총구가 +X, 위가 +Y
export { X, Y };
const BORE = 72; // 총열 중심의 높이(화소)
export const BARREL_Y = Y(BORE);
const BORE_RADIUS = 0.017;
const STOCK_HALF = 0.05; // 두꺼우면 비스듬히 볼 때 둥근 구멍이 막혀 보인다
export const BODY_HALF = 0.1;
const LOWER_HALF = 0.092;
export const FORE_HALF = 0.09; // 덮개 위의 앞몸통
export const GUARD_HALF = 0.122; // 총열을 감싼 골 진 덮개
export const GRIP_HALF = 0.082;
export const MAGAZINE_HALF = 0.068;

export const shapes = createShapes(X, Y);
const { slab, screw, box, rail, ring, tube, pipe, plug, trigger } = shapes;
export const sides = (make) => both((side) => make(side)).flat();
/** 옆면에 얇게 덧댄 판. rise 는 면에서 튀어나온 높이 */
export const plate = (outline, face, rise = 0.006, bevel = 0.003) => onSides((half) => slab(outline, half, bevel), face + rise);
/** 오른쪽 절반의 단면 [z, 화소 y] 을 좌우로 펼친다 */
export const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
const circle = (px, py, radius, count = 28) =>
  Array.from({ length: count }, (_, i) => [px + radius * Math.cos((i / count) * 2 * Math.PI), py + radius * Math.sin((i / count) * 2 * Math.PI)]);

/** 개머리판: 둥근 구멍 세 개가 난 판과 뒤로 처진 다리 */
const buildStock = () => [
  slab([
    [38, 64], [84, 64], [85.4, 62.9], [104.6, 62.9], [106, 64.6], [106, 78.6], [71.6, 78.6], [67.4, 80.6], [61, 81.2], [50.6, 86.6], [48.4, 85.4], [49, 82],
    [47.4, 81.4], [46.2, 87.6], [43.6, 98.2], [40, 100], [39, 104.2], [36, 103.6], [38, 80],
  ], STOCK_HALF, 0.012, [circle(55, 71.2, 3), circle(65.2, 71.2, 3.2), circle(75.5, 71.2, 3.2), [[42.6, 89.4], [44, 89.4], [42.4, 97.2], [40.9, 97.8]]]),
  // 앞쪽에 도드라진 옆판
  ...plate([[86.6, 65.4], [104.4, 65.4], [104.4, 77], [92, 77], [88.4, 69.6]], STOCK_HALF, 0.008),
];

/** 개머리판 뒤쪽 구멍을 가로지르는 막대 */
const buildBar = () => [
  box(46, 70.6, 59, 71.8, 0.02, 0.004),
  ...plate(stroke([[46, 71.2], [51, 71.2]], 1), STOCK_HALF, 0.003, 0.001),
];

/** 어깨에 닿는 판 */
const buildButt = () => [
  slab([[37.4, 65.2], [38.6, 63.7], [41.6, 63.7], [41.8, 78], [39.6, 88], [38.6, 104.6], [31.8, 102.4], [36.4, 82], [37.4, 73]], 0.09, 0.022),
  // 뒷면의 가로 골
  ...Array.from({ length: 12 }, (_, i) => 67 + i * 2.8).map((py) => {
    const back = py < 73 ? 37.4 : 37.4 - (py - 73) * 0.185;
    return box(back - 0.5, py, back + 1.6, py + 1.4, 0.06, 0.003);
  }),
];

/** 개머리판을 접는 경첩: 두 가닥 다리와 둥근 축 */
const buildHinge = () => [
  slab([[104.8, 65.6], [111, 64.7], [115, 65.6], [118.4, 67.5], [142, 67.5], [142, 77], [126, 77], [123, 76.2], [117.6, 76.6], [111, 78.6], [104.8, 78.2]], 0.038, 0.01,
    [[[111.8, 68.4], [115, 68.4], [117.2, 70.4], [117.2, 74.8], [113.4, 76], [111.8, 75.8]], rect(122, 69.6, 125, 75.2)]),
  ...plate([[118, 67.8], [122, 67.8], [122, 71], [118, 71]], 0.038, 0.008),
  ...sides((side) => [screw(132.4, 71.6, side * 0.05, 0.03), screw(109, 71.6, side * 0.034, 0.018)]),
];

/** 몸통. 윗모서리를 깎아 천장 빛이 비스듬한 면을 타고 흐른다 */
const buildBody = () => [
  rail(mirrored([[0.05, 57.4], [0.064, 57.8], [BODY_HALF, 62.6], [BODY_HALF, 77]]), 156, 214, 0.008),
  slab([[139.4, 68], [141.2, 66.4], [145.4, 61], [150, 59.4], [157, 58], [160, 58], [160, 77.4], [139.4, 77.4]], BODY_HALF - 0.006, 0.02),
];
/** 덮개 위로 총구까지 이어지는 앞몸통 */
const buildFrontBody = () => [
  rail(mirrored([[0.045, 60], [0.058, 60.3], [FORE_HALF, 63.4], [FORE_HALF, 71]]), 212, 274, 0.006),
  slab([[270, 61], [274.6, 60], [284, 60], [290, 62.4], [296.6, 65.6], [298.6, 67.4], [298.6, 76.4], [290, 76.4], [282, 72], [270, 71]], FORE_HALF - 0.002, 0.02),
  tube([[290, 0], [290, 0.052], [299, 0.052], [299.6, 0.046], [300.4, 0.046], [301, 0.058], [303, 0.058], [303.6, 0.05], [303.6, 0]], BARREL_Y),
];

/** 방아쇠울 안쪽 */
const GUARD = smoothOutline([[153.2, 83], [156.4, 80.2], [160.2, 80.6], [165, 82.4], [169.8, 84.8], [171, 88], [168.6, 91.2], [168, 94.8], [161.6, 92], [156.4, 90.6], [153.6, 88.6]], 90);

/** 아래몸통과 탄창 자리. 방아쇠울은 얇게 따로 만들어 비스듬히 봐도 방아쇠가 보인다 */
const buildLower = () => [
  slab([[142, 74], [207, 74], [207, 80.6], [211, 81.2], [211, 84], [209, 88.6], [190, 89.4], [185, 97], [184, 99.6], [176.6, 99.6], [171.4, 98], [170, 94.4], [172, 88],
    [170.6, 84.6], [160.4, 80], [156, 79.4], [152, 81.4], [146, 82]], LOWER_HALF, 0.014),
  slab([[147, 78], [174, 79], [177, 97.6], [170, 97.4], [161, 94.4], [157, 93.6], [152, 91.6], [147, 88]], 0.05, 0.01, [GUARD]),
  // 탄창 자리 앞의 두꺼운 턱
  slab([[190.6, 77.4], [208.6, 77.4], [208.6, 81.4], [210.6, 82], [208.4, 88.4], [190.6, 88.6]], BODY_HALF, 0.012),
  ...plate([[158, 77], [186, 77], [186, 80], [184.8, 91], [181, 96.4], [172, 96], [170.8, 93.4], [180, 90.6], [183, 84.6], [178.4, 78.8], [166, 80.6]], LOWER_HALF, 0.006),
];

/** 손잡이 밑동과 손잡이 */
const buildTang = () => [
  slab([[125.8, 76.6], [150, 76.6], [153.4, 80], [153, 91], [150, 91.6], [147, 96], [134, 96], [136.6, 88], [136, 84.4], [133.6, 81.8], [128, 81.4], [125.8, 79.4]], 0.076, 0.016),
];
export const GRIP = [[137, 85], [151, 87], [150.6, 91], [146, 97.6], [140.2, 107], [138.6, 110], [138.8, 113], [137.2, 115], [123, 115], [121.2, 113], [121.2, 100.2], [124.6, 97.6], [130.6, 95.8], [134.6, 92.4], [136.6, 88.4]];
const buildGrip = () => [slab(GRIP, GRIP_HALF, 0.026)];

/** 옆면을 가로지르는 어두운 홈과 틈 */
const buildDark = () => [
  // 노리쇠가 지나는 길
  ...plate([[158, 69.8], [213.4, 69.8], [213.4, 76], [158, 76]], BODY_HALF, 0.0015, 0.0005),
  ...plate(rect(209.4, 64.2, 214, 65), BODY_HALF, 0.0015, 0.0005),
  ...plate(rect(191, 80.6, 200, 81.6), BODY_HALF, 0.0015, 0.0005),
  // 탄창 자리 뒤의 큰 멈치
  ...plate(smoothOutline([[172.4, 80.8], [176.6, 79], [180.6, 81], [183, 84.8], [181.6, 89.4], [177.4, 91.4], [172.6, 91.6], [171.8, 88], [174.6, 84]], 50), LOWER_HALF, 0.014, 0.006),
  // 윗덮개 아래로 반쯤 가린 둥근 자리
  ...sides((side) => [188.4, 196].map((px, i) => screw(px, 61.4, side * (BODY_HALF - 0.012), i ? 0.02 : 0.012))),
  // 방아쇠가 드나드는 자리
  slab([[149.4, 79], [158, 79], [157, 81.6], [152.6, 82.6]], 0.046, 0.003),
];
/** 위에 얹힌 막대와 앞쪽의 어두운 틈 */
const buildFrontDark = () => [
  ...plate(rect(222, 64.2, 272, 65), FORE_HALF, 0.0015, 0.0005),
  box(157, 54.4, 184.8, 58.4, 0.036, 0.008),
  box(184, 55.2, 204.4, 58, 0.03, 0.006),
  box(222, 56.8, 291, 61, 0.044, 0.008),
  tube([[336.4, 0.0302], [336.4, 0.0312], [338.4, 0.0312], [338.4, 0.0302]], BARREL_Y),
];

/** 비스듬한 윗모서리에 덧댄 강철 덮개. 앞쪽이 한 단 높다 */
const buildCover = () => [
  rail(mirrored([[0.054, 56.9], [0.068, 57.3], [0.104, 61.6], [0.096, 61.8]]), 164, 187, 0.003),
  rail(mirrored([[0.05, 56], [0.066, 56.3], [0.108, 61.2], [0.098, 61.6]]), 186, 214, 0.003),
];
const buildCoverTip = () => [rail(mirrored([[0.05, 57.6], [0.06, 57.9], [0.094, 61.4], [0.086, 61.6]]), 213, 223, 0.003)];

/** 밝은 강철: 노리쇠 줄, 받침쇠, 나사 */
const buildSteel = () => [
  ...sides((side) => [
    tube([[181, 0], [181.4, 0.012], [206.4, 0.012], [206.8, 0]], Y(70.6), side * (BODY_HALF - 0.004)),
    ...[72.8, 74.6].map((py) => tube([[181, 0], [181, 0.007], [206, 0.007], [206, 0]], Y(py), side * (BODY_HALF - 0.002))),
    screw(212, 79.8, side * 0.086, 0.017),
    screw(143.6, 85, side * 0.076, 0.012),
  ]),
  ...plate(rect(159, 72.8, 179, 74.4), BODY_HALF, 0.008),
  ...plate(rect(152.4, 68.6, 213, 69.5), BODY_HALF, 0.008),
  ...plate(rect(156.6, 64.2, 162.4, 65.8), BODY_HALF, 0.004),
  ...plate(rect(201.8, 75.8, 206, 76.8), BODY_HALF, 0.004),
  ...plate(rect(190.8, 86.9, 206, 88.2), BODY_HALF, 0.005),
];
const buildFrontSteel = () => [
  ...sides((side) => [
    screw(251.6, 66.6, side * (FORE_HALF - 0.004), 0.012),
    // 윗막대를 문 받침쇠
    ...[231.6, 271.6].map((px) => slab([[px - 1.8, 61], [px - 1.2, 57.4], [px + 1.2, 57.4], [px + 1.8, 61]], 0.008, 0.003, [circle(px, 58.6, 0.55, 12)]).translate(0, 0, side * 0.052)),
  ]),
  ...plate(rect(290.6, 66.2, 296.6, 67.8), FORE_HALF - 0.004, 0.006),
];

/** 닳아서 밝아진 모서리 */
const buildWorn = () => [
  ...plate(stroke([[88.6, 69.4], [92.2, 76.6], [103.4, 76.6]], 0.7), STOCK_HALF + 0.008, 0.002, 0.001),
  ...plate(rect(176.4, 98.2, 184, 99.4), LOWER_HALF, 0.005, 0.002),
  ...plate(stroke([[170.4, 94], [174, 92.8], [179, 91.8]], 0.8), LOWER_HALF, 0.008, 0.002),
];
const buildBarrel = () => [tube([[300, 0], [300, 0.028], [331, 0.028], [331, 0]], BARREL_Y)];

/** 소염기: 고리 두 줄과 앞으로 갈수록 가늘어지는 통 */
const buildMuzzle = () => [
  tube([[329.6, 0.02], [330, 0.032], [333.6, 0.034], [334, 0.027], [335, 0.027], [335.3, 0.034], [336.6, 0.034], [336.9, 0.028], [338, 0.028], [338.4, 0.034], [343, 0.034], [345, 0.031], [345, 0.02]], BARREL_Y),
  pipe(343, 352, 0.031, BORE_RADIUS, BARREL_Y),
];

/** 앞쪽 둥근 축. 몸통 위로 반쯤 솟아 있다 */
export const buildPivot = (px, py) => sides((side) => [screw(px, py, side * (FORE_HALF + 0.002), 0.03)]);
export const buildPivotRing = (px, py) => sides((side) => [ring(px, py, side * (FORE_HALF + 0.006), 0.036, 0.006)])
  .concat([new THREE.CylinderGeometry(0.036, 0.036, 2 * FORE_HALF, 32).rotateX(Math.PI / 2).translate(X(px), Y(py), 0)]);

/** 덮개의 윗선과 아랫선. 앞은 비스듬히 깎여 있다 */
const guardTop = (px) => (px < 275 ? 68.8 : 68.8 + (px - 275) * 0.42);
const guardBottom = (px) => {
  if (px > 286) return 83.4 - (px - 286) * 0.3;
  if (px < 217) return 88;
  if (px < 238) return 87.4 - 4 * Math.sin(((px - 217) / 21) * (Math.PI / 2));
  return 83.4;
};
/** 세로로 골이 진 덮개와 뒤쪽 턱 */
function buildHandguard() {
  const station = (px, inset) => {
    const [top, bottom] = [guardTop(px) + inset * 100, guardBottom(px) - inset * 100];
    const round = Math.min(0.062, (bottom - top) / 230);
    return [px, GUARD_HALF - inset, top, bottom, round, round * 0.9];
  };
  const ribs = Array.from({ length: 17 }, (_, i) => 218.6 + i * 3.5)
    .flatMap((px) => [station(px, 0.009), station(px + 0.5, 0), station(px + 2.4, 0), station(px + 2.9, 0.009)]);
  return [
    loft([station(216, 0.009), ...ribs, station(280, 0.005), station(286, 0.008), station(291, 0.018), station(295.6, 0.022)]),
    slab([[213.2, 69], [217.6, 69], [217.8, 87], [216.8, 91.4], [214.4, 92], [213.4, 90]], GUARD_HALF + 0.008, 0.016),
    // 멜빵을 거는 고리
    slab([[281, 80], [296, 77.6], [297.4, 78.4], [297.2, 80.4], [290.4, 87.8], [286.4, 88.6], [283, 84.6]], 0.02, 0.004, [[[287.4, 86.8], [293.2, 80.8], [295.4, 80], [289.4, 86.8]]]),
  ];
}
const buildGuardScrews = () => sides((side) => [228.2, 277.6].map((px) => screw(px, 77.4, side * (GUARD_HALF - 0.004), 0.013)));

/** 덮개 옆면이 이 높이에서 튀어나온 정도 */
const guardSide = (_px, py) => {
  const [top, bottom, round] = [Y(68.8), Y(83.4), 0.062];
  const y = Y(py);
  const over = Math.max(0, y - (top - round), bottom + round - y);
  return GUARD_HALF - round + Math.sqrt(Math.max(0, round ** 2 - over ** 2)) + 0.003;
};
/** 윗덮개의 비스듬한 면이 이 높이에서 튀어나온 정도 */
const coverSide = (_px, py) => 0.066 + ((py - 56.3) / 4.9) * 0.042 + 0.004;

/** 굽은 면을 따라 붙는 그림. depth 는 화소 위치에서 옆면이 튀어나온 정도를 돌려준다 */
function drape(sheet, name, [left, top, right, bottom], depth) {
  return both((side) => {
    const g = decalPlane(sheet, name, X(right) - X(left), Y(top) - Y(bottom), 24);
    if (side < 0) g.rotateY(Math.PI);
    g.translate((X(left) + X(right)) / 2, (Y(top) + Y(bottom)) / 2, 0);
    const p = g.getAttribute('position');
    const [x0, y0] = [X(0), Y(0)];
    for (let i = 0; i < p.count; i += 1) p.setZ(i, side * depth((p.getX(i) - x0) * 100, (y0 - p.getY(i)) * 100));
    g.computeVertexNormals();
    return g;
  });
}

/** 앞뒤로 마주 선 고리 모양 가늠자 */
const buildRearSight = () => [
  slab([[140, 51.4], [141, 50.6], [145, 50.8], [150.4, 52.2], [154, 54.4], [156.6, 57.6], [155, 59.6], [146, 59.4], [142.4, 58.6], [140.4, 56.6]], 0.026, 0.006,
    [[[142.2, 52.8], [148.4, 53.6], [149.4, 54.6], [149, 57.2], [144, 57.2], [142.4, 55.6]]]),
  slab([[143.4, 63.6], [145.6, 58.6], [156, 57], [157, 60], [152, 62.6]], 0.056, 0.01),
];
const buildFrontSight = () => [
  slab([[299, 51.2], [298.2, 50.6], [295, 50.8], [288.6, 53], [282.4, 55.6], [282, 60.6], [286.6, 61.4], [289, 58.9], [295.4, 58.6], [298.4, 56.4]], 0.026, 0.006,
    [[[290.4, 53.8], [293, 53.4], [294.4, 56], [293.8, 57.2], [290.4, 57.2]]]),
];

/** 뒤로 비스듬히 꽂힌 탄창 */
const buildMagazine = () => [
  slab([[171, 96], [186, 96], [190, 87], [200, 87], [200.8, 92.6], [197.4, 94.2], [195.6, 96], [189.2, 108.6], [189, 113.4], [185.6, 114.6], [176.8, 129.6], [176.8, 134.4], [173.4, 136.4], [152, 136.4], [150.6, 131.4]],
    MAGAZINE_HALF, 0.014),
  // 앞쪽의 도드라진 판
  ...plate([[177.6, 100.4], [186, 100.4], [191, 91.6], [194, 91.6], [188, 107], [186, 112.6], [174, 131], [164, 131], [161.6, 129.4]], MAGAZINE_HALF, 0.008),
  // 뒤쪽의 두 줄 기둥
  ...plate(stroke([[171.6, 97.4], [152.6, 130.4]], 1.7), MAGAZINE_HALF, 0.009),
  ...plate(stroke([[175.6, 98.8], [159.4, 128]], 1.2), MAGAZINE_HALF, 0.009),
];
export const buildMagazineBase = () => [
  slab([[150.4, 131.6], [152.6, 131], [170, 135.4], [168, 137.4], [165, 140.6], [163.6, 141.2], [150.4, 141.2], [149.2, 139.4], [149, 137.6], [148, 136.4], [148.2, 135]], MAGAZINE_HALF + 0.012, 0.005,
    [[[151.2, 137.4], [163.6, 137.4], [161.6, 139.9], [151.4, 139.9]]]),
];
/** 탄창의 가로 살과 밝은 틈 */
const buildMagazineWorn = () => [
  ...sides((side) => [screw(172, 131.8, side * MAGAZINE_HALF, 0.012)]),
  ...[[[168.8, 105.4], [172.2, 106.8]], [[174, 107.2], [180.2, 110.8]], [[162.8, 116], [167, 117.8]], [[168, 118.4], [174.2, 122]], [[156.6, 127], [163.4, 130.4]]]
    .flatMap((line) => plate(stroke(line, 0.9), MAGAZINE_HALF, 0.013)),
  ...plate(stroke([[193, 95.4], [188.6, 104]], 1.1), MAGAZINE_HALF, 0.004, 0.002),
];

const buildTrigger = () => [trigger([[154.8, 79.6, 4.2], [154.4, 83, 3.8], [155, 86.4, 3], [156.2, 89.4, 1.8]], 0.034, [30, 20])];

/** 앞부분: 골 진 덮개, 긴 총열, 세운 가늠자. 다른 앞부분을 다는 변형은 같은 모양의 묶음을 넘긴다 */
const buildFront = ({ body, handguard, sights, steel, worn, dark }) => ({
  bore: { px: 343.2, radius: BORE_RADIUS },
  parts: [
    ['front-body', body, buildFrontBody(), 0.7],
    ['front-dark', dark, buildFrontDark(), 0.6],
    ['front-steel', steel, buildFrontSteel(), 0.5],
    ['barrel', worn, buildBarrel(), 0.5],
    ['muzzle', dark, buildMuzzle(), 0.4],
    ['pivot', dark, buildPivot(279.4, 61.6), 0.4],
    ['pivot-ring', steel, buildPivotRing(279.4, 61.6), 0.4],
    ['handguard', handguard, buildHandguard(), 0.25],
    ['guard-screws', worn, buildGuardScrews(), 0.3],
    ['sights', sights, [...buildRearSight(), ...buildFrontSight()], 0.5],
  ],
});
/** 탄창 묶음 */
const buildMagazineParts = ({ magazine, base, worn }) => [
  ['magazine', magazine, buildMagazine(), 0.7],
  ['magazine-base', base, buildMagazineBase(), 0.7],
  ['magazine-worn', worn, buildMagazineWorn(), 0.4],
];

const DEFAULT_DECALS = [
  ['label', [168.4, 63.7, 188, 67.3], () => BODY_HALF + 0.003],
  ['marks', [177.6, 57.8, 184.4, 60.4], coverSide],
  ['sign', [244, 64.9, 250.6, 68.3], () => FORE_HALF + 0.003],
  ['grip', [127.6, 103, 135.6, 107.4], () => GRIP_HALF + 0.002],
];
/** 덮개 옆면을 길게 덮는 그림의 자리 */
export const GUARD_ART = [[219, 69.3, 278, 83], guardSide];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.body] 몸통과 앞몸통
 * @param {string} [options.lower] 방아쇠울과 탄창 자리
 * @param {string} [options.stock] 개머리판
 * @param {string} [options.butt] 어깨에 닿는 판
 * @param {string} [options.hinge] 개머리판 경첩
 * @param {string} [options.tang] 손잡이 밑동
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.handguard] 골 진 덮개
 * @param {string} [options.sights] 가늠자
 * @param {string} [options.magazine] 탄창
 * @param {string} [options.base] 탄창 밑판
 * @param {string} [options.steel] 밝은 강철
 * @param {string} [options.worn] 닳은 모서리와 총열
 * @param {string} [options.cover] 윗모서리의 강철 덮개
 * @param {string} [options.coverTip] 그 덮개의 앞 끝
 * @param {string} [options.bar] 개머리판 구멍을 가로지르는 막대
 * @param {string} [options.dark] 홈과 소염기
 * @param {[string, number[], (px: number, py: number) => number][]} [options.decals] 옆면 그림 [이름, 화소 범위, 튀어나온 정도]
 * @param {Record<string, number[]>} [options.sheet] 그림 모음의 자리표
 * @param {(surfaces: object) => { bore: { px: number, radius: number }, parts: [string, string, THREE.BufferGeometry[], number][] }} [options.front] 앞부분과 가늠자. bore 는 총구 속을 막는 자리
 * @param {(surfaces: object) => [string, string, THREE.BufferGeometry[], number][]} [options.magazineParts] 탄창
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildCopperheadParts({
  body = 'body', lower = body, stock = 'stock', butt = 'rubber', hinge = 'stock', tang = 'polymer', grip = 'polymer', handguard = 'rubber', sights = 'polymer',
  magazine = 'magazine', base = magazine, steel = 'steel', worn = 'worn', cover = worn, coverTip = cover, bar = stock, dark = 'dark', decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
  front: makeFront = buildFront, magazineParts = buildMagazineParts,
} = {}) {
  const surfaces = { body, handguard, sights, magazine, base, steel, worn, dark };
  const front = makeFront(surfaces);
  const parts = [
    ['stock', stock, buildStock(), 0.7],
    ['stock-bar', bar, buildBar(), 0.5],
    ['butt', butt, buildButt(), 0.25],
    ['hinge', hinge, buildHinge(), 0.7],
    ['body', body, buildBody(), 0.7],
    ['lower', lower, buildLower(), 0.7],
    ['tang', tang, buildTang(), 0.5],
    ['grip', grip, buildGrip(), 0.5],
    ['dark', dark, buildDark(), 0.6],
    ['cover', cover, buildCover(), 0.7],
    ['cover-tip', coverTip, buildCoverTip(), 0.7],
    ['steel', steel, buildSteel(), 0.5],
    ['worn', worn, buildWorn(), 0.5],
    ...front.parts,
    ...magazineParts(surfaces),
    ['trigger', worn, buildTrigger(), 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.18, strength: 1.7 });

  parts.push({ name: 'void', geometry: finish(plug(front.bore.px, front.bore.radius + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({
    name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => drape(sheet, ...item))).toNonIndexed(), material: { surface: 'decal' },
  });
  return parts;
}

export async function writeCopperhead(outputPath) {
  const { decal, ...surfaces } = await buildCopperheadTextures();
  await writeModel(outputPath, 'copperhead', buildCopperheadParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/copperhead.glb');
  await writeCopperhead(output);
  const { size } = await stat(output);
  console.log(`models/copperhead.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
