// 노코타 NDI 오스프레이 모델 만들기: 도형을 조립해 models/osprey.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:osprey 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildOspreyTextures, DECALS } from './osprey-textures.mjs';

// 그림(400x200)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 200) / SCALE;
export const Y = (py) => (100 - py) / SCALE;
export const BARREL_Y = Y(88.5);
const BORE = 0.022;
const BARREL = 0.054;
const BODY = 0.096; // 위 몸체 두께의 절반
const LOWER = 0.074;
const MAGAZINE = 0.082;
const GRIP = 0.066;
const FORE = 0.07; // 총열 밑 앞덮개

const { slab, screw, box, ring, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.003) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);
/** 화소 높이에 따라 좌우 두께를 줄여 옆면을 기울인다 */
function lean(g, ratio) {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setZ(i, p.getZ(i) * ratio(100 - p.getY(i) * SCALE));
  return g;
}

/** 앞뒤로 긴 몸체의 옆벽. 앞쪽은 띠와 골이 겹겹이 지나간다 */
const buildReceiver = () => [
  slab([[40.4, 86], [121, 86], [121, 98.6], [43.6, 98.6], [42.2, 97.4], [40.4, 88.6]], BODY, 0.008),
  slab(rect(119, 86, 193.4, 95.4), BODY - 0.012, 0.004),
  slab(rect(119, 94.6, 125.6, 98.6), BODY - 0.004, 0.006), slab(rect(171.6, 94.6, 196, 98.6), BODY - 0.008, 0.006),
  slab([[51.4, 97.6], [62.6, 97.6], [62.2, 99.6], [60.8, 101], [53, 101], [51.8, 99.6]], 0.05, 0.007),
];
/** 빛을 받는 비스듬한 지붕 */
const slope = (top) => (py) => 0.56 + 0.44 * Math.min(1, Math.max(0, (py - top) / (86 - top)));
const buildRoof = () => [
  lean(slab([[40.6, 86.4], [44.4, 80], [123, 80], [123, 86.4]], BODY, 0.005), slope(80)),
  lean(slab([[121.6, 86.4], [122.6, 79], [193.4, 79], [193.4, 84.4], [161.4, 84.4], [160, 86.4]], BODY + 0.004, 0.005), slope(79)),
];
/** 앞쪽 옆벽을 지나는 띠. 노리쇠 손잡이가 드나드는 자리에서 끊긴다 */
const buildStrips = () => [
  ...plate(rect(120, 88.2, 153, 91), BODY - 0.003, 0.03, 0.004),
  ...plate(rect(161, 85.4, 177.6, 91), BODY, 0.03, 0.005),
  ...plate(rect(181, 86.6, 193, 91), BODY - 0.003, 0.03, 0.004),
  ...plate(rect(120, 92.2, 193, 94.4), BODY - 0.001, 0.03, 0.005),
];

/** 어두운 홈과 속살 */
const buildDark = () => [
  // 노리쇠 손잡이가 드나드는 구멍
  ...plate(rect(153.4, 83.6, 161, 91), BODY + 0.006, 0.05, 0.004),
  ...plate(rect(45, 97.6, 112, 98.4), BODY + 0.001, 0.012, 0.001),
  ...plate(rect(126, 94.6, 171.4, 95.6), BODY - 0.006, 0.03, 0.002),
  // 손잡이 위의 이음 선
  ...plate([[186, 102.2], [217, 102.2], [219.6, 104.8], [219.6, 106.4], [217, 103.2], [186, 103.2]], LOWER + 0.0015, 0.012, 0.001),
  ...plate(rect(200, 99, 204, 101.6), LOWER + 0.0015, 0.012, 0.001),
  // 앞덮개의 네모 구멍과 골
  ...plate(rect(221.8, 102.2, 227.4, 106.8), FORE + 0.002, 0.012, 0.002),
  ...plate(rect(247.2, 99, 249.4, 107), FORE + 0.0015, 0.012, 0.001),
  ...plate(rect(222, 98, 252, 98.8), FORE + 0.0015, 0.012, 0.001),
  // 앞쪽 띠와 지붕 사이의 속벽
  slab(rect(160, 83.6, 193.2, 87.4), BODY - 0.014, 0.003),
  // 총열 묶음 아래의 틈
  slab(rect(195.6, 92, 211.4, 96.4), 0.05, 0.004), slab(rect(260.8, 92, 270.2, 96.4), 0.044, 0.004),
  // 조준경을 받치는 층의 틈
  slab([[158, 72.6], [169, 71.4], [192.6, 71.4], [192.6, 77.6], [158, 77.6]], 0.05, 0.003),
];

