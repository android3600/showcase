// 테크트로니카 SPT32 그라드 모델 만들기: 도형을 조립해 models/grad.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:grad 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildGradTextures, DECALS } from './grad-textures.mjs';
import { both, createShapes, decalPlane, finish, shade, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const AXIS = 90.2; // 몸통과 총열이 함께 쓰는 축의 화소 y
export const BARREL_Y = Y(AXIS);
const STOCK = 0.079; // 뒤쪽 틀 두께의 절반
const FRAME = 0.064; // 방아쇠 쪽 틀
const TUBE = 0.071; // 둥근 몸통의 반지름
const FRONT = 0.068; // 앞쪽 통
const BARREL = 0.0385;

const { slab, screw, box, ring, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.014, bevel = 0.002) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);
/** 축을 두르는 고리. 양 끝 모서리를 깎는다 */
const band = (left, right, radius, y = BARREL_Y, cut = 0.6) =>
  tube([[left, 0], [left, radius - 0.006], [left + cut, radius], [right - cut, radius], [right, radius - 0.006], [right, 0]], y);
/** 위아래로 선 둥근 기둥 */
const post = (px, top, bottom, radius, z = 0) =>
  new THREE.CylinderGeometry(radius, radius, Y(top) - Y(bottom), 28).translate(X(px), (Y(top) + Y(bottom)) / 2, z);

/** 둥근 통에 질감을 돌려 감는다. 옆에서 펴 바르면 위아래 끝에서 무늬가 길게 늘어진다 */
function roll(g, tile) {
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  const angle = (i) => Math.atan2(p.getY(i) - BARREL_Y, p.getZ(i));
  for (let i = 0; i < p.count; i += 1) {
    const radius = Math.hypot(p.getY(i) - BARREL_Y, p.getZ(i));
    if (Math.abs(g.getAttribute('normal').getX(i)) > 0.7 || radius < 0.01) continue; // 앞뒤를 막은 면은 그대로 둔다
    const first = angle(i - (i % 3));
    // 한 바퀴를 넘는 자리에서 무늬가 뒤집히지 않게 세모의 첫 점에 맞춘다
    const turn = angle(i) - 2 * Math.PI * Math.round((angle(i) - first) / (2 * Math.PI));
    uv.setXY(i, p.getX(i) / tile, (-turn * radius) / tile);
  }
  return g;
}
/** 질감을 돌려 감을 부품 */
const ROUND = ['tube', 'neck', 'front-tube', 'barrel', 'muzzle', 'collars'];

/** 어깨받이: 옆에서 보면 뒤가 곧고, 앞 아래가 비스듬히 틀로 이어진다 */
const buildButt = () => [
  slab([[34, 84.4], [35.4, 82.4], [41.2, 82.4], [41.2, 91.4], [50, 91.4], [50, 96.6], [45.4, 103], [45.4, 110], [34, 110]], 0.084, 0.02),
];
const buildPad = () => [
  slab([[32.4, 85.6], [33.8, 83.2], [36.6, 83.2], [36.6, 113.4], [34.2, 113.4], [32.4, 111.4]], 0.088, 0.018),
  slab([[36, 107.2], [45.6, 107.2], [45.6, 112], [44, 113.6], [36, 113.6]], 0.076, 0.012),
];

/** 어깨받이 아래의 외다리 받침 */
const buildLeg = () => [post(42.6, 110, 124, 0.0235), box(40.6, 113.4, 44.6, 116.4, 0.03, 0.005)];
const buildLegFoot = () => [
  post(42.8, 122, 130.4, 0.0165),
  new THREE.CylinderGeometry(0.02, 0.031, 0.014, 28).translate(X(42.8), Y(130.4), 0),
];

/** 둥근 몸통: 뒤에서 앞으로 통이 이어지고 이음매마다 테가 있다 */
const buildTube = () => [
  tube([[40, 0], [40, 0.077], [49, 0.077], [49, 0.074], [51.2, 0.074], [51.2, 0.077], [69.6, 0.077], [69.6, 0.0735], [71.6, 0.0735], [71.6, 0]], BARREL_Y),
  tube([[71.4, 0], [71.4, TUBE], [151, TUBE], [151, 0]], BARREL_Y),
];
const buildFrontTube = () => [tube([[172, 0], [172, FRONT], [210, FRONT], [210, 0]], BARREL_Y)];

