// 쓰나미 큐비 모델 만들기: 도형을 조립해 models/kyubi.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:kyubi 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildKyubiTextures, DECALS } from './kyubi-textures.mjs';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { roundedSection, wrapShell } from './shell-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (90 - py) / SCALE;
export const BARREL_Y = Y(61.4);
const BORE = 0.036;
const BARREL = 0.074;
export const COVER = 0.13; // 총열 덮개 두께의 절반
export const FRAME = 0.066; // 방아쇠 몸체
export const HOUSING = 0.068; // 탄창 윗집
const RECEIVER = 0.088;

const { slab, screw, box, rail, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.003) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);

/* ---- 어깨받이 ---- */
const buildButt = () => [
  slab([[36, 47.2], [41, 45], [49.6, 43.9], [49.4, 52.8], [51.7, 53.8], [51.9, 92.6], [56.9, 98.8], [55.6, 102.4], [52.4, 103.2], [43.5, 97.6], [36, 95], [36, 80]], 0.06, 0.014),
];
const buildPad = () => [
  slab([[31.9, 48.9], [36.8, 46.6], [38.2, 47], [38.4, 60], [38.4, 92], [41, 97], [34.3, 95], [34.6, 80], [34.2, 66], [33, 56]], 0.062, 0.018),
];
const buildButtBase = () => [
  slab([[33.8, 91.6], [43, 94.6], [52, 100], [57, 98.8], [55.4, 103.6], [52.2, 104.4], [43.2, 98.9], [33.8, 95.8]], 0.064, 0.012),
];
const buildRod = () => [slab(rect(49, 54.4, 106, 59), 0.04, 0.01)];
const buildButtDark = () => [
  slab([[49, 44.4], [50.6, 44.6], [51.9, 47.5], [52, 53.6], [49, 53.6]], 0.045, 0.006), // 막대 위로 열린 틈
  ...plate(rect(43.6, 56, 44.1, 92), 0.0608, 0.012, 0.001),
  ...plate(rect(49.6, 76, 51.2, 78), 0.0608, 0.012, 0.001),
];

/* ---- 뒤쪽 몸체 ---- */
const buildRear = () => [
  slab([[108.8, 50], [119.3, 49.9], [119.3, 54], [108.8, 54]], 0.076, 0.008),
  slab([[120.2, 49.6], [121, 48.8], [146.5, 48.6], [149.8, 47.2], [152.2, 43.4], [161.6, 43.4], [161.6, 54], [120.2, 54]], 0.078, 0.01),
];
const buildTube = () => [
  slab(rect(103, 53.6, 162, 60), RECEIVER, 0.01),
  ...plate([[142, 57], [162, 57], [162, 58.2], [142.6, 58.2]], RECEIVER + 0.004, 0.014, 0.003),
];
const buildLowerTube = () => [
  slab([[103.6, 59], [171, 59], [171, 67], [112.6, 65.8], [109.8, 64], [108.6, 61.8], [103.6, 61.6]], 0.08, 0.01),
  slab(rect(168, 52, 236, 67.4), 0.094, 0.004),
  slab([[200, 60], [234, 52], [234, 75.4], [208, 75.4], [203, 70]], 0.1, 0.004),
  slab(rect(232, 45, 242, 70), 0.03, 0.003),
  rail([[0.108, 48], [0.108, 74], [-0.108, 74], [-0.108, 48]], 241.6, 243.4, 0.002),
  rail([[0.11, 48], [0.11, 74], [-0.11, 74], [-0.11, 48]], 300, 302.4, 0.002),
  // 위 몸체의 홈
  ...plate(rect(209.4, 47.8, 218.4, 49.8), 0.0865, 0.012, 0.001),
  ...plate(rect(221.2, 46.4, 226, 48), 0.0865, 0.012, 0.001),
  ...plate(rect(174, 45.2, 187.6, 45.8), 0.0865, 0.012, 0.001), ...plate(rect(174, 48, 188.4, 48.6), 0.0865, 0.012, 0.001),
  ...plate(rect(187.6, 45, 188.4, 48.6), 0.0865, 0.012, 0.001), ...plate(rect(166, 46, 170, 47.8), 0.0865, 0.012, 0.001),
  ...plate(rect(163, 45, 164.6, 46.8), 0.0865, 0.012, 0.001),
];