/** 닳아서 밝아진 모서리와 나사 */
const buildEdge = () => [
  // 지붕과 옆벽이 만나는 밝은 모서리
  ...plate(rect(42, 85.6, 121, 86.3), BODY + 0.0012, 0.012, 0.001), ...plate(rect(122.6, 85.4, 153.2, 86.3), BODY + 0.0055, 0.012, 0.001),
  ...plate(rect(161.4, 85.6, 177.2, 86.2), BODY + 0.0015, 0.012, 0.001),
  ...plate(rect(120.4, 88.4, 152.6, 89), BODY - 0.0015, 0.012, 0.001),
  ...plate(rect(161.4, 89.8, 177.4, 90.6), BODY + 0.0015, 0.012, 0.001),
  ...plate(rect(120.4, 92.6, 192.6, 93.2), BODY + 0.0008, 0.012, 0.001),
  ...plate([[228, 109.4], [251.4, 106.6], [251.4, 107.6], [228, 110.6]], FORE + 0.002, 0.012, 0.001),
  ...plate(rect(203.6, 99.4, 209.8, 101), LOWER + 0.0035, 0.014, 0.002),
  ...sides((side) => [
    screw(49, 81.5, side * 0.061, 0.011), screw(94.6, 81.5, side * 0.061, 0.011),
    screw(213, 100.2, side * (LOWER - 0.007), 0.011), screw(206, 106, side * (LOWER - 0.006), 0.02),
    ring(206, 106, side * (LOWER + 0.003), 0.021, 0.004),
    screw(194.4, 105.8, side * (LOWER - 0.007), 0.009), screw(260, 106.4, side * (FORE - 0.007), 0.012),
    screw(178, 101.4, side * (LOWER - 0.007), 0.009),
  ]),
];

/** 탄창 뒤의 잿빛 받침. 아래로 갈수록 뒤가 파인다 */
const buildHeel = () => [
  slab([[112.4, 98.4], [125.6, 98.4], [126, 138], [119.8, 138], [119.4, 128], [118.2, 118], [115.8, 109], [113.4, 102.4]], 0.068, 0.012),
];
const buildHeelFoot = () => [
  slab([[119.6, 137], [127, 137], [126.4, 139.6], [124.4, 142], [122, 142], [120.2, 140]], 0.056, 0.008),
];

/** 상자 탄창. 바닥은 앞으로 갈수록 들린다 */
const floorAt = (px) => 143.6 - ((px - 130) * 4) / 42;
const buildMagazine = () => [
  slab([[125.4, 94.8], [172, 94.8], [172, floorAt(172)], [131, floorAt(131)], [129, 144], [127, 142.6], [125.4, 138]], MAGAZINE, 0.01),
];
/** 탄창 옆면의 세로 판들 */
const buildRibs = () => [
  [131, 137.4], [144.6, 147.6], [149, 151], [160.6, 168.8],
].flatMap(([left, right]) => plate([[left, 106], [right, 106], [right, floorAt(right) - 1.6], [left, floorAt(left) - 1.6]], MAGAZINE + 0.009, 0.03, 0.005))
  .concat(plate([[152, 108], [159.4, 108], [159.4, 130.6], [152, 130.6]], MAGAZINE + 0.005, 0.02, 0.003),
    plate([[152, 132], [159.4, 132], [159.4, floorAt(159.4) - 1.6], [152, floorAt(152) - 1.6]], MAGAZINE + 0.009, 0.03, 0.005));
