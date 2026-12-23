// 버짓 암즈 기요틴 모델 만들기: 도형을 조립해 models/guillotine.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:guillotine 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildGuillotineTextures, DECALS } from './guillotine-textures.mjs';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
export const SCALE = 100;
const X = (px) => (px - 192) / SCALE;
const Y = (py) => (96 - py) / SCALE;
const BORE = 48.2; // 총열 중심의 높이(화소)
const SEAM = 47.6; // 몸통 위아래 덮개가 만나는 높이(화소)
const RECEIVER_HALF = 0.122;
const BODY_HALF = 0.126;
export const LOOP_HALF = 0.09; // 손잡이 고리
const PANEL_HALF = 0.108; // 손잡이에 덧댄 고무
export const HANDLE_HALF = 0.095; // 위쪽 손잡이
export const [HANDLE_TOP, HANDLE_BEVEL] = [17, 0.07];
const NOSE_HALF = 0.1; // 총구를 감싸는 앞부분
const FOREGRIP_HALF = 0.08;
const SLEEVE_HALF = 0.09; // 탄창 덮개
const BASE_HALF = 0.07; // 탄창 아랫부분
export const BARREL_Y = Y(BORE);

export const shapes = createShapes(X, Y);
const { screw, box, ring, tube, rail, pipe, plug, place } = shapes;
/** 구멍은 윤곽과 반대 방향으로 돌아야 모서리가 바깥으로 깎인다 */
const slab = (outline, halfDepth, bevel, holes = []) => shapes.slab(outline, halfDepth, bevel, holes.map((hole) => [...hole].reverse()));
const sides = (make) => both((side) => make(side)).flat();

/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
export const plate = (outline, z, thickness = 0.02, bevel = 0.004) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);

/** 화소 범위의 네 꼭짓점 */
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];

/** 두 점을 잇는 가는 띠의 네 꼭짓점 */
function strip([ax, ay], [bx, by], width) {
  const reach = width / 2 / Math.hypot(bx - ax, by - ay);
  const [nx, ny] = [(ay - by) * reach, (bx - ax) * reach];
  return [[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]];
}

/**
 * 둥글게 깎은 모서리 위에 면을 따라 기울여 박은 나사
 * @param {[number, number]} toward 가까운 가장자리 쪽 방향 [앞, 위]
 * @param {number} depth 가장자리로부터 들어간 거리(화소)
 */
function bevelScrew([px, py], [forward, up], depth, half, bevel, radius) {
  const tilt = Math.asin(Math.max(0, bevel - depth / SCALE) / bevel);
  const z = half - bevel + bevel * Math.cos(tilt);
  return both((side) => new THREE.CylinderGeometry(radius, radius, 0.012, 20).rotateX(Math.PI / 2)
    .rotateX(-side * up * tilt).rotateY(side * forward * tilt).translate(X(px), Y(py), side * z));
}

/**
 * 뒤쪽 통: 둥근 단면을 앞뒤로 이어 만든다. 위아래 덮개가 만나는 곳에 골이 있다
 * @param {[number, number, number, number][]} stations 뒤에서 앞으로 적은 [화소 x, 좌우 절반, 위 화소, 아래 화소]
 */
function barrelShell(stations) {
  const angles = Array.from({ length: 13 }, (_, i) => (i / 12) * (Math.PI / 2));
  // [좌우 비율, 골에서 위(+) 아래(-) 끝까지의 비율]
  const profile = [
    ...angles.slice(0, -1).map((a) => [Math.sin(a) ** 0.62, Math.cos(a) ** 0.62]),
    [1, 0.05], [0.93, 0.04], [0.93, 0], [1.03, -0.01],
    ...angles.slice(1).map((a) => [1.03 * Math.cos(a) ** 0.72, -(Math.sin(a) ** 0.72)]),
  ];
  const loop = [...profile, ...profile.slice(1, -1).reverse().map(([z, t]) => [-z, t])];
  const rings = stations.map(([px, half, top, bottom]) => loop.map(([z, t]) =>
    new THREE.Vector3(X(px), Y(SEAM - t * (t > 0 ? SEAM - top : bottom - SEAM)), z * half)));
  const triangles = [];
  for (let i = 0; i + 1 < rings.length; i += 1) {
    loop.forEach((_, k) => {
      const next = (k + 1) % loop.length;
      triangles.push(rings[i][k], rings[i][next], rings[i + 1][k], rings[i][next], rings[i + 1][next], rings[i + 1][k]);
    });
  }
  for (const [points, front] of [[rings[0], false], [rings.at(-1), true]]) {
    const center = new THREE.Vector3(points[0].x, Y(SEAM), 0);
    points.forEach((p, k) => {
      const next = points[(k + 1) % points.length];
      triangles.push(center, ...(front ? [p, next] : [next, p]));
    });
  }
  return new THREE.BufferGeometry().setFromPoints(triangles);
}

