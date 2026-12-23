// 로스토빅 DB-4 팔리카 모델 만들기: 도형을 조립해 models/palica.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:palica 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildIglaStock } from './igla-stock.mjs';
import { X as IGLA_X, Y as IGLA_Y } from './make-igla.mjs';
import { loft } from './make-shigure.mjs';
import { both, createShapes, finish, onSides, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildPalicaTextures, DECALS, PAINT_TILE } from './palica-textures.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
export const BARREL_Y = Y(57.6);
/** 두 총열은 가운데에서 이만큼 좌우로 떨어져 있다 */
export const BARREL_Z = 0.08;
const BORE = 0.056;
const FRAME = 0.146; // 기관부 두께의 절반
const SHROUD = 0.172; // 총열 덮개 두께의 절반
const FRONT = 351.6;

const { slab, screw, rail, box, block, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
/** 오른쪽 절반의 단면 [z, 화소 y] 을 좌우로 펼친다 */
const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
/** 두 총열에 똑같이 다는 부품 */
const twin = (pieces) => sides((side) => pieces.map((g) => g.clone().translate(0, 0, side * BARREL_Z)));
/** [화소 x, 화소 y, z] 를 잇는 전선 */
const wire = (points, radius, steps = 40, around = 12) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([px, py, z]) => new THREE.Vector3(X(px), Y(py), z)), false, 'centripetal'), steps, radius, around);
/** 양 옆면에 똑같이 두는 전선 */
const wires = (points, radius, steps) => both((side) => wire(points.map(([px, py, z]) => [px, py, z * side]), radius, steps));

/** 이글라와 같은 개머리판을 그림에 맞춰 키운다. 뒤쪽 위 모서리가 (33, 81.2) 에 온다 */
const STOCK_SCALE = 1.638;
const NECK_END = 146.4; // 이글라 화소로 적은, 목을 끊는 자리
const buildStock = () => Object.fromEntries(Object.entries(buildIglaStock({ X: IGLA_X, Y: IGLA_Y }, { end: NECK_END })).map(([name, pieces]) => [name,
  pieces.map((g) => g.scale(STOCK_SCALE, STOCK_SCALE, STOCK_SCALE).translate(X(33) - IGLA_X(33) * STOCK_SCALE, Y(81.2) - IGLA_Y(84) * STOCK_SCALE, 0))]));

/** 목에서 기관부로 이어지는 잿빛 껍데기 */
const buildNeck = () => [
  loft([
    [216.6, 0.112, 57, 80.4, 0.1, 0.08], [219.6, 0.129, 55.8, 80, 0.108, 0.075], [223, 0.138, 56.8, 79.4, 0.09, 0.065], [227, 0.146, 59.2, 78.8, 0.066, 0.05],
    [231, 0.15, 61, 78.4, 0.046, 0.036], [238.6, 0.153, 61.8, 78.2, 0.03, 0.03], [240.6, 0.15, 62, 78, 0.03, 0.03], [241.4, 0.144, 62.2, 77.8, 0.03, 0.03],
  ], [X, Y]),
];
/** 기관부. 앞쪽 아래 모서리가 둥글고 그 자리의 핀에서 총이 꺾인다 */
const buildReceiver = () => [
  slab([[239.6, 62.4], [266, 62.4], [270, 60], [283, 60], [286.4, 67.6], [289.4, 68.8], [291.4, 71], [292, 74], [292, 76.4], [239.6, 76.4]], FRAME, 0.012),
  // 옆면에 비스듬히 덧댄 살
  ...onSides((d) => slab([[256, 62.8], [259, 62.8], [267, 67.8], [267, 71.4], [263, 70.4]], d, 0.004), FRAME + 0.006),
  // 약실 옆의 네모난 판과 그 안의 뚜껑
  ...onSides((d) => slab([[266, 54.6], [277.8, 54.6], [277.8, 71.6], [266, 71.6]], d, 0.004), FRAME + 0.012),
];
const buildPlates = () => [
  ...onSides((d) => slab([[268.6, 61], [276.2, 61], [276.2, 62.2], [268.6, 62.2]], d, 0.002), FRAME + 0.019),
  ...onSides((d) => slab([[268, 69.2], [277, 69.2], [277, 70.6], [268, 70.6]], d, 0.002), FRAME + 0.019),
  ...onSides((d) => slab([[269.8, 63.2], [275.4, 63.2], [275.4, 68.4], [269.8, 68.4]], d, 0.003), FRAME + 0.016),
];
/** 기관부와 총열 덮개를 잇는 안쪽 덩어리와 아랫선 */
const buildChassis = () => [
  box(240, 75.6, 291.6, 78.4, 0.138, 0.006),
  box(255, 54, 273, 64, 0.11, 0.01),
  box(222, 56.4, 258, 64, 0.092, 0.01),
];
const buildUnder = () => [box(239.6, 78, 296, 80.2, 0.1, 0.006)];