const PINS = [111.2, 116.5, 121.8, 127, 132.2, 137.4];
const buildMagazineDark = () => [
  ...plate(rect(138.6, 106, 143.6, 140.8), MAGAZINE + 0.002, 0.012, 0.001),
  ...plate(rect(163.4, 127.8, 168, 129.2), MAGAZINE + 0.0105, 0.012, 0.001),
  // 붉은 칸을 가르는 골
  ...[137.6, 146.6].flatMap((px) => plate([[px - 0.8, 98], [px + 0.4, 98], [px + 1.2, 105], [px - 1.2, 105]], MAGAZINE + 0.0085, 0.012, 0.001)),
];
/** 잔탄 구멍으로 보이는 둥근 머리 */
const buildPins = () => sides((side) => PINS.map((py) => {
  const g = new THREE.SphereGeometry(0.0105, 18, 10);
  g.scale(1, 1, 0.45);
  return g.translate(X(141.1), Y(py), side * (MAGAZINE + 0.002));
}));
/** 탄창 위쪽의 바랜 붉은 칠 */
const buildRed = () => plate([[131, 97], [133, 95.8], [158.6, 95.8], [159.6, 97], [159.6, 105.2], [131, 105.2]], MAGAZINE + 0.007, 0.024, 0.004);
const buildBrass = () => plate([[161, 96.6], [162, 95.6], [167.6, 95.6], [169, 97.4], [161, 97.4]], MAGAZINE + 0.008, 0.024, 0.003);
const buildMagazineTop = () => plate(rect(160.8, 97.8, 169, 105.2), MAGAZINE + 0.005, 0.024, 0.004);

/** 방아쇠울 안쪽 */
const GUARD_HOLE = smoothOutline([[203.4, 116], [203, 111], [204.6, 109], [210, 108.6], [215, 108.8], [216, 111], [215.8, 115.6], [214, 118], [209, 118.4], [205, 118.2]], 80);
/** 손잡이와 방아쇠를 잇는 아래 몸체 */
const buildLower = () => [
  slab([[171, 97], [216, 97], [219.8, 101.6], [219.8, 109], [217.2, 111], [217.2, 116.6], [215, 119.6], [204.6, 119.6], [202, 117.2], [201.4, 110],
    [186, 110], [180.6, 109.2], [177.4, 105.4], [175.6, 105.2], [175, 108.8], [173.6, 109], [172.6, 105], [171, 103]], LOWER, 0.009, [GUARD_HOLE]),
];

/** 총열 밑 앞덮개 */
const buildFore = () => [
  slab([[218.6, 98.6], [221, 96.8], [252, 96.8], [258, 94.8], [262, 95.4], [262, 109.4], [252, 109.4], [230.6, 113], [221.4, 113], [218.6, 109]], FORE, 0.009),
  slab(rect(196, 96, 262, 99), 0.05, 0.004),
];