/** 몸통과 앞 통 사이의 좁은 목 */
const buildNeck = () => [band(153.4, 161, 0.0695), band(160.6, 167, 0.0675)];
/** 통을 잇는 검은 테와 마디 */
const buildCollars = () => [
  band(166.4, 173.2, 0.0785), band(209, 216.4, 0.0765),
  band(218.2, 223.8, 0.081), band(223, 227.4, 0.0725), band(226.8, 232.4, 0.081),
  tube([[232, 0], [232, 0.066], [234.6, 0.05], [235.6, 0.044], [235.6, 0]], BARREL_Y),
  // 마디 둘레의 홈을 나누는 작은 이
  ...Array.from({ length: 10 }, (_, k) => box(219.4, AXIS - 8.7, 222.6, AXIS - 7.4, 0.012, 0.003).translate(0, -BARREL_Y, 0)
    .rotateX((k / 10) * 2 * Math.PI).translate(0, BARREL_Y, 0)),
];
const buildRings = () => [band(150.8, 153.8, 0.0745), band(216, 218.6, 0.071), band(70, 71.4, 0.0745), band(172.8, 174.4, 0.07)];

/** 뒤쪽 틀. 옆에서 본 옆면에 꺾인 판 자국이 있다 */
const buildStockFrame = () => [
  slab([[41, 91.4], [71, 91.4], [71, 95], [96, 95], [100, 98], [100, 106.6], [99.8, 109], [98.8, 110], [44, 110], [44, 104]], STOCK, 0.008),
];
/** 꺾인 선 아래로 한 겹 덧댄 판 */
const buildStockPlate = () => plate(
  [[51, 105.6], [65.2, 105.6], [71.6, 100.4], [84.4, 100.4], [85.4, 102.6], [97.6, 102.6], [97.6, 107.6], [51, 107.6]], STOCK + 0.006);
/** 방아쇠 쪽 틀 */
const buildReceiver = () => [
  slab([[90, 95], [95, 95.2], [106, 98], [152, 98], [151.4, 100.8], [146, 104.4], [130.4, 105], [130.4, 106.8], [90, 106.8]], FRAME, 0.008),
];
/** 몸통 밑에 나사로 물린 꺾쇠들 */
const buildLugs = () => [
  ...[108, 119.4, 141.4, 146.4].flatMap((px) => plate(rect(px - 1.3, 95.8, px + 1.3, 99.2), FRAME + 0.004, 0.02, 0.004)),
  ...plate([[107, 101], [124, 101], [126, 103], [126, 104.8], [107, 104.8]], FRAME + 0.004, 0.014, 0.003),
  ...plate([[139.4, 102.4], [148, 102.4], [145.6, 104], [139.4, 104.2]], FRAME + 0.003, 0.012, 0.002),
];

