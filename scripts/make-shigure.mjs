// 아라사카 시구레 모델 만들기: 도형을 조립해 models/shigure.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:shigure 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildShigureTextures } from './shigure-textures.mjs';

// 그림(400x200)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
export const SCALE = 100;
export const X = (px) => (px - 203) / SCALE;
export const Y = (py) => (100 - py) / SCALE;
const BORE = 54; // 총열 중심의 높이(화소)
const TUBE = 50; // 강철 통 중심의 높이(화소)
const TUBE_RADIUS = 0.1;
const STOCK_HALF = 0.085;
const FRAME_HALF = 0.115;
const WELL_HALF = 0.132; // 탄창이 꽂히는 자리
const SHROUD_HALF = 0.142; // 앞덮개
const GRIP_HALF = 0.095;
const MAGAZINE_HALF = 0.09;
const FOREGRIP_HALF = 0.085;
export const BARREL_Y = Y(BORE);

const { slab, screw, box, ring, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();

/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.004) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);

/** 화소 범위의 네 꼭짓점 */
export const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];

/** 꺾은 선을 일정한 굵기(화소)의 윤곽으로 바꾼다 */
export function stroke(points, width) {
  const direction = ([ax, ay], [bx, by]) => {
    const length = Math.hypot(bx - ax, by - ay);
    return [(bx - ax) / length, (by - ay) / length];
  };
  const edge = (side) => points.map(([px, py], i) => {
    const before = direction(points[Math.max(0, i - 1)], points[Math.max(1, i)]);
    const after = direction(points[Math.min(points.length - 2, i)], points[Math.min(points.length - 1, i + 1)]);
    const [nx, ny] = [-(before[1] + after[1]) / 2, (before[0] + after[0]) / 2];
    const reach = (side * width) / 2 / (nx * nx + ny * ny); // 꺾인 곳도 굵기가 같게 한다
    return [px + nx * reach, py + ny * reach];
  });
  return [...edge(1), ...edge(-1).reverse()];
}

/** 꺾은 선을 매끄럽게 휘게 한다 */
export const bend = (points, count = 40) =>
  new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
    .getSpacedPoints(count).map(({ x, y }) => [x, y]);

/**
 * 앞에서 본 둥근 네모 단면을 앞뒤로 이어 만든 덩어리. 양 끝은 막혀 있다
 * @param {[number, number, number, number, number, number][]} stations
 *   뒤에서 앞으로 적은 [화소 x, 좌우 절반, 위 화소, 아래 화소, 위 모서리 반지름, 아래 모서리 반지름]
 * @param {[(px: number) => number, (py: number) => number]} [scale] 화소를 모델 좌표로 바꾸는 함수. 다른 총에서 쓸 때 넘긴다
 */
export function loft(stations, [toX, toY] = [X, Y]) {
  const rings = stations.map(([px, half, top, bottom, upper, lower]) => {
    const corner = (sz, sy, r) => Array.from({ length: 7 }, (_, i) => {
      const angle = (i / 6) * (Math.PI / 2);
      const [z, y] = sy > 0 ? [Math.sin(angle), Math.cos(angle)] : [Math.cos(angle), Math.sin(angle)];
      return new THREE.Vector3(toX(px), (sy > 0 ? toY(top) - r : toY(bottom) + r) + sy * r * y, sz * (half - r + r * z));
    });
    return [...corner(1, 1, upper), ...corner(1, -1, lower), ...corner(-1, -1, lower).reverse(), ...corner(-1, 1, upper).reverse()];
  });
  const count = rings[0].length;
  const triangles = [];
  for (let i = 0; i + 1 < rings.length; i += 1) {
    for (let k = 0; k < count; k += 1) {
      const [a, b, c, d] = [rings[i][k], rings[i][(k + 1) % count], rings[i + 1][k], rings[i + 1][(k + 1) % count]];
      triangles.push(a, b, c, b, d, c);
    }
  }
  const cap = (points, front) => {
    const center = points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(count);
    points.forEach((p, k) => {
      const next = points[(k + 1) % count];
      triangles.push(center, ...(front ? [p, next] : [next, p]));
    });
  };
  cap(rings[0], false);
  cap(rings.at(-1), true);
  // 크기가 없는 면은 법선을 구할 수 없으니 뺀다
  const solid = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = triangles.slice(i, i + 3);
    if (new THREE.Triangle(a, b, c).getArea() > 1e-9) solid.push(a, b, c);
  }
  return new THREE.BufferGeometry().setFromPoints(solid);
}