/** 노리쇠가 지나는 위 몸체 */
const buildUpper = () => [
  slab([[162, 44], [174, 43.6], [232, 43.6], [232, 52], [162, 52]], 0.084, 0.008),
  slab([[174, 43.4], [174.6, 42.8], [216, 42.8], [217.4, 43.6], [217.4, 45], [174, 45]], 0.066, 0.004),
  slab([[230, 43.6], [231, 42.8], [240.6, 42.8], [240.6, 44.6], [230, 44.6]], 0.066, 0.004),
];
const buildBright = () => [
  slab(rect(103.8, 51.6, 109.2, 54), 0.045, 0.008),
  ...plate(rect(189.4, 44.9, 208.8, 49.4), 0.089, 0.014, 0.003),
  ...plate(rect(162.4, 47.8, 173, 49.6), 0.0865, 0.012, 0.002),
  ...plate(rect(219, 48.8, 231, 50), 0.0865, 0.012, 0.002),
  // 덮개의 열린 자리로 보이는 관
  tube([[233, 0], [233, 0.03], [242, 0.03], [242, 0]], Y(46.4), 0.05), tube([[233, 0], [233, 0.03], [242, 0.03], [242, 0]], Y(46.4), -0.05),
  ...[51.8, 61.6].flatMap((py) => plate(rect(233.4, py - 1.1, 241.6, py + 0.9), 0.104, 0.03, 0.006)),
];
const buildWindow = () => plate(rect(233.4, 52, 241.6, 65.4), 0.096, 0.05, 0.01);

/* ---- 총열 덮개: 펼친 그림에 구멍을 뚫어 감는다 ---- */
const section = roundedSection({ halfWidth: COVER, halfHeight: 0.178, radius: 0.085, centerY: Y(60.65) });
const S = (py) => section.lengthAt(Y(py));
const TOP = section.half;
const flipSide = (outline) => outline.map(([x, s]) => [x, 2 * TOP - s]);
const eachSide = (outline) => [outline, flipSide(outline)];
const spread = (points) => points.map(([px, s]) => [X(px), s]);
/** 양 끝이 둥근 세로 구멍 */
function capsule(left, right, top, bottom, radius = (right - left) / 2) {
  const corner = (cx, cy, from) => Array.from({ length: 7 }, (_, i) => {
    const angle = from + (Math.PI / 2) * (i / 6);
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  });
  const [low, high] = [S(bottom) * SCALE, S(top) * SCALE];
  return spread([
    ...corner(right - radius, high - radius, 0), ...corner(left + radius, high - radius, Math.PI / 2),
    ...corner(left + radius, low + radius, Math.PI), ...corner(right - radius, low + radius, 1.5 * Math.PI),
  ].map(([px, s]) => [px, s / SCALE]));
}
const FRONT = 339;
function buildCover() {
  // 뒤 끝: 아래는 방아쇠 몸체를 비켜 파이고, 위는 열린 자리를 두고 계단이 진다
  const rear = spread([[207, 0], [206.6, S(76)], [205.6, S(72)], [204.4, S(68.4)], [202.6, S(65.2)], [200, S(63.2)], [196.6, S(62.4)], [170.4, S(62.4)], [170.4, S(50.8)],
    [234, S(50.8)], [234, S(64.8)], [234.8, S(66.4)], [236, S(67)], [239.4, S(67)], [240.6, S(66.4)], [241.4, S(64.8)], [241.4, TOP]]);
  const notches = spread([[243, 0], [245.4, S(74.6)], [248.4, S(74.6)], [249, 0], [259.4, 0], [261.8, S(74.6)], [264.8, S(74.6)], [265.4, 0],
    [275.6, 0], [278, S(74.6)], [281, S(74.6)], [281.6, 0], [291.8, 0], [294.2, S(74.6)], [297.2, S(74.6)], [297.8, 0]]);
  const back = [...rear.toReversed(), ...notches]; // 위 가운데에서 뒤 끝을 돌아 아래 이음매를 따라 앞으로
  const outline = [...back, [X(FRONT), 0], [X(FRONT), 2 * TOP], ...flipSide(back).toReversed()].filter(([x, s], i, all) => i === 0 || x !== all[i - 1][0] || s !== all[i - 1][1]);
  const ridge = (left, right) => spread([[left, S(47.4)], [right, S(47.4)], [right + 0.6, TOP], [right, 2 * TOP - S(47.4)], [left, 2 * TOP - S(47.4)], [left - 0.6, TOP]]);
  const holes = [
    ridge(243.8, 247.4), ridge(260, 264.4), ridge(276, 279.4),
    ...eachSide(capsule(253, 258.8, 52, 67)), ...eachSide(capsule(269.4, 275.2, 52, 67)), ...eachSide(capsule(285.8, 291.6, 52, 67)),
    ...eachSide(capsule(304.6, 310, 49, 70.4)), ...eachSide(capsule(330.6, 336, 49, 70.4)),
    ...eachSide(capsule(313.8, 325.2, 44.4, 76.4, 1.4)),
  ];
  const [from, reach] = [X(334.6), 0.044];
  return [wrapShell(section, outline, holes, {
    thickness: 0.026, taper: (x) => 0.032 * (1 - Math.sqrt(1 - Math.min(1, Math.max(0, (x - from) / (reach + 0.001))) ** 2)),
    slices: [0, 0.35, 0.6, 0.78, 0.91].map((t) => from + reach * t),
  })];
}
/** 얕게 파인 자리의 바닥이 되는 속 껍데기, 뒤쪽 토막, 열린 자리의 받침 */
const buildCoverInside = () => [
  wrapShell(section, [[X(242.4), 0], [X(301.6), 0], [X(301.6), 2 * TOP], [X(242.4), 2 * TOP]], [], { thickness: 0.012, inset: 0.016, bevel: 0.002 }),
  slab(rect(161.8, 51, 169.6, 60.4), 0.118, 0.014),
  ...plate(rect(162.6, 51.4, 169, 53), 0.126, 0.02, 0.006),
  ...plate([[320.6, 69], [325, 69], [325, 75.6], [319, 75.6]], 0.092, 0.02, 0.004),
];