/** 틀 옆면의 어두운 홈과 구멍 */
const buildDark = () => [
  ...plate([[53, 93.8], [67.6, 93.8], [66.6, 95.4], [54.4, 95.4]], STOCK + 0.001, 0.012, 0.001),
  ...plate([[51, 104.2], [64.4, 104.2], [70.8, 99], [84.4, 99], [84.4, 100.2], [71.4, 100.2], [65, 105.4], [51, 105.4]], STOCK + 0.001, 0.012, 0.001),
  ...plate(rect(79.6, 103.2, 84, 104.1), STOCK + 0.007, 0.012, 0.001),
  ...sides((side) => [86, 90.8].map((px) => screw(px, 106, side * (STOCK - 0.002), 0.009))),
  ...plate(rect(40, 103, 42.8, 103.8), 0.085, 0.012, 0.001),
  // 몸통과 틀이 만나는 그늘
  ...plate([[95, 95.8], [106.4, 98.2], [106.4, 99.2], [98, 98.4]], FRAME + 0.001, 0.012, 0.001),
  ...plate(rect(109, 106, 130, 106.7), FRAME + 0.001, 0.012, 0.001),
  // 탄창의 오목한 손잡이 자리
  ...plate([[54.4, 119.2], [54.4, 114], [57, 111.6], [70, 111.6], [73.2, 114.4], [73.2, 119.2]], 0.0535, 0.012, 0.001),
  slab(rect(80, 109, 99, 111), 0.06, 0.005),
];
/** 닳아서 밝아진 모서리 */
const buildEdge = () => [
  ...plate(rect(42, 92.3, 69.4, 92.9), STOCK + 0.0015, 0.012, 0.001),
  ...plate(rect(54, 95.9, 66.8, 96.5), STOCK + 0.0015, 0.012, 0.001),
  ...plate([[52, 105.8], [65.4, 105.8], [71.8, 100.6], [84, 100.6], [84, 101.2], [72.1, 101.2], [65.7, 106.4], [52, 106.4]], STOCK + 0.0075, 0.012, 0.001),
  ...plate(rect(72, 95.3, 81, 95.8), STOCK + 0.0015, 0.012, 0.001), ...plate(rect(83, 95.3, 93, 95.8), STOCK + 0.0015, 0.012, 0.001),
  ...plate(rect(45.8, 108.1, 99.4, 109), STOCK + 0.004, 0.012, 0.002),
  ...sides((side) => [[46.4, 95.4, 0.009], [45.6, 98.6, 0.006], [47.8, 105.8, 0.009], [80.4, 105.8, 0.01]].map(([px, py, r]) => screw(px, py, side * (STOCK - 0.003), r))),
  ...sides((side) => [108, 119.4, 141.4, 146.4].map((px) => screw(px, 97.4, side * (FRAME - 0.002), 0.007))),
  ...sides((side) => [screw(125, 103.6, side * (FRAME - 0.002), 0.008), screw(130.6, 100.8, side * (FRAME - 0.006), 0.008), screw(114, 100.4, side * (FRAME - 0.006), 0.006)]),
];

/** 상자 탄창과 멈치 */
const buildMagazine = () => [
  slab([[48.6, 109], [94, 109], [94, 118.6], [93, 119.6], [49.6, 119.6], [48.6, 118.6]], 0.052, 0.008),
  ...plate([[57.4, 119], [57.4, 115.6], [58.6, 114.2], [69.4, 114.2], [70.8, 115.6], [70.8, 119]], 0.0555, 0.014, 0.002),
  ...plate(rect(76, 112, 92, 112.7), 0.0535, 0.012, 0.001), ...plate(rect(76, 116.6, 92, 117.3), 0.0535, 0.012, 0.001),
];
const buildCatch = () => [slab([[94.8, 109.6], [97, 109.6], [96.8, 112], [97.4, 114.6], [96.6, 114.8], [95, 112.4]], 0.018, 0.004)];

/** 비스듬한 손잡이와 목 */
const buildGripNeck = () => [
  slab([[114.4, 106], [126, 106], [123.2, 113.2], [111.4, 112.6]], 0.056, 0.012),
  slab([[124.6, 106.4], [126.6, 107.2], [127, 111], [128.2, 113.2], [126.8, 114.2], [124.4, 113.8], [122.6, 115.2], [121.4, 114]], 0.026, 0.006),
];
const buildGripBand = () => [slab([[111.9, 111.9], [122.7, 113.2], [122.1, 114.8], [111.1, 113.5]], 0.0585, 0.005)];
const buildGrip = () => [
  slab([[111.2, 113.2], [122.4, 114.6], [120.2, 118.4], [119, 122.2], [115.8, 130.4], [114.8, 131.2], [108.4, 129.2], [106.4, 126], [106, 124.6], [107.4, 121]], 0.055, 0.016),
];
/** 방아쇠울 없이 드러난 긴 방아쇠 */
const buildTrigger = () => [trigger([[136.8, 100, 2.4], [137, 105, 2.3], [136.8, 109.4, 2.2], [135.6, 113, 2], [133.4, 115.6, 1.5]], 0.026)];

/** 앞 통 아래의 긴 손잡이 막대. 앞쪽에 가는 틈이 뚫려 있다 */
const buildHandle = () => [
  slab([[165.4, 101.4], [174, 101.4], [175, 102.4], [211, 102.4], [211, 107.8], [168, 107.8], [165.4, 105]], 0.036, 0.004, [rect(200.6, 105.4, 208.4, 106.8).reverse()]),
  slab([[167.4, 95], [172.8, 95], [171.4, 99], [171, 104], [167, 104]], 0.034, 0.008),
  slab([[210, 95], [216.2, 95], [216.2, 105.8], [215.2, 106.8], [210, 106.8]], 0.034, 0.008),
  ...plate(rect(177, 104, 197, 104.6), 0.037, 0.012, 0.001),
];
const buildHandleRod = () => [box(149, 99.6, 167, 101.6, 0.024, 0.005)];