/** 두 점 사이의 둥근 단면을 감싸는 얇은 띠. radius 는 단면 모서리의 둥글기, width 는 띠의 폭(화소) */
export function band([ax, ay], [bx, by], half, radius, width = 0.9, lift = 0.0025) {
  const [w, h, r] = [Math.hypot(bx - ax, by - ay) / SCALE / 2 + lift, half + lift, radius + lift];
  const shape = new THREE.Shape();
  for (const [sx, sy, start] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    shape.absarc(sx * (w - r), sy * (h - r), r, (start * Math.PI) / 2, ((start + 1) * Math.PI) / 2, false);
  }
  return new THREE.ExtrudeGeometry(shape, { depth: width / SCALE, bevelEnabled: false, curveSegments: 8 })
    .translate(0, 0, -width / SCALE / 2).rotateX(Math.PI / 2).rotateZ(Math.atan2(ay - by, bx - ax)).translate(X((ax + bx) / 2), Y((ay + by) / 2), 0);
}

/** 굵기가 일정한 철사 */
function wire(points, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map(([px, py, z]) => new THREE.Vector3(X(px), Y(py), z)), false, 'centripetal');
  return new THREE.TubeGeometry(curve, 72, radius, 12);
}

const buildRear = () => [
  barrelShell([[77.6, 0.075, 42.4, 57], [78.6, 0.096, 40, 60], [81, 0.11, 38, 62], [86, 0.118, 36.6, 63], [155, 0.118, 36.6, 63],
    [158.6, 0.122, 36.2, 64], [168.8, 0.122, 36.2, 64]]),
  // 아래쪽의 작은 턱
  slab([[79.2, 60], [96, 61], [90, 64], [85, 66.6], [79.8, 66.8]], 0.04, 0.012),
];

/** 위쪽 손잡이와 총구를 감싸는 앞부분 */
const buildHandle = () => [
  slab([
    [216.6, HANDLE_TOP], [292, HANDLE_TOP], [296, 17.7], [300, 19.4], [303.6, 22.2], [306.6, 25.8], [308.6, 30], [309.8, 35], [310.6, 44], [290.4, 44],
    [290.4, 39], [289.4, 35.4], [287, 32.8], [283.6, 31.6], [275, 31.6], [270.6, 33], [264.4, 36.2], [216.6, 36.2],
  ], HANDLE_HALF, HANDLE_BEVEL),
  rail([[NOSE_HALF - 0.03, 39], [NOSE_HALF, 42], [NOSE_HALF, 53], [NOSE_HALF - 0.02, 56], [0.02 - NOSE_HALF, 56], [-NOSE_HALF, 53], [-NOSE_HALF, 42], [0.03 - NOSE_HALF, 39]],
    290.6, 311.4, 0.012, [[BORE, 0.05]]),
  // 손잡이 아래의 걸쇠
  slab([[264.6, 36.4], [273, 32.6], [274, 34.8], [270, 37], [267.4, 38.6]], 0.035, 0.008),
];

/** 위 덮개, 가운데 몸체, 앞쪽의 아래 덩어리 */
const buildBody = () => [
  slab([[170, 35.6], [189.6, 35.6], [193, 37.4], [211.6, 37.4], [214.6, 42.2], [218.6, 47.2], [170, 47.2]], RECEIVER_HALF, 0.028),
  slab([[194, 38], [195, 33.4], [196, 33], [211.6, 33], [212, 38]], 0.062, 0.008),
  slab([
    [170, 48], [218.6, 48], [221, 50], [224.6, 51.2], [296, 51.2], [300, 54], [311.6, 54], [311.8, 56.4], [310.6, 59.4], [308.6, 62.8], [306.4, 66.8], [303.6, 70.4],
    [288, 71.6], [285.6, 68.6], [282.4, 66.4], [278.6, 65.3], [274.4, 65.5], [270.6, 67], [267.6, 69.4], [265.6, 72.6], [264.6, 76.4], [264.6, 80.4],
    [243, 87.6], [239.6, 84.4], [234, 74], [229.4, 70], [222, 69.4], [217.6, 66.6], [187, 66.6], [184.6, 65], [181, 63.8], [170, 63.8],
  ], BODY_HALF, 0.034),
];