/* ---- 총열과 구멍 뚫린 총구 ---- */
function buildBarrel() {
  const half = 0.34; // 구멍 하나가 차지하는 각도의 절반
  const centers = [0.75, Math.PI - 0.75, Math.PI + 0.75, 2 * Math.PI - 0.75];
  const ribs = (left, right) => centers.map((center, i) => {
    const [from, to] = [center + half, (centers[i + 1] ?? centers[0] + 2 * Math.PI) - half];
    const shape = new THREE.Shape().absarc(0, 0, BARREL - 0.0015, from, to, false).absarc(0, 0, BORE + 0.0015, to, from, true);
    return new THREE.ExtrudeGeometry(shape, { depth: X(right) - X(left) + 0.004, bevelEnabled: false, curveSegments: 14 })
      .rotateY(Math.PI / 2).translate(X(left) - 0.002, BARREL_Y, 0);
  });
  const sleeve = (left, right) => tube([[left, BORE], [left, BARREL - 0.003], [left + 0.3, BARREL], [right - 0.3, BARREL], [right, BARREL - 0.003], [right, BORE], [left, BORE]], BARREL_Y);
  return [
    sleeve(302, 341), ...ribs(341, 343.8), sleeve(343.8, 345.6), ...ribs(345.6, 348.4),
    pipe(348.4, 352.4, BARREL, BORE, BARREL_Y),
  ];
}
const buildCollars = () => [[303.4, 304.6], [312.6, 314.4], [316, 317], [321.4, 325.6], [328, 329.6]].map(([left, right]) =>
  tube([[left, 0.06], [left, BARREL + 0.005], [left + 0.3, BARREL + 0.008], [right - 0.3, BARREL + 0.008], [right, BARREL + 0.005], [right, 0.06]], BARREL_Y));