/** 개머리판: 어깨받이, 두 단으로 된 몸통, 아래를 받치는 버팀대 */
const buildStock = () => [
  slab([[41.5, 46], [43, 42.6], [45, 41.6], [50.5, 41.8], [54, 44.5], [55, 48], [55, 78], [57, 83], [55.5, 86.6], [43, 86.6], [41.8, 84]], 0.12, 0.03),
  slab(rect(53, 55, 157, 73.5), STOCK_HALF + 0.012, 0.018),
  slab(rect(54, 44, 97.5, 51), STOCK_HALF + 0.012, 0.018),
  slab(rect(96, 45.4, 157, 53.4), STOCK_HALF, 0.016),
  slab([[53, 68], [81, 72], [79, 73.5], [57, 86], [53, 86]], 0.055, 0.008, [[[57.4, 70.6], [57.4, 79], [59.4, 79.6], [68.2, 74.8], [66, 70.6]]]),
];

/** 개머리판의 골과 이음 고리 */
const buildStockDark = () => [
  box(54, 46, 156, 60, STOCK_HALF - 0.02, 0.004),
  box(161, 47, 173, 72.5, 0.098, 0.02),
  // 어깨받이에 덧댄 고무
  slab([[40, 47], [42.4, 43.6], [42.4, 85], [40, 83]], 0.108, 0.006),
];

/** 닳아서 밝아진 모서리와 잔 부품 */
const buildEdge = () => [
  ...plate(rect(53.5, 65, 154.5, 66.2), STOCK_HALF + 0.018),
  ...plate(stroke([[56.6, 80.3], [59.5, 80.4], [74.5, 71.6]], 1.1), 0.058, 0.012, 0.003),
  slab([[155.5, 50], [157.5, 46.5], [161, 46.5], [161, 73], [157.5, 73], [155.5, 70]], 0.108, 0.02),
  ...plate(rect(162, 50.6, 171.5, 51.7), 0.102),
  ...plate(rect(162.5, 64.6, 170.5, 65.8), 0.102),
  // 몸체 앞쪽 아래를 지나는 선
  ...plate(rect(276, 61.6, 300.4, 62.6), FRAME_HALF + 0.005),
  // 조정간과 방아쇠 뭉치의 옆판
  ...plate([[204, 67], [216.5, 74.4], [217.6, 78], [214.5, 79.6], [211.8, 78], [212.6, 75.6]], FRAME_HALF + 0.01),
  ...plate([[219.2, 79.2], [235.2, 79.2], [235.2, 81.4], [231, 81.4], [229, 82.8], [220.4, 82.8]], FRAME_HALF + 0.009),
  ...plate(rect(243.6, 77.8, 247.6, 78.7), FRAME_HALF + 0.004),
  ...sides((side) => [
    screw(255.2, 73, side * (WELL_HALF + 0.006), 0.037),
    screw(198.8, 77.6, side * (FRAME_HALF + 0.002), 0.008),
    screw(296, 66.4, side * (FRAME_HALF - 0.002), 0.012),
    screw(195.2, 60.4, side * (FRAME_HALF - 0.004), 0.013),
  ]),
];