/** 방아쇠울. 뒤는 가는 테이고 앞은 넓적한 살로 기관부에 붙는다 */
const buildGuard = () => {
  const outer = [...smoothOutline([[223.8, 79], [223.9, 85], [225, 90], [227.4, 94.2], [231, 96.7], [236, 97.4], [244, 97.4], [250, 96.8], [254.6, 94.8], [258.6, 90.8], [263, 85.4], [268.6, 79.4], [262, 78], [240, 78]], 120)];
  const inner = smoothOutline([[225.7, 80.6], [225.8, 86], [227.2, 90.8], [229.8, 94.6], [233.4, 96], [240, 96.2], [246, 96], [250.4, 93.8], [253.4, 90], [255, 85.4], [254.8, 81.6], [252, 80.2], [240, 80]], 100);
  return [slab(outer, 0.054, 0.005, [inner.reverse()])];
};
const buildTrigger = () => [trigger([[236.6, 78.6, 6.6], [234.6, 82.4, 4.8], [232.9, 86.4, 3], [232, 90.4, 2.3], [232.5, 95, 1.5]], 0.036)];

/** 목 위에 얹은 스마트 링크 장치 */
const buildLinkBody = () => [
  box(225.2, 47.4, 250.4, 57.2, 0.098, 0.012),
  box(250, 46.4, 257, 57, 0.088, 0.01),
  ...onSides((d) => slab([[231.8, 52.4], [247.6, 52.4], [247.6, 55.6], [231.8, 55.6]], d, 0.003), 0.103),
];
const buildLinkDark = () => [
  // 뒤쪽의 둥근 손잡이
  slab(smoothOutline([[215.2, 48], [216.6, 46.2], [220.8, 46], [221.6, 48], [221.6, 53], [222.8, 55], [217.4, 54.8], [215.2, 53.4]], 60), 0.062, 0.01),
  ...onSides((d) => slab([[253, 50.6], [256.4, 50.6], [256.4, 52], [253, 52]], d, 0.002), 0.092),
  // 옆면의 표시등이 앉은 홈
  ...onSides((d) => slab([[233.8, 49], [245.4, 49], [245.4, 51.9], [233.8, 51.9]], d, 0.002), 0.1005),
];
const buildLinkGrey = () => [
  box(221, 45.4, 224.4, 55.6, 0.05, 0.008), box(223.6, 46.8, 226, 56.2, 0.072, 0.006),
  box(228, 44.8, 230.4, 47.8, 0.07, 0.005), box(248.2, 44, 252, 47, 0.06, 0.006), box(253.4, 44.9, 256.8, 47, 0.07, 0.005),
  box(261.4, 45.2, 263.8, 50, 0.03, 0.008), box(264, 46.6, 272, 48.4, 0.02, 0.004),
];
const buildMint = () => [
  box(231.8, 43.9, 245, 48.2, 0.076, 0.012),
  ...onSides((d) => slab([[233.4, 58], [240, 58], [241.4, 61.8], [233, 61.8]], d, 0.004), FRAME + 0.012),
];
const buildLights = () => [
  box(225.8, 45.9, 229.4, 47.8, 0.086, 0.006), box(246, 45.8, 249.2, 47.8, 0.086, 0.006), box(250.4, 45.2, 252.8, 47.2, 0.075, 0.006), box(253, 45.9, 256.9, 47.8, 0.08, 0.006),
  // 장치를 받치는 밝은 레일
  box(242.6, 56.8, 249.4, 58.2, 0.112, 0.004), box(252.8, 56.8, 256, 58.2, 0.112, 0.004), box(228.6, 57, 233, 58.6, 0.108, 0.004),
  ...sides((side) => [screw(237, 51, side * 0.098, 0.009), screw(242.6, 51, side * 0.098, 0.008), screw(253.6, 54.4, side * 0.086, 0.008)]),
];
/** 장치와 기관부를 함께 묶은 검은 끈 */
const buildStraps = () => [
  rail(mirrored([[0.1, 55.6], [0.114, 56.2], [FRAME + 0.008, 61.4], [FRAME + 0.01, 63], [FRAME + 0.01, 79.4], [FRAME - 0.004, 80.9], [0.1, 81]]), 250, 252.6, 0.004),
  // 총열 덮개에서 아래의 전등까지 비스듬히 내려오는 끈
  slab([[337.2, 65.6], [340.6, 67.4], [339, 72], [336.2, 88], [332.6, 88.4], [334.2, 78]], 0.097, 0.006),
];