/** 방아쇠와 손을 한 번에 감싸는 고리 */
const buildLoop = () => [
  slab([
    [186, 58], [240, 58], [239.4, 82], [236.2, 87], [232, 97], [227.4, 109], [222.8, 120.6], [220.4, 124.6], [216.8, 127.8], [212.4, 129.6], [208, 129.7], [203.4, 128.6],
    [180.6, 118.6], [176.6, 115.6], [173.8, 111.6], [172.4, 107], [173, 101], [186, 70.4],
  ], LOOP_HALF, 0.036, [smoothOutline([
    [205.2, 77], [206, 72.8], [208.8, 69.4], [213, 68.2], [218, 69], [221.4, 71], [226, 71.9], [229, 74.2], [229.3, 77.8], [227, 81.6], [223.8, 84.2], [222.2, 87.4], [219.8, 95.4],
    [217.4, 99.8], [218.4, 103], [217.6, 107], [213.6, 116.8], [210.6, 119.5], [207, 118.9], [191.6, 110.8], [189.9, 107.8], [196.4, 90.6], [199.4, 86.6], [203.6, 84],
  ], 130)]),
  // 방아쇠와 손 사이를 가르는 가로대
  box(200.6, 82, 227.4, 84.7, 0.068, 0.012),
];

const buildForegrip = () => [
  slab([
    [288, 62], [303, 62], [302.4, 73], [302.2, 76.4], [302.8, 80.4], [302.4, 86], [301.4, 90], [301.6, 94], [302.8, 97.2], [302.4, 100.4], [300.4, 102.4],
    [291.4, 102.6], [288.6, 101.4], [286.9, 98], [285.6, 91], [284.2, 85.4], [284.6, 81.4], [286.2, 77], [287.2, 72],
  ], FOREGRIP_HALF, 0.036),
];

const buildPanel = () => [
  slab([
    [185, 71.2], [196.4, 76.2], [197.8, 78.4], [197.4, 83], [190, 101], [188.2, 103.2], [182.4, 103], [177.6, 105.6], [174.6, 105.2], [171.6, 102.6], [171.2, 99.6], [175, 90],
  ], PANEL_HALF, 0.026),
];

const buildMagazine = () => [
  slab([[243.4, 88.4], [265, 81.6], [267.4, 86], [276, 114], [283.6, 139.4], [277, 141.4], [269, 143.4], [263, 147.6], [256, 131.6], [250, 111]], SLEEVE_HALF, 0.022),
  slab([[260, 138], [282, 134], [284.8, 149.4], [266.4, 155]], SLEEVE_HALF - 0.014, 0.012),
  // 위쪽의 비스듬한 면
  ...plate([[246.4, 89.2], [264, 83.8], [266.6, 91], [262.6, 96.6], [255.4, 99], [249.6, 97.4]], SLEEVE_HALF + 0.006, 0.03, 0.006),
];

const buildMagazineBase = () => [
  slab([[264.6, 150], [284, 145], [291, 167.8], [271, 174]], BASE_HALF, 0.014),
  ...plate([[269.6, 146.4], [278, 143.6], [280.4, 151.4], [272, 154]], SLEEVE_HALF - 0.01, 0.03, 0.003),
  ...plate([[273.6, 160.6], [282.6, 157.8], [285, 166], [276, 168.8]], BASE_HALF + 0.004, 0.02, 0.003),
];

/** 어깨에 대는 접이식 철사 개머리판의 이음새 */
const buildHinge = () => [
  slab([[70.8, 43.6], [73, 41.6], [80, 41.4], [80, 57.6], [76.4, 60.6], [70.8, 60.4]], 0.072, 0.014),
  slab([[73.8, 58], [76, 58], [77.6, 74], [79, 81.6], [76.4, 81.8], [75, 76]], 0.04, 0.006),
];
const buildWire = () => {
  const path = [[71.9, 58], [71.9, 70], [72, 77.6], [73.4, 80.8], [77, 82.9], [81.6, 82.8], [88, 81], [96, 78.9], [104, 77.9], [111, 77.9]];
  // 두 가닥이 끝에서 만난다
  const leg = (side) => path.map(([px, py]) => [px, py, side * 0.054]);
  return [wire([...leg(1), [113.4, 78, 0.044], [114.2, 78, 0.02], [114.2, 78, -0.02], [113.4, 78, -0.044], ...leg(-1).reverse()], 0.0135)];
};