/** 뒤 손잡이: 둥근 고무 속에 갈빗대가 있는 밝은 판 */
const buildGrip = () => [
  slab([[186.4, 109], [201.4, 109], [202, 112], [202, 140], [191.4, 140], [188.4, 138.6], [185.4, 134], [185.2, 119], [186.6, 114]], GRIP, 0.02),
];
const buildGripPanel = () => [
  ...plate([[188, 113.4], [196.4, 111.4], [196.6, 135.8], [192.4, 135.8], [190.2, 134], [188, 128]], GRIP + 0.005, 0.03, 0.005),
  ...[114, 116.6, 119.2, 121.8, 124.4, 127].flatMap((py) => plate(rect(188.4, py, 196.2, py + 1.3), GRIP + 0.0105, 0.02, 0.004)),
];
/** 앞 손잡이. 위쪽 관절에서 앞으로 비스듬히 내려온다 */
const along = (t, s) => { // t 는 위에서 아래로, s 는 뒤에서 앞으로 0~1
  const [a, b] = [[266.8 + 10.4 * t, 110 + 34 * t], [278.6 + 12 * t, 105.4 + 33 * t]];
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
};
const slanted = (t0, t1, s0, s1) => [along(t0, s0), along(t0, s1), along(t1, s1), along(t1, s0)];
const buildForeGrip = () => [
  slab([along(0, 0), along(0, 1), along(0.14, 1.03), along(0.94, 1), along(1, 0.86), along(1, 0.2), along(0.92, -0.06), along(0.3, -0.1)], 0.058, 0.02),
];
const buildForeGripPanel = () => [
  ...plate(slanted(0.2, 0.9, 0.2, 0.7), 0.064, 0.03, 0.006),
  ...[0.3, 0.42, 0.54, 0.66].flatMap((t) => plate(slanted(t, t + 0.035, 0.24, 0.66), 0.0685, 0.014, 0.003)),
];
const buildGripDark = () => sides((side) => [
  screw(189.6, 131, side * (GRIP - 0.002), 0.013), screw(...along(0.27, 0.45), side * 0.058, 0.011), screw(...along(0.81, 0.36), side * 0.058, 0.013),
]);

/** 앞 손잡이가 매달린 관절 */
const buildJoint = () => [
  slab([[260.6, 95.2], [269, 95.2], [271.6, 97.6], [272, 100], [270, 103], [266.6, 104.8], [262, 103.4], [260.6, 101]], 0.062, 0.008),
  new THREE.CylinderGeometry(0.034, 0.034, 0.13, 28).rotateX(Math.PI / 2).translate(X(269.4), Y(105), 0),
  slab([[263, 101], [271, 101.4], [275.4, 106.6], [268, 110.6], [264.4, 108]], 0.044, 0.006),
];
const buildJointBright = () => sides((side) => [
  screw(264.6, 100, side * 0.056, 0.018), screw(269.4, 105, side * 0.06, 0.012),
  screw(189.6, 131, side * (GRIP + 0.006), 0.006), screw(...along(0.81, 0.36), side * 0.066, 0.006),
]);

/** 총열을 감싸는 앞뒤 묶음과 그 위의 다리 */
const buildClamps = () => [
  slab([[194.6, 85.6], [195.6, 84.4], [211, 84.4], [211.8, 85.6], [211.8, 92.4], [210.6, 93.4], [195.8, 93.4], [194.6, 92.4]], 0.072, 0.01),
  slab([[260.4, 85.6], [261.4, 84.4], [269.6, 84.4], [270.4, 85.6], [270.4, 92.2], [269.4, 93.2], [261.4, 93.2], [260.4, 92.2]], 0.068, 0.01),
  // 뒤쪽 다리에서 앞으로 뻗어 가늠쇠로 내려오는 틀. 총열과의 사이가 비어 있다
  slab([[193, 72], [215, 72], [221, 72.6], [256, 73.6], [262, 74.2], [262, 71.6], [264.4, 70], [270.6, 70], [270.6, 84.8], [259.4, 84.8], [259.4, 81.4], [256.4, 77.8],
    [221.6, 77.8], [212.4, 79], [211, 85], [193, 85]], 0.046, 0.006, [rect(263.8, 76, 267.6, 80.2)]),
  slab(rect(194.4, 73.4, 209.4, 81.6), 0.06, 0.008),
  ...[229.6, 234.4, 239.2, 244].map((px) => box(px, 73.4, px + 2.8, 75.6, 0.053, 0.004)),
];
/** 빛나는 고리와 막대 */
const buildBright = () => [
  tube([[193.6, 0.05], [193.6, 0.068], [194, 0.072], [195.6, 0.072], [196, 0.068], [196, 0.05]], BARREL_Y),
  tube([[207.6, 0.05], [207.6, 0.07], [208, 0.075], [211.6, 0.075], [212, 0.07], [212, 0.05]], BARREL_Y),
  tube([[259.6, 0.05], [259.6, 0.0655], [260.6, 0.0655], [260.6, 0.05]], BARREL_Y),
  tube([[270.2, 0.05], [270.2, 0.0655], [271, 0.0655], [271, 0.05]], BARREL_Y),
  slab([[212, 79.4], [213, 78], [220, 78], [222, 79.6], [220, 80.6], [213, 80.6]], 0.034, 0.005),
  ...plate(rect(197, 93.4, 207.4, 95), 0.053, 0.014, 0.003), ...plate(rect(262, 93.2, 269, 94.8), 0.047, 0.014, 0.003),
  // 노리쇠 손잡이
  ...sides((side) => [new THREE.CapsuleGeometry(0.0085, 0.05, 6, 14).rotateZ(Math.PI / 2).translate(X(157.2), Y(87.3), side * (BODY + 0.007))]),
  // 총열 끝의 멈춤 나사
  ...sides((side) => [screw(338, 90.4, side * (BARREL - 0.008), 0.0095)]),
];