/** 약실 위에서 뒤엉킨 흰 전선 다발 */
const buildBundle = () => [
  ...[-0.075, -0.045, -0.015, 0.015, 0.045, 0.075].map((z, i) => wire([[255.6, 53 + (i % 2), z * 0.8], [258.6, 51.2 + (i % 3) * 0.5, z], [262, 51.4 - (i % 2) * 0.6, z * 1.12], [266, 50.8 + (i % 2) * 0.5, z], [272.6, 51, z * 0.9]], 0.0165, 34)),
  ...wires([[256.6, 58, 0.1], [258, 53.6, 0.1], [261, 54.2, 0.108], [264.6, 53.4, 0.106], [269, 51.6, 0.09]], 0.0125),
  box(265.6, 49.2, 270.4, 53.4, 0.092, 0.012),
];
const buildRed = () => [
  ...wires([[219.6, 55.4, 0.088], [223.4, 57.4, 0.122], [226.4, 60, 0.143], [231.6, 61.2, 0.152], [238, 62.6, 0.158], [246, 63.2, 0.158], [255, 62.4, 0.158], [262, 60.4, 0.14], [270, 58, 0.11]], 0.0075, 70),
  ...wires([[250, 58, 0.115], [253, 59.6, 0.13], [259, 57, 0.12], [266, 56.4, 0.115]], 0.006),
];
const buildPale = () => [
  ...wires([[239.6, 60.8, 0.144], [244, 61, 0.15], [249, 60.6, 0.15], [256, 61.2, 0.15], [266.6, 60.4, 0.152]], 0.0085, 50),
  ...wires([[220.4, 54.6, 0.07], [224, 56.4, 0.108], [227.6, 58.8, 0.128], [234, 59.4, 0.13]], 0.007),
];