/** 회색 몸체 */
const buildFrame = () => [
  slab([
    [172, 45.4], [199, 42.4], [199, 53], [204.4, 59.8], [301, 59.8], [301, 80.4], [294.5, 80.8], [290.4, 82.6], [288, 86], [287, 90.5],
    [262, 90.5], [252, 84.2], [217.4, 84.2], [214, 92], [210.6, 97], [206, 88], [190, 86], [189.8, 80.6], [187.6, 77.6], [184, 75.8], [172, 74.6],
  ], FRAME_HALF, 0.014),
  // 방아쇠울 앞의 작은 턱
  slab([[246, 82], [253, 82], [253.6, 88], [249.6, 87.6]], 0.06, 0.008),
];

/** 탄창이 꽂히는 자리 */
const buildWell = () => [
  slab([
    [257, 60.2], [269.4, 60.2], [272.6, 62], [275.4, 68], [280.4, 88.4], [287.2, 88.4], [287.2, 90], [256.4, 100], [254.6, 98.6], [250.6, 85.6], [252, 82.6], [257, 79],
  ], WELL_HALF, 0.014),
];

/** 방아쇠울: 가는 띠를 휘어 만든다 */
const buildGuard = () => [
  slab(stroke(bend([[207, 89.4], [212, 94.4], [217, 98.8], [220.4, 100.3], [230, 100.5], [237.4, 100.4], [241, 98.6], [243.4, 94.6], [248, 83.4]]), 2.1), 0.055, 0.008),
];

/** 윤이 나는 강철 통 */
const buildTube = () => [
  tube([[216, 0], [216, TUBE_RADIUS], [301.4, TUBE_RADIUS], [301.4, 0]], Y(TUBE)),
  // 뒤쪽의 각진 이음 덩어리
  slab([[199.4, 41.2], [204, 40.4], [217.4, 40.4], [217.4, 58.4], [206, 59.4], [199.4, 53]], FRAME_HALF - 0.008, 0.03),
];

/** 통을 조이는 띠와 탄피가 나오는 자리의 덮개 */
const buildCover = () => [
  ...[[233.8, 239.2], [294.2, 299]].map(([left, right]) =>
    tube([[left, 0.09], [left, 0.106], [left + 0.5, 0.11], [right - 0.5, 0.11], [right, 0.106], [right, 0.09]], Y(TUBE))),
  ...plate([[245.6, 46.4], [269, 46.4], [269, 54.2], [246.6, 54.2], [245.6, 53]], 0.119, 0.05, 0.008),
];

const buildDark = () => [
  // 몸체를 가로지르는 이음 선
  ...plate(stroke([[172.6, 65.6], [204.6, 65.6], [215.4, 72.1], [251, 72.1]], 1.2), FRAME_HALF + 0.0015, 0.012, 0.001),
  ...plate(rect(277.6, 69.6, 300.6, 71.4), FRAME_HALF + 0.0015, 0.012, 0.001),
  // 방아쇠 뭉치 위의 틈과 몸체 아랫단
  ...plate(rect(218.6, 77.8, 235.8, 79.4), FRAME_HALF + 0.003, 0.012, 0.001),
  ...plate([[190.4, 81], [218.4, 81], [218.4, 84], [190.8, 84]], FRAME_HALF + 0.002, 0.012, 0.001),
  ...plate([[205.6, 68.6], [213.4, 75], [211.6, 77.4], [207, 71.6]], FRAME_HALF + 0.004, 0.012, 0.001),
  // 통과 몸체 사이의 그늘
  slab(rect(217, 55, 301.2, 61), 0.088, 0.004),
  // 탄피가 나오는 자리의 위쪽 틈
  ...plate(rect(245, 45, 269.6, 46.6), 0.113, 0.04, 0.003),
  // 장전 손잡이가 지나는 육각 자리
  ...plate([[285, 45.4], [290, 45.4], [292.2, 50.6], [290.6, 56.8], [288.6, 58], [285.6, 57], [283, 51]], 0.114, 0.04, 0.006),
  ...sides((side) => [
    ring(255.2, 73, side * (WELL_HALF + 0.002), 0.042, 0.007),
    ring(195.2, 60.4, side * FRAME_HALF, 0.018, 0.004),
    ring(296, 66.4, side * FRAME_HALF, 0.018, 0.004),
    screw(265, 49.2, side * 0.12, 0.014),
    // 손잡이와 앞손잡이의 나사 자리
    screw(193, 95.4, side * (GRIP_HALF - 0.004), 0.027), screw(189.4, 117.6, side * (GRIP_HALF - 0.004), 0.025),
    screw(329.8, 90, side * (FOREGRIP_HALF + 0.002), 0.027),
    // 띠를 조이는 나사 사이의 틈
    ...[236.5, 296.6].map((px) => screw(px, 51.4, side * 0.103, 0.017)),
  ]),
];