/** 위로 드러난 강철 틀 */
const buildSteel = () => [
  slab([[210, 38.4], [223.8, 38.4], [223.8, 53], [210, 53]], 0.092, 0.01),
  slab([[223, 39.6], [255.8, 39.6], [255.8, 53], [223, 53]], 0.085, 0.003, [[[229.2, 41], [248, 41], [248, 50.6], [229.2, 50.6]]]),
];
/** 총열과 그 위의 밀대 */
const buildRods = () => [
  tube([[224, 0], [224, 0.034], [292, 0.034], [292, 0]], BARREL_Y),
  ...sides((side) => [
    tube([[250, 0], [250, 0.011], [292, 0.011], [292, 0]], Y(42.2), side * 0.036),
    tube([[284, 0], [284, 0.017], [288.4, 0.017], [288.4, 0]], Y(42.2), side * 0.036),
  ]),
];
const buildBright = () => [
  pipe(303, 313.4, 0.042, 0.026, BARREL_Y),
  // 탄창 바닥의 닳은 테와 표시
  slab(strip([271, 174], [292.2, 167.6], 1.1), BASE_HALF + 0.012, 0.004),
  ...plate(strip([274, 159], [281.4, 156.6], 0.9), BASE_HALF + 0.008, 0.02, 0.002),
  ...plate(rect(200, 53.2, 208.4, 54.6), BODY_HALF + 0.006, 0.03, 0.003),
  ...sides((side) => [
    ring(189.4, 80, side * PANEL_HALF, 0.02, 0.0035), ring(180, 100.4, side * PANEL_HALF, 0.016, 0.003),
    screw(203.7, 61.6, side * BODY_HALF, 0.015), screw(212.4, 61.6, side * BODY_HALF, 0.01),
    screw(292.2, 78.6, side * FOREGRIP_HALF, 0.01),
  ]),
];

const buildDark = () => [
  // 통과 몸체 사이의 이음새
  tube([[168, 0], [168, 0.108], [171, 0.108], [171, 0]], Y(50)),
  ...plate(rect(168.8, 41, 169.9, 56.4), RECEIVER_HALF + 0.001, 0.03, 0.001),
  ...[42.6, 45.4, 50.6, 53.4, 56.2].flatMap((py) => plate([[163.6, py], [168.4, py - 0.7], [168.4, py + 0.5], [164.4, py + 0.8]], RECEIVER_HALF + 0.002, 0.03, 0.001)),
  slab([[172, 45.6], [216, 45.6], [218, 50], [172, 50]], RECEIVER_HALF - 0.02, 0.002),
  // 위쪽 손잡이의 뒤 덮개
  slab([[212.4, 23], [214, 19.4], [217, 16.5], [221.6, 16.4], [221, 24], [219.4, 27], [218.4, 37], [213, 37], [212.4, 36]], HANDLE_HALF + 0.003, 0.05),
  // 강철 틀의 창 안쪽
  box(228, 40.2, 249, 46, 0.062, 0.004),
  box(255, 42, 291, 46, 0.026, 0.004),
  // 총열을 잡는 단추와 조정간
  ...plate(rect(200.2, 44.6, 208, 52.8), BODY_HALF + 0.012, 0.04, 0.006),
  ...plate([[222.8, 62.6], [233.8, 58.6], [235.6, 63.2], [225, 67]], BODY_HALF + 0.012, 0.04, 0.006),
  ...plate(rect(291.8, 55.6, 298, 56.6), BODY_HALF + 0.001, 0.03, 0.001),
  slab([[243.6, 86.4], [264.6, 79.4], [265, 82], [244, 88.8]], SLEEVE_HALF - 0.01, 0.003), // 탄창 입구의 그늘
  ...sides((side) => [
    screw(87.6, 44.2, side * 0.112, 0.018), 
    screw(181, 54.6, side * BODY_HALF, 0.02), ring(203.7, 61.6, side * BODY_HALF, 0.02, 0.005), ring(212.4, 61.6, side * BODY_HALF, 0.014, 0.004),
    screw(303, 60.4, side * BODY_HALF, 0.034), ring(292.2, 78.6, side * FOREGRIP_HALF, 0.017, 0.006),
    screw(191.4, 114.8, side * LOOP_HALF, 0.015),
  ]),
  ...[245, 281].flatMap((px) => bevelScrew([px, 19.9], [0, 1], 19.9 - HANDLE_TOP, HANDLE_HALF, HANDLE_BEVEL, 0.016)),
  ...bevelScrew([230.8, 32.8], [0, -1], 3.4, HANDLE_HALF, HANDLE_BEVEL, 0.013),
  ...bevelScrew([306.2, 34], [1, 0], 3.4, HANDLE_HALF, HANDLE_BEVEL, 0.013),
  ...bevelScrew([152.8, 41], [0, 1], 3.6, 0.116, 0.07, 0.017),
];