/** 총열 덮개. 총열 둘이 지나는 구멍이 앞뒤로 뚫려 있다 */
const SECTION = [[0.128, 47], [0.146, 47.5], [0.162, 49], [SHROUD, 50.8], [SHROUD, 64.4], [0.163, 66.2], [0.146, 67.7], [0.13, 68]];
/** 덮개 단면을 grow 만큼 부풀려 앞뒤로 뽑는다 */
function hull(left, right, grow, bevel, holes = 0) {
  const shape = new THREE.Shape(mirrored(SECTION.map(([z, py]) => [z + grow, py + Math.sign(py - 57.5) * grow * SCALE])).map(([z, py]) => new THREE.Vector2(-z, Y(py))));
  if (holes) shape.holes = [1, -1].map((side) => new THREE.Path().absarc(side * BARREL_Z, BARREL_Y, holes, 0, 2 * Math.PI, true));
  return new THREE.ExtrudeGeometry(shape, {
    depth: X(right) - X(left) - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 40,
  }).rotateY(Math.PI / 2).translate(X(left) + bevel, 0, 0);
}
const buildShroud = () => [hull(271, 337.4, 0, 0.006), hull(337.9, FRONT, 0, 0.006, 0.068)];
const buildShroudDark = () => [
  hull(337, 338.3, -0.006, 0.002, 0.068),
  // 윗면의 방열 홈
  ...[290.6, 292.4, 294.2].map((px) => box(px, 46.7, px + 1, 49, 0.13, 0.002)),
  // 옆 아랫부분의 어두운 띠
  ...onSides((d) => slab([[283, 65.4], [296, 65.4], [296, 66.6], [283, 66.6]], d, 0.002), 0.167),
  ...sides((side) => [screw(345.6, 53, side * (SHROUD - 0.007), 0.008), screw(349.2, 53, side * (SHROUD - 0.007), 0.01), screw(349.2, 62.8, side * (SHROUD - 0.007), 0.01)]),
  // 총열 속: 빛을 받아 번쩍이지 않게 어둡게 둔다
  ...twin([pipe(338.6, FRONT - 1.6, BORE + 0.004, BORE - 0.0015, BARREL_Y)]),
];
const buildBarrels = () => twin([pipe(338.4, FRONT - 0.7, 0.0675, BORE, BARREL_Y)]);

/** 노란 띠와 줄 */
const buildYellow = () => [
  // 덮개를 위에서 감싼 띠. 아래는 열려 있다
  rail([...SECTION.slice(0, 5).map(([z, py]) => [z + 0.007, py - 0.7]), [SHROUD + 0.007, 64.9], [SHROUD - 0.01, 64.9], [SHROUD - 0.01, 51.2], [0.138, 48.6], [-0.138, 48.6], [-SHROUD + 0.01, 51.2], [-SHROUD + 0.01, 64.9], [-SHROUD - 0.007, 64.9],
    ...SECTION.slice(0, 5).map(([z, py]) => [-z - 0.007, py - 0.7]).reverse()], 277.8, 281.6, 0.004),
  ...onSides((d) => slab([[283.4, 54.2], [303.6, 54.2], [311.6, 49.6], [314.6, 49.6], [304.8, 55.9], [283.4, 55.9]], d, 0.002), SHROUD + 0.004),
  ...onSides((d) => slab([[288, 50.2], [289.6, 50.2], [289.6, 52.8], [296.2, 52.8], [296.2, 50.2], [297.8, 50.2], [297.8, 54.4], [288, 54.4]], d, 0.002), SHROUD + 0.004),
  // 덮개 위로 이어지는 줄
  box(288, 46.7, 289.6, 48.6, 0.14, 0.002), box(296.2, 46.7, 297.8, 48.6, 0.14, 0.002),
  slab([[270.4, 45.4], [278.4, 45.2], [281, 46.8], [281, 47.8], [270.4, 47.4]], 0.05, 0.006),
  slab(smoothOutline([[274.8, 45.8], [276, 43.6], [277.4, 42.8], [279.2, 43], [279.2, 44], [277.6, 44.4], [277.2, 46]], 40), 0.026, 0.004),
];

/** 덮개 위의 조준 장치 */
const buildSight = () => [
  box(310.4, 37.6, 318.8, 47.6, 0.082, 0.014),
];
const buildSightDark = () => [
  // 뒤로 휘어 내려가는 굵은 관
  ...both((side) => wire([[299.6, 48, side * 0.034], [301.4, 44.6, side * 0.034], [304.4, 42.2, side * 0.034], [308, 41.6, side * 0.034], [311.4, 41.8, side * 0.034]], 0.028, 30, 14)),
  box(307.4, 38.6, 311, 47.4, 0.07, 0.01),
  box(318.2, 39, 341.8, 43.8, 0.07, 0.01),
  box(320.4, 43, 328.6, 47.6, 0.058, 0.006), box(340, 43, 342.4, 47.6, 0.058, 0.006),
  box(329, 36.1, 341.6, 40, 0.078, 0.008),
];
const buildSightGrey = () => [
  box(318.6, 40.6, 329.6, 42.6, 0.077, 0.005), box(323, 36.9, 329.4, 39.4, 0.066, 0.006), box(319, 45, 322.6, 46.2, 0.064, 0.003),
];
const buildSightLight = () => [
  box(311, 37.3, 318.2, 38.5, 0.066, 0.004), box(325, 36.7, 328.2, 38, 0.058, 0.004), box(335.6, 36, 341, 38.2, 0.06, 0.005),
];
/** 앞뒤로 뚫린 조준 장치의 렌즈 */
const buildLens = () => [new THREE.CylinderGeometry(0.02, 0.02, 0.006, 28).rotateZ(Math.PI / 2).translate(X(342), Y(41.8), 0)];