/* ---- 방아쇠 몸체 ---- */
const GUARD_HOLE = smoothOutline([[139.6, 79.2], [139.4, 76], [140.4, 73.8], [143, 73.3], [149, 73.3], [155, 73.4], [157.4, 74.6], [157.8, 77], [156.2, 81], [154, 86], [152.6, 87], [150, 85.8], [144.6, 82.8], [140.6, 80.8]], 80);
const buildFrame = () => [
  slab([[133, 66], [147, 66], [149, 67], [183, 67.2], [184.6, 68.8], [193.8, 68.8], [195.4, 67.2], [201.2, 67.2], [202.8, 69.4], [204, 74.4], [203.4, 76.8], [200.6, 79.2], [196, 80.6],
    [176.6, 86.8], [173.4, 89], [170.8, 93.4], [168.4, 95], [159.6, 95.4], [155, 92.6], [146, 87.6], [134, 81.6], [132.6, 78]], FRAME, 0.01, [GUARD_HOLE]),
];
const PINS = [[179.4, 72.2], [197.5, 72.2]];
const buildFrameDark = () => [
  // 방아쇠 위와 울 안쪽의 그늘
  ...plate([[136.4, 71.4], [156, 71], [159.4, 73], [161, 76], [159, 77], [157.4, 73.6], [154, 72.2], [138, 72.6]], FRAME + 0.002, 0.012, 0.001),
  ...plate([[172.8, 88.4], [176.4, 86], [196, 79.8], [200.6, 78.4], [200.6, 79.4], [196.2, 81], [177, 87.2], [173.6, 89.4]], FRAME + 0.002, 0.012, 0.001),
  ...sides((side) => PINS.map(([px, py]) => screw(px, py, side * (FRAME - 0.004), 0.023))),
];
const buildFrameEdge = () => [
  ...sides((side) => PINS.map(([px, py]) => screw(px, py - 0.2, side * (FRAME - 0.001), 0.015))),
  ...sides((side) => [[167.8, 73.6], [169.6, 78.4], [175, 78.5], [166.6, 83.4], [172.4, 86]].map(([px, py]) => screw(px, py, side * (FRAME - 0.008), 0.0055))),
  ...plate([[160, 80], [160.8, 80.2], [157.6, 89], [156.4, 89.4]], FRAME + 0.0015, 0.012, 0.001),
  ...plate(rect(40.4, 59, 43.2, 60), 0.0618, 0.014, 0.001),
  ...plate(rect(109, 54, 134, 54.7), RECEIVER + 0.0015, 0.012, 0.001), ...plate(rect(109, 59, 161, 59.6), RECEIVER + 0.0015, 0.012, 0.001),
];
const buildCatch = () => [slab([[163.6, 94], [168.8, 94], [169.6, 99.6], [168.8, 100.2], [167, 99.6]], 0.034, 0.006)];
const buildLed = () => plate(rect(161.8, 68.8, 166, 71.2), FRAME + 0.004, 0.014, 0.003);
const buildSafety = () => plate(rect(161.4, 90.4, 164.8, 92), FRAME + 0.003, 0.014, 0.003);

/* ---- 손잡이와 방아쇠 ---- */
const buildGrip = () => [
  slab([[121, 66], [134.4, 66.2], [136.6, 72.4], [134.6, 78], [133, 85], [129.6, 91.4], [124.8, 99], [122.6, 103], [110, 97.6], [111.6, 91.4], [113.6, 85.4], [117.6, 79], [121.8, 74.6], [122.8, 70.4]], 0.074, 0.03),
];
const buildGripCap = () => [
  slab([[109.6, 95.8], [122.8, 101.4], [121.2, 105], [119.4, 105.4], [108.6, 99.6], [108.6, 98]], 0.066, 0.012),
  ...sides((side) => [screw(130, 68.8, side * 0.062, 0.018)]),
];
const buildGripMark = () => plate([[112.2, 98.7], [118.8, 101.8], [118, 103.6], [111.4, 100.4]], 0.069, 0.014, 0.002);
const buildTrigger = () => [trigger([[142.4, 70.6, 4.2], [141.6, 74, 3.8], [141.3, 76.6, 3], [142, 79, 2.4], [143.4, 81, 1.4]], 0.028)];