/** 조준경이 놓이는 비스듬한 받침 */
const buildMount = () => [
  slab([[130, 79.6], [133, 78], [157, 73], [168, 71], [169.4, 68], [192.8, 68], [192.8, 79.6]], 0.042, 0.005),
  ...plate([[136, 78.8], [150, 75.4], [154, 78.8]], 0.05, 0.02, 0.004),
  slab(rect(169.6, 66.8, 191, 70), 0.052, 0.006), slab([[190, 66.8], [215, 66.8], [217, 71.8], [190, 71.8]], 0.05, 0.006),
  ...plate(rect(173, 72.2, 184, 75.6), 0.055, 0.02, 0.004),
];
const buildMountEdge = () => [
  slab(rect(172.6, 65.6, 189.6, 67.4), 0.055, 0.004), slab(rect(191.4, 65.6, 203, 68), 0.053, 0.004),
  ...plate(rect(158.6, 74.2, 171.4, 76), 0.056, 0.02, 0.004), ...plate(rect(171, 76.9, 183.8, 78), 0.056, 0.02, 0.003),
  ...plate([[151.8, 75.8], [155, 75.8], [163, 77.2], [163, 78.4], [157, 78.2]], 0.056, 0.02, 0.003),
  ...sides((side) => [screw(191.4, 71.4, side * 0.044, 0.009), screw(191.4, 75, side * 0.044, 0.009)]),
];
/** 총열 위의 긴 레일 */
const buildRail = () => [
  slab([[214, 67.8], [252.6, 67.8], [252.6, 69.4], [250.6, 71.8], [214, 71.8]], 0.036, 0.004),
  slab(rect(222, 71, 238, 73.6), 0.026, 0.003),
  ...Array.from({ length: 9 }, (_, i) => box(215 + i * 4.2, 66.9, 217.6 + i * 4.2, 69.6, 0.047, 0.004)),
];