/** 덮개를 아래 레일에 무는 물림쇠 */
const buildClamps = () => [296.8, 331].flatMap((left) => [
  ...onSides((d) => slab([[left, 63.1], [left + 5.6, 63.1], [left + 5.6, 65.2], [left, 65.2]], d, 0.004), SHROUD + 0.012),
  box(left, 65.9, left + 5.6, 68.6, SHROUD + 0.004, 0.012),
]);
/** 총열 밑의 레일과 그 위의 밝은 판 */
const buildRailLight = () => [
  slab([[298, 68], [324.8, 68], [324.8, 75.4], [298.6, 75.4]], 0.088, 0.008),
  slab([[290, 68.2], [298, 70], [298, 74], [293, 74]], 0.078, 0.006), box(325.4, 70, 335, 74, 0.08, 0.006),
];
const buildRailGrey = () => [
  box(291, 73, 298.6, 80.8, 0.088, 0.006), box(297, 75, 336, 77.6, 0.08, 0.006), box(297, 77.2, 336, 80.8, 0.068, 0.006),
  slab([[312, 80], [336, 80], [336, 83.2], [326, 83], [320.6, 84], [316, 86.6], [312, 86]], 0.056, 0.008),
  // 앞쪽 전등
  box(333.4, 75.1, 345, 82.2, 0.088, 0.03),
];
const buildRailDark = () => [
  box(292, 67.6, 334, 69.6, 0.07, 0.004), box(325, 68.4, 333.2, 70.2, 0.086, 0.004), box(325.2, 73.6, 331.8, 75.2, 0.084, 0.004),
  slab([[332.2, 81.8], [344, 81.8], [344, 88], [342.8, 89.8], [335, 89.9], [333, 88.6]], 0.084, 0.012),
  slab([[318, 81.4], [322, 80.9], [334, 82.2], [334, 83.4], [326, 82.8], [319.6, 83.6]], 0.062, 0.004),
  ...[327, 330].flatMap((px) => sides((side) => [screw(px, 79, side * 0.062, 0.009)])),
];

/** 세모꼴 앞 손잡이. 앞쪽 비탈에 미끄럼을 막는 이가 있다 */
const buildForegrip = () => [
  slab([[279.4, 79.4], [317, 79.4], [317, 85.2], [311, 88], [299, 95.4], [295, 99.2], [295.3, 104.4], [294, 105.9], [291.6, 105.4], [290, 104.6], [288.6, 102], [283, 88]], 0.062, 0.01,
    [[[287.6, 83.4], [291.4, 81.2], [303, 81.2], [291.2, 89.4]].reverse()]),
];
const buildTeeth = () => Array.from({ length: 10 }, (_, i) => {
  const t = i / 9;
  return block(0, 0, 0, 0.014, 0.034, 0.112, 0.004).rotateZ(-0.35).translate(X(297 + 19.6 * t), Y(97.6 - 11.4 * t), 0);
});
const buildGripDark = () => [
  // 뒷다리의 어두운 등
  slab([[279, 80], [281.2, 80], [292, 104.8], [290, 105], [288.4, 102.6]], 0.052, 0.006),
];
/** 손잡이 비탈의 밝은 옆판 */
const buildGripLight = () => onSides((d) => slab([[291.6, 90.6], [304.4, 81.8], [312.6, 81.8], [293.4, 94.8]], d, 0.003), 0.066);