/** 조준경을 얹는 높은 다리 */
const buildBridge = () => [
  slab([[83.4, 79.4], [85.4, 76.4], [155.6, 76.4], [157.2, 79], [160, 79.4], [160, 81.6], [158, 82.8], [158, 84.6], [138.8, 84.6], [138.8, 83.6], [142.6, 79.8], [91, 79.8], [91, 84.6], [84.6, 84.6], [84.6, 79.8]], 0.034, 0.006),
];
const buildBridgeRod = () => [
  tube([[157, 0], [157, 0.007], [184.4, 0.007], [185, 0.005], [185, 0]], Y(81)),
  box(168.4, 79.8, 171.4, 83, 0.016, 0.004),
  slab([[72, 82.6], [73.4, 81.2], [79, 82], [81, 80.6], [85.4, 80.6], [85.4, 83.8], [72, 83.8]], 0.02, 0.004),
  post(94, 82.4, 84.4, 0.013),
];

const SCOPE_Y = Y(69.8);
/** 그라드의 긴 야간 조준경 */
const buildScope = () => [
  tube([[84.8, 0.035], [84.8, 0.046], [85.6, 0.05], [102, 0.05], [103, 0.046], [103, 0]], SCOPE_Y),
  slab([[102.6, 63.6], [104, 62.7], [129.6, 62.7], [130, 63.4], [130, 74.6], [129, 75.2], [102.6, 75.2]], 0.05, 0.012),
  tube([[129, 0], [129, 0.054], [133.6, 0.054], [133.6, 0.045], [136, 0.045], [136, 0]], Y(69.2)),
  slab([[135, 64.4], [136.4, 63.6], [143.4, 63.6], [146.2, 66.4], [146.2, 73.6], [142.4, 75.2], [135, 75.2]], 0.052, 0.01),
  box(94, 74.4, 125, 77, 0.026, 0.004),
];
/** 조준경의 돌림쇠, 지붕, 어두운 이음매 */
const buildScopeDark = () => [
  box(91.4, 61.8, 101, 65.4, 0.026, 0.006), post(96.4, 60.4, 62.4, 0.017),
  ...sides((side) => [new THREE.CylinderGeometry(0.02, 0.02, 0.02, 28).rotateX(Math.PI / 2).translate(X(97), Y(69.8), side * 0.053)]),
  slab([[136, 63.8], [136.6, 61.4], [138.6, 61.6], [144, 63.6], [144.4, 65]], 0.034, 0.004),
  ...plate(rect(105, 73.2, 124, 74), 0.051, 0.012, 0.001),
  ...plate(rect(103, 64.4, 129.6, 65), 0.051, 0.012, 0.001),
  tube([[145.6, 0.04], [145.6, 0.046], [147, 0.046], [147, 0.036], [145.6, 0.036]], Y(69.8)),
];
const buildScopeTrim = () => [
  ...plate(rect(108, 66.4, 122, 71.6), 0.0525, 0.012, 0.003),
  ...sides((side) => [[105.4, 66.4], [126.6, 66.4], [126.6, 71.8]].map(([px, py]) => screw(px, py, side * 0.044, 0.007))),
  box(106, 62, 127, 63.2, 0.018, 0.003),
  ...plate(rect(137, 66, 141.6, 73), 0.0545, 0.012, 0.003),
];
const buildLenses = () => [
  tube([[146.4, 0.0365], [146.8, 0.02], [146.9, 0]], Y(69.8)),
  tube([[86.2, 0], [86.2, 0.036]], SCOPE_Y),
];