/** 가볍게 구멍을 낸 방아쇠 */
const buildTrigger = () => {
  const hole = (px, py, r) => Array.from({ length: 18 }, (_, i) => [px + r * Math.cos((i / 9) * Math.PI), py + r * Math.sin((i / 9) * Math.PI)]);
  return [slab(smoothOutline([
    [208.6, 65], [216.6, 65], [216.4, 68.6], [214.8, 71.6], [214.3, 75], [214.6, 78.4], [215.2, 80.8], [213.4, 81.5], [210.4, 80.9], [208.4, 78], [207.7, 74], [208, 69.6],
  ], 60), 0.036, 0.009, [hole(211.2, 74.8, 1.35), hole(211.6, 78.5, 0.95)])];
};

/**
 * 변형 모델은 바꿀 표면 이름과 덧붙일 부품만 넘긴다
 * @param {object} [options]
 * @param {string} [options.shell] 플라스틱 껍데기 전체
 * @param {string} [options.magazine] 탄창 덮개 (생략하면 shell)
 * @param {string} [options.grip] 손잡이에 덧댄 고무
 * @param {string} [options.steel] 위로 드러난 강철 틀
 * @param {string} [options.bright] 총구, 철사, 나사
 * @param {string} [options.rods] 총열과 밀대
 * @param {string} [options.dark] 검은 부품
 * @param {string} [options.base] 탄창 아랫부분
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildGuillotineParts({
  shell = 'shell', magazine = shell, grip = 'grip', steel = 'steel', bright = 'bright', rods = 'rods', dark = 'dark', base = 'base', extra = [],
} = {}) {
  const parts = [
    ['rear', shell, buildRear(), 1],
    ['handle', shell, buildHandle(), 1],
    ['body', shell, buildBody(), 1],
    ['loop', shell, buildLoop(), 1],
    ['foregrip', shell, buildForegrip(), 1],
    ['panel', grip, buildPanel(), 0.6],
    ['magazine', magazine, buildMagazine(), 1],
    ['magazine-base', base, buildMagazineBase(), 0.6],
    ['hinge', dark, buildHinge(), 0.6],
    ['wire', bright, buildWire(), 0.4],
    ['steel', steel, buildSteel(), 0.6],
    ['rods', rods, buildRods(), 0.6],
    ['bright', bright, buildBright(), 0.4],
    ['dark', dark, buildDark(), 0.6],
    ['trigger', dark, buildTrigger(), 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.2, strength: 1.7 });
  // 딱지와 구멍 속은 그림자 계산에 넣지 않는다
  parts.push({
    name: 'label', geometry: mergeGeometries(place(DECALS, 'label', 0.062, 0.318, 265.2, 118.2, SLEEVE_HALF + 0.0015, -0.275).map((g) => g.toNonIndexed())), material: { surface: 'decal' },
  });
  parts.push({ name: 'void', geometry: finish(plug(304, 0.027, BARREL_Y), 1), material: { surface: 'void' } });
  return parts;
}

export async function writeGuillotine(outputPath) {
  const { decal, ...surfaces } = await buildGuillotineTextures();
  await writeModel(outputPath, 'guillotine', buildGuillotineParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/guillotine.glb');
  await writeGuillotine(output);
  const { size } = await stat(output);
  console.log(`models/guillotine.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