const buildBright = () => [
  ...sides((side) => [
    ...[[235.4, 54.6], [238, 54.6], [236.7, 57], [295.4, 54.6], [298, 54.6], [296.7, 57]].map(([px, py]) =>
      screw(px, py, side * (py > 56 ? 0.082 : 0.098), 0.0095)),
    screw(265, 50.4, side * 0.122, 0.009),
    ring(193, 95.4, side * (GRIP_HALF + 0.002), 0.027, 0.0035), ring(189.4, 117.6, side * (GRIP_HALF + 0.002), 0.025, 0.0035),
    ring(329.8, 90, side * (FOREGRIP_HALF + 0.007), 0.028, 0.0035),
    screw(193, 95.4, side * (GRIP_HALF - 0.002), 0.011), screw(189.4, 117.6, side * (GRIP_HALF - 0.002), 0.01),
    screw(329.8, 90, side * (FOREGRIP_HALF + 0.004), 0.011),
    // 앞덮개의 나사
    screw(314, 51.2, side * SHROUD_HALF, 0.014),
    ...[326, 344.2].map((px) => screw(px, 62.1, side * SHROUD_HALF, 0.011)),
  ]),
  // 앞덮개의 골 아래 모서리
  ...plate(rect(307, 46.6, 341.6, 47.2), SHROUD_HALF + 0.001, 0.02, 0.001),
  // 탄창 입구의 밝은 테
  ...plate(stroke([[257.6, 101.2], [286.6, 91.6]], 1), MAGAZINE_HALF + 0.016),
  ...plate([[282.8, 100], [283.6, 97.6], [286, 95.8], [288.4, 96], [291.4, 99.6]], MAGAZINE_HALF + 0.004),
  ...plate(stroke([[280, 172.9], [302.6, 166]], 0.9), MAGAZINE_HALF + 0.013),
  ...plate(stroke([[171.6, 121.4], [193.8, 133.2]], 0.9), GRIP_HALF + 0.004),
];

/** 위를 지나는 긴 막대 */
const buildRail = () => [
  slab([[208, 36], [208.8, 35], [300.6, 35], [300.6, 37.8], [208, 37.8]], 0.052, 0.006),
  slab(rect(302, 35, 359.6, 37.8), 0.052, 0.006),
  slab(rect(208.6, 38.8, 359.6, 41.6), 0.056, 0.004),
  slab(rect(209.4, 37, 359, 40), 0.036, 0.002),
];
const buildRailLine = () => [slab(rect(209, 37.8, 359.4, 39), 0.046, 0.003)];

/** 가늠자와 가늠쇠 */
const buildSights = () => [
  slab([[215.4, 33.6], [217, 32.4], [232.6, 32.4], [232.6, 35.4], [215.8, 35.4]], 0.046, 0.006),
  ...sides((side) => [slab([[217, 33], [227.6, 26.8], [230.4, 25.9], [232.2, 27], [232.5, 33]], 0.013, 0.004).translate(0, 0, side * 0.032)]),
  slab([[344.8, 35.4], [347, 33], [359.4, 33], [359.6, 35.4]], 0.046, 0.006),
  ...sides((side) => [slab([[346, 34], [350.4, 29.6], [354.6, 27.2], [358.4, 27], [359.4, 34]], 0.013, 0.004).translate(0, 0, side * 0.032)]),
  slab([[354, 34], [355.4, 28.4], [357, 28.4], [358, 34]], 0.007, 0.002),
];