/* ---- 휜 탄창 ---- */
const curve = (points) => new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', 0.5);
const REAR = curve([[171.6, 93.6], [178.8, 104.6], [187.8, 116.6], [199, 129.6], [214.4, 143], [224.4, 149.4], [234.2, 154.6]]);
const FORE = curve([[197.6, 80.4], [206.6, 95.6], [214, 105.4], [221.4, 113], [229.4, 119.6], [237, 124.8], [248.4, 131]]);
/** 탄창 위의 자리. t 는 위에서 아래로 0~6, s 는 뒤에서 앞으로 0~1 */
function onMagazine(t, s) {
  const [a, b] = [REAR.getPoint(t / 6), FORE.getPoint(t / 6)];
  return [a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s];
}
/** 휜 탄창을 따라 구부러진 네모 윤곽 */
function patch(t0, t1, s0, s1) {
  const steps = Math.max(1, Math.ceil((t1 - t0) * 5));
  const along = Array.from({ length: steps + 1 }, (_, i) => t0 + ((t1 - t0) * i) / steps);
  return [...along.map((t) => onMagazine(t, s1)), ...along.toReversed().map((t) => onMagazine(t, s0))];
}
const buildMagazine = () => [slab([...patch(0.4, 6, 0, 1).slice(0, 29), [246, 139], [240.6, 145.6], [237.4, 152], [234.8, 154.8], ...patch(0.4, 6, 0, 1).slice(29)], 0.058, 0.008)];
/** 줄마다 엇갈린 칸들 [뒤, 앞, 칸을 나누는 자리] */
const COLUMNS = [
  [-0.012, 0.3, [0.9, 1.55, 2.25, 2.95, 3.6, 4.25, 5.1, 5.94]],
  [0.335, 0.645, [0.9, 1.75, 2.9, 3.62, 4, 5.1, 5.7]],
  [0.68, 1.012, [0.9, 1.4, 2.05, 2.7, 3.35, 4, 5.1, 5.94]],
];
const buildBlocks = () => COLUMNS.flatMap(([from, to, cuts]) => cuts.slice(1).map((cut, i) => slab(patch(cuts[i] + 0.04, cut - 0.04, from, to), 0.066, 0.006)));
const buildHousing = () => [
  slab([[172, 93.8], [173.8, 89.4], [176.8, 86.6], [197.4, 80], [203, 90.4], [208.2, 98.2], [200.6, 104.4], [192.4, 100.6], [180, 104.4], [177.4, 103]], HOUSING, 0.008),
  ...plate([[193.8, 99.8], [204.2, 91.4], [208, 97.8], [200.6, 103.6]], HOUSING + 0.004, 0.014, 0.003),
];
const BAND = patch(4.06, 5.02, 0.29, 1.03);
export const BAND_FACE = 0.071;
const buildBand = () => [slab(BAND, BAND_FACE, 0.007)];

/* ---- 가늠자와 레이저 조준기 ---- */
const buildSight = () => [
  slab([[134.6, 45], [136, 44], [147, 44.2], [150, 42], [161, 42], [161, 44.4], [152, 44.4], [149.6, 48], [135, 47.6]], 0.042, 0.006),
  box(143, 42.6, 145.6, 45, 0.03, 0.004),
  // 앞뒤로 들여다보는 통
  rail([[0.05, 37.4], [0.05, 42.6], [-0.05, 42.6], [-0.05, 37.4]], 148, 161, 0.006, [[39.9, 0.019]]),
];
const LASER_Y = 40.8;
const buildLaser = () => [
  slab([[279, 39.2], [280.4, 37.4], [284.4, 37], [286, 38], [308.4, 37.6], [309.2, 38.4], [309.2, 44], [308, 45.6], [284, 45.6], [282.6, 43.4], [279, 42.4]], 0.048, 0.008),
  ...plate([[291, 38.4], [303, 38.4], [301.6, 41], [292.6, 41]], 0.052, 0.014, 0.003),
  pipe(308, 310.8, 0.026, 0.018, Y(LASER_Y)),
];
const buildLens = () => [plug(309.6, 0.0185, Y(LASER_Y))];
const buildLaserMark = () => plate(rect(292.4, 42.2, 302, 45), 0.051, 0.014, 0.003);

/** 가늠자에서 레이저 조준기까지 총 등을 따라 늘어진 구리 전선 두 가닥 */
export const buildWires = () => [
  ...[1, -1].map((side) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    [146.4, 42, 0.05], [152, 41.6, 0.058], [162, 41.2, 0.052], [172, 40.8 + side * 0.4, 0.02], [184, 41.4, -0.014], [196, 42, 0.014], [208, 41.9, -0.012], [220, 41.9, 0.012],
    [232, 41.6 - side * 0.5, -0.014], [244, 41.8, 0.014], [256, 41.7, -0.01], [268, 40.8, 0.01], [281, 39.8, 0.008],
  ].map(([px, py, z]) => new THREE.Vector3(X(px), Y(py), px < 170 ? z + side * 0.006 : side * z))), 110, 0.0062, 8)),
  // 전선을 물린 구리 마개
  slab([[278.4, 38.6], [280, 36.8], [284.6, 36.8], [284.6, 44.4], [281.6, 43.4], [278.4, 42.2]], 0.052, 0.006),
];

/** 'coat' 그림이 덮는 화소 범위 [폭, 높이]. 옆에서 본 총 전체다 */
export const COAT = [384, 192];
/** 옆에서 본 자리 그대로 그림 한 장을 펴 바른다 */
function stretchCoat(g) {
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, (192 + p.getX(i) * SCALE) / COAT[0], (90 - p.getY(i) * SCALE) / COAT[1]);
  return g;
}