const buildPins = () => sides((side) => [screw(285.5, 73, side * (FRAME + 0.001), 0.016), screw(343, 85.8, side * 0.078, 0.008)]);
const buildPinRings = () => sides((side) => [screw(285.5, 73, side * (FRAME - 0.004), 0.026)]);

const DEFAULT_DECALS = [
  ['label', 0.176, 0.0303, 327.9, 57.4, SHROUD + 0.0012], ['warning', 0.052, 0.0309, 343.6, 57.4, SHROUD + 0.0012],
  ['maker', 0.126, 0.0217, 262, 74, FRAME + 0.0012], ['unit', 0.06, 0.0143, 240, 54, 0.1042],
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
export function buildPalicaParts({ surfaces = {}, decals = DEFAULT_DECALS, sheet = DECALS, extra = [] } = {}) {
  const stock = buildStock();
  const parts = [
    ['stock', 'stock', stock.body, PAINT_TILE],
    ['stock-cap', 'stock', stock.cap, PAINT_TILE],
    ['stock-band', 'stock', stock.band, PAINT_TILE],
    ['grip-panel', 'panel', stock.panel, 0.7],
    ['pocket', 'pocket', stock.pocket, 0.4],
    ['neck', 'stock', buildNeck(), PAINT_TILE],
    ['receiver', 'frame', buildReceiver(), 0.6],
    ['plates', 'grey', buildPlates(), 0.4],
    ['chassis', 'black', [...buildChassis(), ...buildPinRings()], 0.4],
    ['under', 'steel', buildUnder(), 0.5],
    ['guard', 'steel', buildGuard(), 0.5],
    ['trigger', 'black', buildTrigger(), 0.2],
    ['pins', 'silver', buildPins(), 0.3],
    ['link', 'steel', buildLinkBody(), 0.5],
    ['link-dark', 'black', buildLinkDark(), 0.3],
    ['link-grey', 'grey', buildLinkGrey(), 0.4],
    ['mint', 'mint', buildMint(), 0.4],
    ['link-lights', 'light', buildLights(), 0.4],
    ['straps', 'black', buildStraps(), 0.4],
    ['bundle', 'white', buildBundle(), 0.3],
    ['red-wire', 'red', buildRed(), 0.3],
    ['pale-wire', 'light', buildPale(), 0.3],
    ['shroud', 'shroud', buildShroud(), 0.7],
    ['shroud-dark', 'black', buildShroudDark(), 0.4],
    ['barrels', 'light', buildBarrels(), 0.4],
    ['yellow', 'yellow', buildYellow(), 0.5],
    ['sight', 'light', buildSight(), 0.4],
    ['sight-dark', 'frame', buildSightDark(), 0.4],
    ['sight-grey', 'grey', buildSightGrey(), 0.4],
    ['sight-light', 'light', buildSightLight(), 0.4],
    ['clamps', 'light', buildClamps(), 0.4],
    ['rail-light', 'light', buildRailLight(), 0.5],
    ['rail', 'grey', buildRailGrey(), 0.5],
    ['rail-dark', 'black', buildRailDark(), 0.4],
    ['foregrip', 'grey', buildForegrip(), 0.5],
    ['grip-dark', 'black', [...buildTeeth(), ...buildGripDark()], 0.3],
    ['grip-light', 'light', buildGripLight(), 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface: surfaces[name] ?? surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.016, distance: 0.16, strength: 1.5 });

  const voids = [...twin([plug(339.4, BORE + 0.001, BARREL_Y)]), ...buildLens()].map((g) => finish(g, 1));
  parts.push({ name: 'void', geometry: mergeGeometries(voids), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => place(sheet, ...item))).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writePalica(outputPath) {
  const { decal, ...surfaces } = await buildPalicaTextures();
  await writeModel(outputPath, 'palica', buildPalicaParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/palica.glb');
  await writePalica(output);
  const { size } = await stat(output);
  console.log(`models/palica.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