/** 앞덮개: 옆으로 뚫린 틈 두 개를 남기려고 위아래로 나눠 쌓고, 총구 쪽은 나팔처럼 벌린다 */
function buildShroud() {
  const [h, seam] = [SHROUD_HALF, 0.0005];
  const filler = (left, right) => loft([[left, h, 61.2, 63, seam, seam], [right, h, 61.2, 63, seam, seam]]);
  return [
    loft([[301.6, h - 0.012, 41, 61.2, 0.07, seam], [303, h, 40, 61.2, 0.075, seam], [345, h, 40, 61.2, 0.075, seam]]),
    loft([[301.6, h - 0.012, 63, 79.6, seam, 0.05], [303, h, 63, 80.4, seam, 0.055], [330, h, 63, 79.2, seam, 0.055], [345, h, 63, 79.4, seam, 0.055]]),
    filler(303, 314), filler(323.4, 333), filler(341.6, 345),
    // 나팔 모양 앞머리. 끝에서 안으로 접혀 들어가 움푹한 총구가 된다
    loft([
      [345, h, 40, 79.4, 0.075, 0.055], [350, h + 0.005, 40, 80.6, 0.07, 0.055], [354, h + 0.014, 40.2, 83, 0.065, 0.055],
      [357.4, h + 0.024, 40.4, 84.8, 0.06, 0.055], [360, h + 0.03, 41.4, 84.2, 0.055, 0.05], [361, h + 0.022, 42.8, 82.4, 0.05, 0.046],
      [360.6, h + 0.004, 44.6, 80.6, 0.045, 0.04], [357, h - 0.012, 45.4, 78.6, 0.04, 0.035], [349, h - 0.022, 46, 76.6, 0.036, 0.03],
    ]),
  ];
}

/** 앞덮개에 파인 골과 총구 안쪽의 바람구멍 */
const buildShroudDark = () => [
  ...plate([[307, 45.2], [342.4, 45.2], [344.4, 47.2], [343, 47.6], [341.6, 46.4], [307, 46.4]], SHROUD_HALF, 0.03, 0.002),
  ...[66, 69.4, 72.8].map((py) => box(349.4, py, 351, py + 1.6, 0.085, 0.004)),
];

/** 총구 */
const buildBarrel = () => [
  pipe(349.2, 358.6, 0.062, 0.036, BARREL_Y),
  tube([[349.2, 0.06], [349.2, 0.074], [352.4, 0.074], [353, 0.068], [353, 0.06]], BARREL_Y),
];

/** 앞손잡이 */
const buildForegrip = () => [
  slab([[319.2, 90.6], [322, 83], [322, 79], [326.4, 73.6], [331.4, 73.6], [335, 79], [335, 83], [338, 90.6], [338, 123], [336.4, 125], [320.8, 125], [319.2, 123]],
    FOREGRIP_HALF, 0.024),
  // 가운데의 잔 홈
  ...Array.from({ length: 11 }, (_, i) => plate(rect(326.4, 96 + i * 2.3, 332.8, 97.2 + i * 2.3), FOREGRIP_HALF + 0.005, 0.016, 0.003)).flat(),
];

const buildGrip = () => [
  slab(smoothOutline([
    [190, 85.4], [197, 84.6], [203.6, 85], [207.4, 88], [210.2, 91.4], [210, 97], [208.8, 103], [205, 107.4], [205.2, 111], [203.6, 116], [199.6, 122], [196, 127.8], [194.8, 133.4],
    [188, 130.4], [180, 126], [171.4, 121.4], [175, 111.8], [180.4, 100.6], [186.4, 88.6],
  ], 120), GRIP_HALF, 0.034),
];
const buildGripCap = () => [
  slab([[170.4, 121], [194.8, 134], [194.4, 136.2], [192.8, 137.6], [190.4, 137.2], [169.6, 125], [169.4, 123]], GRIP_HALF - 0.004, 0.014),
];