const SCOPE = 60.4;
/** 조준경: 뒤쪽은 굵은 접안통, 앞쪽은 네모난 몸통 */
const buildScope = () => [
  tube([[173, 0.044], [171, 0.046], [170.8, 0.053], [171.4, 0.056], [182.4, 0.056], [183, 0.053], [183, 0]], Y(SCOPE)),
  slab([[182.6, 57], [184, 55.8], [206, 55.8], [208.8, 57], [208.8, 65.6], [182.6, 65.6]], 0.046, 0.007),
  tube([[207, 0.038], [210, 0.038], [210.4, 0.036], [210.4, 0.033], [208.4, 0.032]], Y(61)),
  ...plate(rect(205, 57.4, 208, 64.8), 0.051, 0.02, 0.003),
];
const buildScopeDark = () => [
  tube([[173, 0.046], [173, 0]], Y(SCOPE)),
  ...plate(rect(183.4, 58.4, 192, 61), 0.0475, 0.012, 0.001),
  ...plate(rect(193.6, 57.4, 204.2, 64), 0.0485, 0.016, 0.002),
  slab(rect(172, 64.6, 192, 66.2), 0.04, 0.003),
];
const buildScopeBright = () => [
  ...plate(rect(183.4, 61, 187.6, 62.8), 0.052, 0.018, 0.004), ...plate(rect(189.4, 61.4, 191.8, 63), 0.052, 0.018, 0.003),
  ...sides((side) => [screw(193, 57.2, side * 0.04, 0.009)]),
];
/** 조준경 옆의 누런 창과 앞뒤 렌즈 */
const buildGlass = () => [
  ...plate(rect(195, 58, 201.4, 60.4), 0.0505, 0.012, 0.002),
  // 렌즈는 가운데가 살짝 볼록하다
  tube([[208.6, 0.036], [209.4, 0.02], [209.7, 0]], Y(61)),
  tube([[172.6, 0], [172.6, 0.02], [173.4, 0.044], [174, 0.044], [174, 0]], Y(SCOPE)),
];

/** 꼬인 홈이 난 총열. 홈 일곱 줄이 나선으로 감긴다 */
function buildTwist(left, right) {
  const [rows, around, starts, turn] = [72, 70, 7, 17.9]; // turn 은 길이 1 을 가는 동안 감기는 각도
  const span = X(right) - X(left);
  const point = (i, k) => {
    const x = (span * i) / rows;
    const lane = (k / around) * 2 * Math.PI;
    const angle = lane - x * turn; // 그물이 홈을 따라 함께 감겨야 홈 가장자리가 톱니처럼 보이지 않는다
    const wave = Math.cos(starts * lane);
    const fade = Math.min(1, i / 4, (rows - i) / 4); // 양 끝은 매끈하게 이어진다
    const r = BARREL - 0.0055 * fade * THREE.MathUtils.smoothstep(wave, -0.1, 0.75);
    return new THREE.Vector3(X(left) + x, BARREL_Y + Math.cos(angle) * r, Math.sin(angle) * r);
  };
  const triangles = [];
  for (let i = 0; i < rows; i += 1) {
    for (let k = 0; k < around; k += 1) {
      const [a, b, c, d] = [point(i, k), point(i, k + 1), point(i + 1, k), point(i + 1, k + 1)];
      triangles.push(a, b, c, b, d, c);
    }
  }
  return new THREE.BufferGeometry().setFromPoints(triangles);
}
/** 총열: 매끈한 뒤쪽, 꼬인 가운데, 굵은 앞머리와 옆으로 뚫린 총구 */
function buildBarrel() {
  const [tip, slotLeft, slotRight] = [0.035, 350.6, 355.8];
  const half = 0.36; // 옆 구멍 하나가 차지하는 각도의 절반
  const ribs = [0, Math.PI].map((center) => {
    const shape = new THREE.Shape().absarc(0, 0, tip, center + half, center + Math.PI - half, false)
      .absarc(0, 0, BORE, center + Math.PI - half, center + half, true);
    return new THREE.ExtrudeGeometry(shape, { depth: X(slotRight) - X(slotLeft) + 0.002, bevelEnabled: false, curveSegments: 20 })
      .rotateY(Math.PI / 2).translate(X(slotLeft) - 0.001, BARREL_Y, 0);
  });
  return [
    tube([[192, BARREL - 0.002], [256, BARREL - 0.002], [257, BARREL + 0.003], [260, BARREL + 0.003]], BARREL_Y),
    tube([[260, BARREL], [272, BARREL]], BARREL_Y),
    buildTwist(272, 322.6),
    tube([[322.6, BARREL], [323, BARREL + 0.0025], [328.6, BARREL + 0.0025], [329, BARREL], [330, BARREL], [330.4, BARREL + 0.0025], [340.6, BARREL + 0.0025],
      [343.4, 0.048], [345.6, 0.042], [346.4, 0.037], [347, tip], [slotLeft, tip], [slotLeft, BORE], [347, BORE]], BARREL_Y),
    ...ribs,
    pipe(slotRight, 359.4, tip, BORE, BARREL_Y),
    // 총열 위의 가는 관
    tube([[219, 0], [219, 0.01], [220, 0.013], [245, 0.013], [246.4, 0.009], [246.4, 0]], Y(82)),
  ];
}