/** 오’파이브의 짧은 조준경 */
export const compactScope = () => [
  ['scope', 'scope', [
    tube([[82, 0.032], [82, 0.047], [84, 0.0475], [108.6, 0.0475], [109.6, 0.044], [109.6, 0.036], [107, 0.036]], Y(68.9)),
    slab([[80, 64.8], [80.8, 63.6], [84.4, 63.6], [84.8, 65], [84.8, 76], [82.4, 76], [80.4, 71.6]], 0.05, 0.008),
    slab([[82.4, 74], [104, 74], [104, 76.8], [84.6, 77.8], [83, 77.8]], 0.034, 0.005),
  ], 0.3],
  ['scope-dark', 'dark', [
    slab([[89.4, 75], [91.4, 72.2], [95.4, 72.2], [97.4, 75]], 0.05, 0.004),
    ...sides((side) => [new THREE.CylinderGeometry(0.013, 0.013, 0.022, 24).rotateX(Math.PI / 2).translate(X(102), Y(68), side * 0.047)]),
    post(88.4, 63.2, 65, 0.012), post(102, 63.4, 65, 0.013),
  ], 0.3],
  ['scope-trim', 'edge', [
    band(86, 87, 0.0495, Y(68.9), 0.2), band(105, 106, 0.0495, Y(68.9), 0.2), ...plate(rect(84, 74.3, 103.6, 74.8), 0.035, 0.012, 0.001),
  ], 0.3],
  ['lens', 'lens', [tube([[107.6, 0.0365], [108.2, 0.02], [108.4, 0]], Y(68.9)), tube([[81.2, 0], [81.2, 0.033]], Y(68.9))], 0.3],
];

/** 스파키의 앞이 굵은 조준경. 앞 아래로 턱이 나와 있다 */
export const flaredScope = () => {
  const y = Y(66.6);
  return [
    ['scope', 'scope', [
      tube([[81.6, 0.036], [81.6, 0.052], [82.6, 0.056], [92, 0.058], [100, 0.061], [108, 0.0655], [110.6, 0.064], [110.6, 0]], y),
      slab([[99, 71], [109, 70.4], [114.6, 71.4], [115.8, 73], [115.8, 75.4], [115, 76.2], [107.6, 76.2], [103, 73.8]], 0.034, 0.008),
    ], 0.3],
    ['scope-dark', 'dark', [
      tube([[110.4, 0], [110.4, 0.059], [113.6, 0.059], [114, 0.056], [114, 0.046], [112, 0.046]], y),
      ...sides((side) => [new THREE.CylinderGeometry(0.012, 0.012, 0.02, 24).rotateX(Math.PI / 2).rotateX(-side * 0.6)
        .translate(X(90), y + 0.057 * Math.sin(0.6), side * 0.057 * Math.cos(0.6))]),
      slab([[107.4, 61], [108.4, 58.4], [109.8, 58.6], [110.2, 61]], 0.012, 0.003),
    ], 0.3],
    ['scope-mount', 'frame', [slab([[88, 71.8], [101.6, 71.8], [101.6, 76.8], [84.6, 77.8], [86.4, 75.6], [88, 75.2]], 0.034, 0.005)], 0.3],
    ['lens', 'lens', [tube([[112.2, 0.0465], [112.8, 0.024], [112.9, 0]], y), tube([[82.6, 0], [82.6, 0.037]], y)], 0.3],
  ];
};

/** 보르자야의 접어 눕힌 가늠자 */
export const foldedSight = () => [
  ['sight', 'dark', [
    slab([[86.6, 76.8], [87.4, 74.6], [89, 73.6], [96.6, 73.6], [101, 74.8], [101, 76.8]], 0.026, 0.004),
    ...sides((side) => [slab([[87.6, 75.6], [88.4, 72.8], [90.2, 71.8], [92, 72.8], [92.6, 75.6]], 0.006, 0.002).translate(0, 0, side * 0.026)]),
    box(94.6, 72.9, 108.4, 74.3, 0.014, 0.003),
    slab([[107.4, 74.8], [107.4, 73], [109, 71.8], [110.4, 71.8], [110.4, 74.8]], 0.022, 0.004),
  ], 0.2],
  ['sight-trim', 'edge', [
    ...sides((side) => [screw(90.2, 74, side * 0.031, 0.009)]), box(97, 72.7, 106, 73, 0.004, 0.001),
  ], 0.2],
];