/** 비스듬히 꽂힌 긴 탄창 */
const buildMagazine = () => [
  slab([[258, 99], [286.6, 90], [289, 95.4], [292.4, 100], [311.4, 160.4], [303, 165], [279.4, 172]], MAGAZINE_HALF, 0.026),
  slab(stroke([[258.4, 102.4], [287, 93]], 2.4), MAGAZINE_HALF + 0.012, 0.006),
];
/** 탄창 뒤쪽의 검은 등과 밑판 */
const buildMagazineDark = () => [
  slab([[257.4, 103], [264.4, 100.8], [285.4, 168], [278.6, 171]], MAGAZINE_HALF - 0.016, 0.012),
  slab([[278, 171], [279.6, 171.6], [303, 164.6], [311.6, 159.6], [312, 162.6], [309, 166.4], [281.2, 175], [279.4, 174.4]], MAGAZINE_HALF + 0.008, 0.012),
];

const buildTrigger = () => [
  trigger([[222.6, 82, 5.4], [221.8, 87, 5.2], [222.6, 91.4, 4.6], [224.6, 95, 3.8], [227, 97.4, 2.2]], 0.036),
];

/**
 * 변형 모델은 바꿀 표면 이름과 덧붙일 부품만 넘긴다
 * @param {object} [options]
 * @param {string} [options.stock] 개머리판
 * @param {string} [options.frame] 가운데 몸체
 * @param {string} [options.well] 탄창이 꽂히는 자리 (생략하면 frame)
 * @param {string} [options.shroud] 앞덮개
 * @param {string} [options.steel] 윤이 나는 통과 가늠자
 * @param {string} [options.cover] 통을 조이는 띠와 덮개
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.foregrip] 앞손잡이 (생략하면 frame)
 * @param {string} [options.magazine] 탄창
 * @param {string} [options.edge] 밝은 회색 모서리
 * @param {string} [options.bright] 나사와 은빛 테
 * @param {string} [options.dark] 검은 부품
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildShigureParts({
  stock = 'stock', frame = 'frame', well = frame, shroud = 'shroud', steel = 'steel', cover = 'edge', grip = 'grip', foregrip = frame,
  magazine = 'magazine', edge = 'edge', bright = 'bright', dark = 'dark', extra = [],
} = {}) {
  const parts = [
    ['stock', stock, buildStock(), 1],
    ['stock-dark', dark, buildStockDark(), 0.6],
    ['edge', edge, buildEdge(), 0.6],
    ['frame', frame, buildFrame(), 1],
    ['well', well, buildWell(), 1],
    ['guard', frame, buildGuard(), 0.6],
    ['tube', steel, buildTube(), 1],
    ['cover', cover, buildCover(), 0.6],
    ['dark', dark, buildDark(), 0.6],
    ['bright', bright, buildBright(), 0.4],
    ['rail', dark, buildRail(), 0.6],
    ['rail-line', edge, buildRailLine(), 0.6],
    ['sights', steel, buildSights(), 0.6],
    ['shroud', shroud, buildShroud(), 1],
    ['shroud-dark', dark, buildShroudDark(), 0.6],
    ['barrel', edge, buildBarrel(), 0.6],
    ['foregrip', foregrip, buildForegrip(), 0.8],
    ['grip', grip, buildGrip(), 0.8],
    ['grip-cap', dark, buildGripCap(), 0.6],
    ['magazine', magazine, buildMagazine(), 1],
    ['magazine-dark', dark, buildMagazineDark(), 0.6],
    ['trigger', edge, buildTrigger(), 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.2, strength: 1.7 });
  parts.push({ name: 'void', geometry: finish(plug(350, 0.037, BARREL_Y), 1), material: { surface: 'void' } });
  return parts;
}

export async function writeShigure(outputPath) {
  await writeModel(outputPath, 'shigure', buildShigureParts(), await buildShigureTextures());
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/shigure.glb');
  await writeShigure(output);
  const { size } = await stat(output);
  console.log(`models/shigure.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