/** 방아쇠 몸체의 제조사 이름 */
export const MAKER = ['maker', 0.115, 0.02, 188.6, 73.4, FRAME + 0.0012];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.cover] 총열 덮개
 * @param {string} [options.frame] 방아쇠 몸체
 * @param {string} [options.stock] 어깨받이
 * @param {string} [options.pad] 어깨에 닿는 면과 받침 아래
 * @param {string} [options.rod] 어깨받이 막대
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.magazine] 탄창의 속
 * @param {string} [options.block] 탄창의 칸
 * @param {string} [options.housing] 탄창 윗집
 * @param {string} [options.band] 탄창에 두른 띠
 * @param {string} [options.mark] 손잡이 밑의 표시
 * @param {string} [options.laser] 레이저 조준기
 * @param {string} [options.laserMark] 레이저 조준기의 표시
 * @param {string} [options.led] 방아쇠 위의 작은 등
 * @param {boolean} [options.wires] 구리 전선을 늘어뜨릴지. 'copper' 표면이 있어야 한다
 * @param {string[]} [options.coat] 총 전체를 덮는 그림 한 장('coat' 표면)으로 칠할 부품 이름
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildKyubiParts({
  cover = 'body', frame = 'frame', stock = 'stock', pad = stock, rod = 'stock', grip = 'grip', magazine = 'magazine', block = 'block', housing = 'stock',
  band = 'accent', mark = 'accent', laser = 'frame', laserMark = 'accent', led = 'led', wires = false, coat = [], decals = [MAKER], extra = [],
} = {}) {
  const parts = [
    ['butt', stock, buildButt(), 0.4],
    ['pad', pad, buildPad(), 0.4],
    ['butt-base', pad === stock ? 'dark' : pad, buildButtBase(), 0.3],
    ['butt-dark', 'dark', buildButtDark(), 0.3],
    ['rod', rod, buildRod(), 0.3],
    ['rear', 'steel', buildRear(), 0.4],
    ['tube', 'frame', buildTube(), 0.4],
    ['lower-tube', 'dark', buildLowerTube(), 0.4],
    ['upper', 'steel', buildUpper(), 0.4],
    ['bright', 'bright', buildBright(), 0.25],
    ['window', 'dark', buildWindow(), 0.3],
    ['cover', cover, buildCover(), 0.3],
    ['cover-inside', cover, buildCoverInside(), 0.3],
    ['barrel', 'steel', buildBarrel(), 0.3],
    ['collars', 'bright', buildCollars(), 0.3],
    ['frame', frame, buildFrame(), 0.4],
    ['frame-dark', 'dark', buildFrameDark(), 0.3],
    ['frame-edge', 'edge', buildFrameEdge(), 0.3],
    ['catch', 'dark', buildCatch(), 0.2],
    ['led', led, buildLed(), 0.2],
    ['safety', 'bright', buildSafety(), 0.2],
    ['grip', grip, buildGrip(), 0.35],
    ['grip-cap', 'dark', buildGripCap(), 0.3],
    ['grip-mark', mark, buildGripMark(), 0.2],
    ['trigger', 'edge', buildTrigger(), 0.2],
    ['magazine', magazine, buildMagazine(), 0.4],
    ['blocks', block, buildBlocks(), 0.4],
    ['housing', housing, buildHousing(), 0.4],
    ['band', band, buildBand(), 0.3],
    ['sight', 'frame', buildSight(), 0.3],
    ['laser', laser, buildLaser(), 0.3],
    ['laser-mark', laserMark, buildLaserMark(), 0.2],
    ['lens', 'laser', buildLens(), 0.2],
    ...(wires ? [['wires', 'copper', buildWires(), 0.2]] : []),
    ...extra,
  ].map(([name, surface, pieces, tile]) => {
    const geometry = mergeGeometries(pieces.map((g) => finish(g, tile)));
    return coat.includes(name) ? { name, geometry: stretchCoat(geometry), material: { surface: 'coat' } } : { name, geometry, material: { surface } };
  });
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.18, strength: 1.6 });

  parts.push({ name: 'void', geometry: finish(plug(340, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => place(DECALS, ...item))).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeKyubi(outputPath) {
  const { decal, ...surfaces } = await buildKyubiTextures();
  await writeModel(outputPath, 'kyubi', buildKyubiParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/kyubi.glb');
  await writeKyubi(output);
  const { size } = await stat(output);
  console.log(`models/kyubi.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