/** 앞 통에 비스듬히 감아 묶은 전선과 그 끝의 상자 */
export const cables = () => {
  const loop = (px, lean, radius = 0.0755) => new THREE.TorusGeometry(radius, 0.0075, 12, 64).rotateY(Math.PI / 2).rotateZ(lean).translate(X(px), BARREL_Y, 0);
  const lead = new THREE.CatmullRomCurve3([[166, 82.8, 0.016], [171, 81.4, 0.022], [178, 82, 0.012], [183.4, 82.4, 0]].map(([px, py, z]) => new THREE.Vector3(X(px), Y(py), z)));
  return [
    loop(177, -0.2), loop(178.6, -0.14), loop(184, 0.05), loop(185.6, 0.02),
    new THREE.TubeGeometry(lead, 40, 0.007, 12), box(181.6, 80.2, 185.4, 83.6, 0.02, 0.005),
    ...sides((side) => [new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[178, 96.4, 0.045], [181, 95.6, 0.054], [184.6, 96.6, 0.043]]
      .map(([px, py, z]) => new THREE.Vector3(X(px), Y(py), side * z))), 24, 0.0065, 10)]),
  ];
};

/** 접어 둔 두다리 받침 */
const buildBipodArms = () => sides((side) => [
  slab([[230.8, 90], [232.4, 88], [236, 89.6], [252, 94.6], [268, 100.8], [275.6, 104.4], [277.6, 107.2], [276, 109.2], [268, 107.9], [254, 103.8], [240, 98.4], [232.4, 95.2]], 0.013, 0.004)
    .translate(0, 0, side * 0.052),
  screw(233.4, 91.6, side * 0.066, 0.018),
]).concat([box(230.6, 89.6, 234.6, 95.4, 0.05, 0.006)]);
const HOOKS = [
  [[266.4, 94.2], [269.4, 93.2], [273, 102], [276, 109], [276.2, 115.8], [274.8, 117], [273, 115.8], [272.4, 110.4]],
  [[270.8, 92], [274.4, 90.2], [279.2, 99.6], [283.4, 108.8], [285, 113], [285, 117], [283, 118], [281.2, 117.2], [280.6, 112], [276.8, 105.8]],
];
/** 다리 끝의 휜 발 두 쌍 */
const buildBipodFeet = () => HOOKS.flatMap((outline, i) => both((side) => slab(outline, 0.011, 0.004).translate(0, 0, side * (0.052 + (i ? 0.018 : -0.018)))));
const buildBipodEdge = () => [
  ...plate([[238, 92], [252, 96.6], [267, 102.4], [267, 103], [252, 97.2], [238, 92.6]], 0.0665, 0.012, 0.001),
  ...plate([[273.4, 93], [274, 92.8], [277.4, 99.8], [276.8, 100]], 0.0825, 0.012, 0.001),
  ...sides((side) => [screw(274.6, 106, side * 0.078, 0.013), screw(233.4, 91.6, side * 0.071, 0.009), screw(253, 99.4, side * 0.058, 0.008)]),
];

/** 옆으로 창이 뚫린 통. windows 는 화소 x 의 [왼쪽, 오른쪽] */
function windowed(windows, right, outer, inner) {
  const half = 0.42; // 창 하나가 차지하는 각도의 절반
  const pieces = [];
  windows.forEach(([from, to], i) => {
    for (const middle of [Math.PI / 2, -Math.PI / 2]) {
      const [a, b] = [middle - Math.PI / 2 + half, middle + Math.PI / 2 - half];
      const shape = new THREE.Shape().absarc(0, 0, outer - 0.001, a, b, false).absarc(0, 0, inner + 0.001, b, a, true);
      pieces.push(new THREE.ExtrudeGeometry(shape, { depth: X(to) - X(from) + 0.004, bevelEnabled: false, curveSegments: 20 })
        .rotateY(Math.PI / 2).translate(X(from) - 0.002, BARREL_Y, 0));
    }
    const next = windows[i + 1]?.[0];
    if (next) pieces.push(tube([[to, inner], [to, outer], [next, outer], [next, inner], [to, inner]], BARREL_Y));
  });
  pieces.push(pipe(windows.at(-1)[1], right, outer, inner, BARREL_Y));
  return pieces;
}

const buildBarrel = () => [tube([[235, BARREL], [321.4, BARREL], [321.4, 0], [235, 0], [235, BARREL]], BARREL_Y)];
const MUZZLE = 0.049;
const INNER = 0.03;
/** 그라드의 총구 마개. 옆 창으로 건너편이 보인다 */
const buildMuzzle = () => [
  tube([[320.6, 0], [320.6, 0.043], [322.2, MUZZLE], [327.6, MUZZLE], [327.6, INNER], [326, INNER], [326, 0]], BARREL_Y),
  ...windowed([[327.6, 331.2], [334.4, 338], [341.2, 344.8]], 352, MUZZLE, INNER),
];