const buildTrigger = () => [trigger([[207.4, 107.6, 3.4], [206.6, 110.4, 3], [206.6, 113, 2.4], [207.8, 115, 1.8], [209.2, 116, 1.1]], 0.03)];

const DEFAULT_DECALS = [
  ['name', 0.047, 0.182, 155.7, 119.4, MAGAZINE + 0.0062],
  ['caution', 0.13, 0.0464, 108, 92.6, BODY + 0.0012],
  ['calibre', 0.075, 0.016, 237, 102.6, FORE + 0.0012],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.body] 몸체의 옆벽, 아래 몸체
 * @param {string} [options.roof] 비스듬한 지붕
 * @param {string} [options.fore] 총열 밑 앞덮개와 관절
 * @param {string} [options.barrel] 총열
 * @param {string} [options.scope] 조준경
 * @param {string} [options.grip] 손잡이 둘
 * @param {string} [options.panel] 손잡이 옆의 밝은 판
 * @param {string} [options.magazine] 탄창
 * @param {string} [options.rib] 탄창 옆의 세로 판
 * @param {string} [options.accent] 탄창 위쪽의 칠
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildOspreyParts({
  body = 'body', roof = 'roof', fore = body, barrel = 'steel', scope = 'polymer', grip = 'grip', panel = 'panel', magazine = 'magazine', rib = 'rib',
  accent = 'red', decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['receiver', body, buildReceiver(), 0.32],
    ['roof', roof, buildRoof(), 0.32],
    ['strips', body, buildStrips(), 0.3],
    ['dark', 'dark', [...buildDark(), ...buildMagazineDark(), ...buildGripDark(), ...buildScopeDark()], 0.3],
    ['edge', 'edge', [...buildEdge(), ...buildPins(), ...buildMountEdge()], 0.3],
    ['heel', body, buildHeel(), 0.3],
    ['heel-foot', 'polymer', buildHeelFoot(), 0.3],
    ['magazine', magazine, buildMagazine(), 0.3],
    ['ribs', rib, [...buildRibs(), ...buildMagazineTop()], 0.3],
    ['red', accent, buildRed(), 0.4],
    ['brass', 'brass', buildBrass(), 0.2],
    ['lower', body, buildLower(), 0.32],
    ['fore', fore, buildFore(), 0.32],
    ['joint', 'polymer', buildJoint(), 0.3],
    ['grip', grip, buildGrip(), 0.35],
    ['fore-grip', grip, buildForeGrip(), 0.35],
    ['grip-panels', panel, [...buildGripPanel(), ...buildForeGripPanel()], 0.35],
    ['clamps', body, buildClamps(), 0.3],
    ['bright', 'bright', [...buildBright(), ...buildJointBright(), ...buildScopeBright()], 0.25],
    ['mount', 'polymer', buildMount(), 0.3],
    ['rail', 'polymer', buildRail(), 0.3],
    ['scope', scope, buildScope(), 0.3],
    ['glass', 'glass', buildGlass(), 0.2],
    ['barrel', barrel, buildBarrel(), 0.3],
    ['trigger', 'edge', buildTrigger(), 0.2],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.18, strength: 1.6 });

  parts.push({ name: 'void', geometry: finish(plug(347.4, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => place(sheet, ...item))).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeOsprey(outputPath) {
  const { decal, ...surfaces } = await buildOspreyTextures();
  await writeModel(outputPath, 'osprey', buildOspreyParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/osprey.glb');
  await writeOsprey(output);
  const { size } = await stat(output);
  console.log(`models/osprey.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