const CAN = 0.086;
/** 오버워치의 굵은 소음기 */
export const silencer = () => ({
  muzzle: [
    tube([[296, 0], [296, 0.078], [297, CAN], [308, CAN], [308, CAN - 0.004], [308.8, CAN - 0.004], [308.8, CAN], [322.8, CAN], [322.8, CAN - 0.004], [323.4, CAN - 0.004], [323.4, CAN],
      [346, CAN], [348.8, 0.081], [350.8, 0.071], [351.6, 0.058], [351.6, 0.036], [350.8, 0.03], [336, 0.03]], BARREL_Y),
  ],
  hole: [336.4, 0.031],
  extra: [
    ['sleeve', 'dark', [
      tube([[259.6, 0], [259.6, 0.046], [260.6, 0.05], [291, 0.05], [291, 0]], BARREL_Y),
      // 소음기 아래에 걸린 끈쇠
      slab([[295.6, 101.6], [299, 99.4], [342, 98.4], [342, 100.8], [336.4, 101.4], [335, 102.2], [331, 102], [330, 101], [321, 101.6], [309, 101.6], [307.6, 100.4], [299.4, 100.8], [296.8, 102.4]], 0.02, 0.004),
      ring(338.6, 100.6, 0, 0.013, 0.005),
      ...sides((side) => [box(336, 90, 340, 90.7, 0.004, 0.001).translate(0, 0, side * (CAN - 0.001))]),
    ], 0.3],
    ['sleeve-ring', 'body', [tube([[290, 0], [290, 0.056], [293.4, 0.079], [295.6, 0.084], [296.6, 0.08], [296.6, 0]], BARREL_Y)], 0.3],
    ['clip', 'edge', sides((side) => [new THREE.CylinderGeometry(0.02, 0.022, 0.008, 28).rotateX(Math.PI / 2).rotateX(-side * 0.45)
      .translate(X(325), BARREL_Y + (CAN + 0.001) * Math.sin(0.45), side * (CAN + 0.001) * Math.cos(0.45))]), 0.3],
  ],
});

/**
 * 둥근 통을 따라 휘어 붙는 그림. 반대쪽도 글자가 뒤집히지 않는다
 * @param {Record<string, number[]>} sheet 각인 모음의 자리표
 * @param {number} length 앞뒤 길이
 * @param {number} arc 통을 두르는 길이
 * @param {number} px 가운데의 화소 x
 * @param {number} tilt 가운데가 옆에서 위로 올라간 각도(라디안)
 * @param {number} radius 통의 반지름
 */
export function wrapTube(sheet, name, length, arc, px, tilt, radius) {
  return both((side) => {
    const g = decalPlane(sheet, name, length, arc, 16);
    const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
    for (let i = 0; i < p.count; i += 1) {
      const angle = tilt + p.getY(i) / radius;
      const [up, out] = [Math.sin(angle), side * Math.cos(angle)];
      p.setXYZ(i, X(px) + side * p.getX(i), BARREL_Y + up * (radius + 0.0012), out * (radius + 0.0012));
      n.setXYZ(i, 0, up, out);
    }
    return g;
  });
}

const DEFAULT_WRAPS = [
  ['maker', 0.27, 0.05, 112, 0.62, TUBE],
  ['emblem', 0.075, 0.075, 132.4, 0.5, TUBE],
  ['model', 0.12, 0.024, 111, -0.12, TUBE],
  ['caliber', 0.14, 0.018, 296, 0.1, BARREL],
];

/**
 * 변형 모델은 바꿀 표면 이름과 그림만 넘긴다
 * @param {object} [options]
 * @param {string} [options.body] 둥근 몸통과 앞 통, 어깨받이
 * @param {string} [options.frame] 뒤쪽 틀
 * @param {string} [options.receiver] 방아쇠 쪽 틀
 * @param {string} [options.barrel] 총열
 * @param {string} [options.bipod] 두다리 받침
 * @param {string} [options.scope] 조준경
 * @param {string} [options.muzzle] 총구 마개
 * @param {string} [options.fittings] 앞 손잡이 막대와 조준경 다리
 * @param {string} [options.collar] 통을 잇는 테와 방아쇠
 * @param {string} [options.neck] 몸통과 앞 통 사이의 목
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.sight] 조준경을 통째로 바꿀 때의 부품들
 * @param {{ muzzle: THREE.BufferGeometry[], hole: [number, number], extra: [string, string, THREE.BufferGeometry[], number][] }} [options.tip] 총구 마개를 바꿀 때의 도형, 구멍 속을 막는 자리 [화소 x, 반지름], 딸린 부품
 * @param {[string, ...number[]][]} [options.decals] 평평한 옆면의 그림 [이름, 폭, 높이, 화소 x, 화소 y, z]
 * @param {[string, ...number[]][]} [options.wraps] 통을 두르는 그림. `wrapTube` 의 값들
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildGradParts({
  body = 'body', frame = body, receiver = body, barrel = body, bipod = body, scope = 'scope', muzzle = 'dark', fittings = 'polymer', collar = 'steel', neck = collar, sight,
  tip = { muzzle: buildMuzzle(), hole: [326.2, INNER + 0.001], extra: [] }, decals = [], wraps = DEFAULT_WRAPS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['butt', body, buildButt(), 0.4],
    ['pad', 'rubber', buildPad(), 0.3],
    ['leg', body, buildLeg(), 0.3],
    ['leg-foot', 'dark', buildLegFoot(), 0.3],
    ['tube', body, buildTube(), 0.5],
    ['front-tube', body, buildFrontTube(), 0.5],
    ['neck', neck, buildNeck(), 0.3],
    ['collars', collar, buildCollars(), 0.3],
    ['rings', 'edge', buildRings(), 0.3],
    ['stock-frame', frame, buildStockFrame(), 0.4],
    ['stock-plate', frame, buildStockPlate(), 0.4],
    ['receiver', receiver, buildReceiver(), 0.4],
    ['lugs', receiver, buildLugs(), 0.3],
    ['dark', 'dark', buildDark(), 0.3],
    ['edge', 'edge', buildEdge(), 0.3],
    ['magazine', 'polymer', buildMagazine(), 0.4],
    ['catch', 'dark', buildCatch(), 0.2],
    ['grip-neck', 'polymer', buildGripNeck(), 0.3],
    ['grip-band', 'edge', buildGripBand(), 0.3],
    ['grip', 'rubber', buildGrip(), 0.3],
    ['trigger', collar, buildTrigger(), 0.2],
    ['handle', fittings, buildHandle(), 0.4],
    ['handle-rod', receiver, buildHandleRod(), 0.3],
    ['bridge', fittings, buildBridge(), 0.4],
    ['bridge-rod', 'dark', buildBridgeRod(), 0.3],
    ...(sight ?? [
      ['scope', scope, buildScope(), 0.3],
      ['scope-dark', 'dark', buildScopeDark(), 0.3],
      ['scope-trim', 'polymer', buildScopeTrim(), 0.3],
      ['lens', 'lens', buildLenses(), 0.3],
    ]),
    ['bipod-arms', bipod, buildBipodArms(), 0.3],
    ['bipod-feet', bipod, buildBipodFeet(), 0.3],
    ['bipod-edge', 'edge', buildBipodEdge(), 0.3],
    ['barrel', barrel, buildBarrel(), 0.4],
    ['muzzle', muzzle, tip.muzzle, 0.3],
    ...tip.extra,
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({ name, geometry: mergeGeometries(pieces.map((g) => (ROUND.includes(name) ? roll(finish(g, tile), tile) : finish(g, tile)))), material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.18, strength: 1.6 });

  const [holeX, holeRadius] = tip.hole;
  parts.push({ name: 'void', geometry: finish(plug(holeX, holeRadius, BARREL_Y), 1), material: { surface: 'void' } });
  const art = [...decals.flatMap((item) => place(sheet, ...item)), ...wraps.flatMap((item) => wrapTube(sheet, ...item))];
  if (art.length > 0) parts.push({ name: 'decals', geometry: mergeGeometries(art).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeGrad(outputPath) {
  const { decal, ...surfaces } = await buildGradTextures();
  await writeModel(outputPath, 'grad', buildGradParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/grad.glb');
  await writeGrad(output);
  const { size } = await stat(output);
  console.log(`models/grad.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
