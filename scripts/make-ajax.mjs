// 밀리테크 M251S 아약스 모델 만들기: 도형을 조립해 models/ajax.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:ajax 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildAjaxTextures, DECALS } from './ajax-textures.mjs';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (90 - py) / SCALE;
const BARREL_PX = 65;
export const BARREL_Y = Y(BARREL_PX);
const BORE = 0.034;
const LOWER = 0.088; // 아래 몸체 두께의 절반
const PANEL = 0.106; // 몸체 옆면의 도드라진 판
const UPPER = 0.098;
const GUARD = 0.116; // 앞덮개
const TOP = 0.056; // 위쪽 긴 막대
const MAGAZINE = 0.062;

const { slab, screw, box, rail, ring, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
/** 오른쪽 절반의 단면 [z, 화소 y] 을 좌우로 펼친다 */
const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.003) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);
/** 화면에서 시계 방향으로 도는 원호의 점들 */
const arc = (cx, cy, radius, from, to) => Array.from({ length: 17 }, (_, i) => {
  const angle = from + ((to - from) * i) / 16;
  return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
});
/** 화소 높이에 따라 좌우 두께를 줄여 옆면을 기울인다 */
function lean(g, ratio) {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setZ(i, p.getZ(i) * ratio(90 - p.getY(i) * SCALE));
  return g;
}

/** 어깨받이 */
const buildButt = () => [
  slab([[39, 52.6], [60, 52.6], [60, 60.4], [58.4, 63], [53, 78.6], [51.4, 80.4], [38, 80.4], [38, 52.6]], 0.084, 0.014),
  // 뺨이 닿는 지붕: 위로 갈수록 좁아진다
  lean(slab([[39, 45.6], [42.4, 44.4], [66, 44.4], [66.8, 45.8], [59.4, 52.8], [39, 52.8]], 0.1, 0.01), (py) => 0.5 + 0.5 * ((py - 44.4) / 8.4)),
  ...plate([[39, 60.6], [46.4, 60.6], [46.4, 72], [45, 78], [39, 78]], 0.092),
];
const buildPad = () => [
  slab([[32, 47.6], [33.4, 46.8], [39.6, 45.6], [39.6, 80.2], [35.6, 80], [34.2, 78], [35.2, 70], [35.2, 60], [33.8, 54], [32, 50.4]], 0.096, 0.02),
];

/** 어깨받이를 잇는 가는 막대. 위에 턱이 셋 있다 */
const buildStockBar = () => [
  slab(rect(56, 55, 110, 60.4), 0.036, 0.008),
  ...[[69, 73], [79.6, 84], [90, 94.4], [101, 105]].map(([left, right]) => box(left, 53.8, right, 57.4, 0.046, 0.006)),
];

/** 막대가 들어가는 뒤쪽 틀 */
const buildRear = () => [
  slab([[102.4, 55], [121.6, 55], [121.6, 61], [103.6, 61], [102.4, 60]], 0.088, 0.01),
  slab([[102.4, 51.6], [104.4, 48.2], [106, 47.7], [121.6, 47.7], [121.6, 55.2], [105, 55.2], [102.6, 53.4]], 0.078, 0.014),
];

/** 위 몸체: 둥근 등과 앞뒤로 긴 노리쇠 덮개 */
const buildUpper = () => [
  rail(mirrored([[0.036, 48.9], [0.062, 49.6], [0.084, 51.4], [UPPER, 54], [UPPER, 60.6]]), 120, 217, 0.006),
  ...plate(rect(122.4, 53.2, 147.6, 60.4), UPPER + 0.006),
  ...plate(rect(170.4, 54.2, 208.2, 59.6), UPPER + 0.014, 0.03, 0.01),
  ...plate(rect(209, 54.2, 215, 59.6), UPPER + 0.014, 0.03, 0.01),
];

/** 방아쇠울 안쪽 */
const GUARD_HOLE = smoothOutline([[141, 81.6], [141, 80], [142.6, 76.4], [145, 74.6], [150, 74.4], [155.4, 74.6], [158.6, 76.2], [160, 79], [158.6, 82.4], [156.8, 86],
  [155, 87], [150.4, 86.8], [145.4, 84.4]], 80);

/** 아래 몸체와 방아쇠울 */
const buildLower = () => [
  slab([
    [124.5, 60.2], [217, 60.2], [218.2, 63], [217.6, 70.5], [213, 76.5], [210.5, 78.2], [204, 78.4], [202.5, 80.4], [196, 83], [189, 84.2], [184.8, 85],
    [180.8, 93.4], [178.5, 95.2], [161.5, 95.4], [158, 93.4], [150, 89.4], [139, 83.8], [134, 82], [128, 70], [127, 65.4],
  ], LOWER, 0.01, [GUARD_HOLE]),
  // 탄창 자리를 비스듬히 두르는 턱
  ...plate([[169, 66.4], [178, 66.4], [174.6, 71], [169, 76], [165, 84], [163.6, 87], [167.4, 87.2], [169.4, 91.2], [179.6, 91.2], [182.8, 84.8], [184.6, 85.4], [180.9, 93.2],
    [168.6, 93.2], [166, 88.8], [157.4, 88.8], [156.9, 87.4], [161.3, 78.5], [165.4, 71.5]], LOWER + 0.012, 0.03, 0.005),
];

/** 몸체 옆면의 도드라진 여섯모 판 */
const buildPanel = () => plate([[179.2, 60.4], [216.4, 60.4], [217, 70.4], [212, 75.2], [189, 79.6], [185.4, 79.4], [174.8, 74.2], [178, 67.4]], PANEL, 0.05, 0.008);

/** 앞덮개: 아래는 곧고 위는 지붕처럼 기운다. 옆 구멍은 속의 검은 심까지 뚫려 있다 */
const SLOTS = [[263, 270], [273, 280], [283.4, 290.4]];
const buildHandguard = () => [
  slab([[224, 56], [312, 56], [314.4, 60], [316, 70.4], [224, 70.4], [222.6, 69], [222.6, 57.4]], GUARD, 0.01,
    [...SLOTS.map(([left, right]) => rect(left, 59, right, 63.2).reverse()), rect(236.2, 57.4, 244.6, 64.8).reverse()]),
  lean(slab([[224, 56.6], [224, 52], [255, 50.6], [262, 46.4], [270, 46], [303, 49.8], [308.6, 53], [312.4, 56.6]], GUARD - 0.002, 0.008),
    (py) => 0.42 + 0.58 * Math.min(1, (py - 46) / 10.6)),
  // 지붕 위의 낮은 턱
  ...[[263, 270.6], [273.4, 282], [286, 292], [295, 303]].map(([left, right]) => {
    const top = (px) => 45.6 + (px - 263) * 0.108;
    return slab([[left, top(left)], [right, top(right)], [right, top(right) + 3], [left, top(left) + 3]], 0.036, 0.004);
  }),
];

/** 앞덮개 밑의 검은 받침 */
const buildUnderRail = () => [
  slab([[219.6, 69.6], [294, 69.6], [294, 72.6], [290, 76.6], [221.4, 76.6], [219.6, 74.6]], 0.086, 0.012),
  slab([[301, 69.6], [315.6, 69.6], [314.2, 74.4], [312, 76.6], [303.4, 76.6], [301, 74]], 0.092, 0.012),
];

/** 어두운 홈과 속살 */
const buildDark = () => [
  slab(rect(214, 53, 306, 70), 0.082, 0.006),
  slab([[104, 60.6], [126, 60.6], [128, 65], [125, 63.6], [106, 63.6]], 0.07, 0.008),
  // 어깨받이의 틈과 밑면
  ...plate(rect(39.4, 52.6, 46, 53.8), 0.087, 0.012, 0.002),
  slab([[36, 79], [52.6, 79], [51.4, 81], [37, 80.8]], 0.076, 0.006),
  // 막대의 골
  ...[[60, 68.4], [73.6, 79], [84.6, 89.4]].flatMap(([left, right]) => plate(rect(left, 55.8, right, 57.2), 0.037, 0.012, 0.001)),
  ...plate(rect(67.6, 59.1, 96, 60), 0.037, 0.012, 0.001),
  ...plate(rect(109.6, 56.9, 114, 57.9), 0.089, 0.012, 0.001),
  ...plate(rect(108.6, 50.1, 120, 50.7), 0.079, 0.012, 0.001),
  // 위 몸체 옆의 파인 자리
  ...plate(rect(148.4, 53.8, 169.4, 57.4), UPPER + 0.002, 0.012, 0.001),
  ...plate(rect(170.4, 59.4, 215, 60.3), UPPER + 0.004, 0.012, 0.001),
  ...[[127, 132.6], [138, 146]].flatMap(([left, right]) => plate(rect(left, 55.8, right, 56.9), UPPER + 0.007, 0.012, 0.001)),
  // 탄피 자리의 이음 선
  ...plate(rect(180, 62.2, 199.6, 62.8), PANEL + 0.001, 0.012, 0.001), ...plate(rect(180, 66.4, 199.6, 66.9), PANEL + 0.001, 0.012, 0.001),
  ...plate(rect(161, 66.4, 166.8, 67.8), LOWER + 0.001, 0.012, 0.001),
  // 방아쇠 위의 그늘과 탄창 자리를 가르는 골
  ...plate([[141.4, 73], [143.6, 70.6], [158, 70.4], [163.6, 72.8], [163, 75.4], [160.6, 75.6], [156, 73.2], [146, 73], [142.2, 74.6]], LOWER + 0.002, 0.012, 0.001),
  ...plate([[166.6, 75.6], [170, 73.6], [184.8, 82.4], [183.6, 85], [168.4, 78]], LOWER + 0.003, 0.012, 0.001),
  slab([[202, 77], [212, 75.4], [216.6, 71.8], [221, 71.8], [221, 74], [215.4, 74.6], [211, 78.8], [204.4, 79]], 0.07, 0.006),
  // 앞덮개의 접이 다리 자리
  slab([[293, 71.6], [294.4, 66.2], [297, 64.4], [302, 64.4], [304.6, 66.4], [305.4, 71.6], [301.4, 74.2], [296.8, 74.2]], GUARD + 0.004, 0.008),
];

/** 닳아서 밝아진 모서리 */
const buildEdge = () => [
  ...plate(rect(40, 58.4, 46, 59.5), 0.0865, 0.014, 0.002),
  ...plate(rect(67.6, 58, 96, 58.9), 0.0385, 0.012, 0.001),
  ...plate(rect(106, 52.8, 119.8, 54.8), 0.0805, 0.012, 0.002),
  ...plate(rect(127, 53.8, 132.6, 55.2), UPPER + 0.0085, 0.012, 0.002), ...plate(rect(138, 53.8, 146, 55.2), UPPER + 0.0085, 0.012, 0.002),
  ...plate(rect(127, 57.8, 144.4, 58.8), UPPER + 0.0085, 0.012, 0.002),
  ...plate(rect(148.4, 58, 169.4, 59.4), UPPER + 0.004, 0.012, 0.002),
  ...plate(rect(172, 54.9, 207.6, 55.9), UPPER + 0.0165, 0.012, 0.002), ...plate(rect(209.4, 54.9, 214.6, 55.9), UPPER + 0.0165, 0.012, 0.002),
  ...plate(rect(180, 60.9, 199, 61.8), PANEL + 0.0025, 0.012, 0.002),
  ...plate(rect(161.6, 60.6, 166.6, 61.8), LOWER + 0.0025, 0.012, 0.002),
  ...plate(rect(155, 63.8, 155.7, 67.8), LOWER + 0.0025, 0.012, 0.001),
  // 앞덮개 구멍 속의 비스듬한 턱
  ...SLOTS.flatMap(([left, right]) => plate(rect(left, 60.6, right, 63.2), 0.098, 0.03, 0.006)),
  ...plate(rect(236.2, 61.6, 244.6, 62.8), 0.094, 0.02, 0.003),
  // 접이 다리의 둥근 아래 모서리
  ...plate([...arc(299.2, 68.6, 4.4, 0.25, Math.PI - 0.25), ...arc(299.2, 68.4, 3.6, 0.25, Math.PI - 0.25).reverse()], GUARD + 0.0055, 0.012, 0.001),
  // 작은 핀
  ...sides((side) => [screw(163, 90.6, side * (LOWER - 0.008), 0.008), screw(212, 69.4, side * (PANEL - 0.008), 0.01), screw(147.4, 69.6, side * (LOWER - 0.008), 0.009),
    screw(110, 58.6, side * 0.079, 0.008)]),
];

/** 총열과 옆으로 뚫린 총구 마개 */
function buildBarrel() {
  const [outer, slotLeft, slotRight] = [0.05, 333.4, 340.4];
  const half = 0.32; // 구멍 하나가 차지하는 각도의 절반
  const centers = [0.65, Math.PI - 0.65, Math.PI + 0.65, 2 * Math.PI - 0.65];
  const ribs = centers.map((center, i) => {
    const [from, to] = [center + half, (centers[i + 1] ?? centers[0] + 2 * Math.PI) - half];
    const shape = new THREE.Shape().absarc(0, 0, outer - 0.0015, from, to, false).absarc(0, 0, BORE + 0.0015, to, from, true);
    return new THREE.ExtrudeGeometry(shape, { depth: X(slotRight) - X(slotLeft) + 0.004, bevelEnabled: false, curveSegments: 14 })
      .rotateY(Math.PI / 2).translate(X(slotLeft) - 0.002, BARREL_Y, 0);
  });
  return [
    tube([[308, 0.044], [318.4, 0.049], [318.4, 0.043], [319.4, 0.043], [319.4, 0.044]], BARREL_Y),
    tube([[319.4, 0.036], [319.4, 0.047], [320, outer], [slotLeft, outer], [slotLeft, BORE], [319.4, BORE]], BARREL_Y),
    ...ribs,
    pipe(slotRight, 351.4, outer, BORE, BARREL_Y),
  ];
}

/** 몸체와 앞덮개를 잇는 핀, 밝은 걸쇠, 앞쪽 마개 */
const buildBright = () => [
  ...sides((side) => [59, 62.2, 67.2].map((py) => tube([[215.6, 0], [215.6, 0.009], [216.2, 0.012], [224.4, 0.012], [224.4, 0]], Y(py), side * 0.084))),
  ...plate([[237, 53], [239.2, 53], [239.4, 57], [241.4, 58.6], [240.6, 59.4], [237, 59.4]], GUARD + 0.004, 0.024, 0.004),
  ...plate(rect(236.4, 65.2, 244.8, 66), GUARD + 0.002, 0.014, 0.002),
  box(305, 50.8, 308.6, 53.2, 0.036, 0.008), box(308, 51.6, 312.4, 53.2, 0.026, 0.006),
  // 윗막대의 등
  slab([[167, 39.6], [168, 38.2], [221, 37.9], [226, 38.6], [229, 37.8], [254, 37.7], [258.4, 39], [258.4, 39.8]], 0.042, 0.005),
  ...sides((side) => [ring(249, 43.4, side * TOP, 0.02, 0.005), screw(249, 43.4, side * (TOP - 0.006), 0.01), screw(256.8, 42.6, side * (TOP - 0.007), 0.007)]),
];

/** 위쪽 긴 막대와 앞머리. sloped 는 가늠자가 없는 총의 비스듬한 뒤 끝 */
const buildTop = (sloped) => [
  slab([...(sloped ? [[166.8, 38.9]] : [[159, 40.4], [162, 39.2]]), [226, 38.8], [257, 38.8], [261.8, 40.2], [262.4, 48.6], [260.6, 48.6], [260, 45.8], [256.4, 45.8], [253, 49], [249.6, 50.2], [243.6, 50.2],
    [243, 45.4], [sloped ? 160 : 159, 45.4]], TOP, 0.006),
];
/** 막대를 받치는 레일, 걸쇠 몸통 */
const buildTopRail = () => [
  slab([[140.4, 46.4], [142, 45.6], [144.2, 46.4], [236, 46.4], [236, 50], [143.4, 50], [141, 48.6]], 0.044, 0.005),
  slab(rect(146, 44.8, 240, 47), 0.036, 0.003),
  slab(rect(150, 49, 236, 51.6), 0.034, 0.003),
  ...Array.from({ length: 8 }, (_, i) => box(146 + i * 3.8, 46.8, 148 + i * 3.8, 49.6, 0.052, 0.004)),
  ...[[176, 191.4], [195.4, 215]].flatMap(([left, right]) => plate(rect(left, 46.9, right, 49.5), 0.05, 0.02, 0.003)),
  // 옆으로 내려와 앞덮개를 무는 걸쇠
  slab([[234, 45], [244.4, 45], [244.4, 52.6], [243, 54], [236.4, 54], [234, 51]], 0.07, 0.008),
  ...plate([[236.6, 51], [244.2, 51], [244.2, 58.6], [242.6, 60.4], [241, 58.4], [239.6, 56.6], [239.4, 53], [236.6, 53]], GUARD - 0.004, 0.066, 0.004),
];

/** 접이식 가늠자 */
const buildSight = () => [
  slab([[146, 45.2], [146.6, 41], [148, 38.6], [150.6, 36.6], [153, 36.6], [153, 41], [161, 41], [161, 45.2]], 0.048, 0.006),
  ...sides((side) => [slab(smoothOutline([[148, 42], [149, 38], [151.6, 35.8], [155, 35], [158.6, 35.2], [160, 37.6], [160.4, 42]], 40), 0.007, 0.002).translate(0, 0, side * 0.036)]),
  ...sides((side) => [new THREE.CylinderGeometry(0.02, 0.02, 0.022, 20).rotateX(Math.PI / 2).translate(X(155), Y(39.6), side * 0.05)]),
  box(151, 35.2, 153.4, 41, 0.012, 0.003),
  box(155.6, 34.4, 158.4, 36, 0.03, 0.004),
];

/** 걸쇠 둘레에 바랜 누런 띠와 쐐기 */
const buildStripe = () => [
  ...plate([[228, 40.4], [242.8, 40.4], [242.8, 43], [234, 43], [231, 41.8]], TOP + 0.003, 0.012, 0.002),
  ...plate([[231.6, 44], [234.2, 44], [236.4, 47], [238.6, 52.4], [235.4, 52.4], [233.6, 48.6]], 0.074, 0.014, 0.003),
  ...plate([[241.8, 46], [244.2, 46], [244.6, 51.4], [242, 51.4]], 0.074, 0.014, 0.003),
  ...plate(rect(222, 46.4, 232, 47.1), 0.0475, 0.014, 0.002), ...plate(rect(222, 48.8, 234, 49.8), 0.0475, 0.014, 0.002),
];
/** 탄창 멈치 */
const buildCatch = () => [
  slab([[160.6, 94.6], [171, 94.6], [171, 99.8], [168.6, 100], [165.4, 97.2], [161.6, 96.2]], 0.044, 0.008),
];

const buildGrip = () => [
  slab([[126.6, 63], [142, 66], [141.4, 72], [138, 80.4], [135.8, 85.4], [136.2, 88.6], [134.8, 89.6], [133, 90.2], [129.8, 98], [129, 101.6], [128, 103.4], [125.6, 103.8],
    [110.2, 100.2], [109.4, 98.8], [111, 95], [119, 80], [126, 69.4], [127, 66.4]], 0.078, 0.026),
];
const buildGripCap = () => [slab([[109, 98.8], [129.6, 102], [128.6, 104.2], [125.4, 104.6], [109.8, 101]], 0.07, 0.01)];
const buildTrigger = () => [trigger([[143.8, 73, 4], [144, 76, 3.6], [144.5, 78.6, 2.8], [145.4, 80.6, 2.1], [146.4, 82, 1.2]], 0.03)];

// 휜 탄창: 뒤쪽 모서리와 앞쪽 모서리에서 마주 보는 점들. 갈빗대의 방향이 두 점을 잇는다
const curve = (points) => new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', 0.5);
const REAR = curve([[170.5, 90], [178.5, 106], [186, 118], [195.5, 129], [205.5, 138], [216, 146], [238.5, 156.8]]);
const FRONT = curve([[198, 78], [205, 93], [212, 102.2], [219.5, 110.5], [229, 118], [239.5, 124.6], [253, 132.6]]);
/** 탄창 위의 자리. t 는 위에서 아래로 0~6, s 는 뒤에서 앞으로 0~1 */
function onMagazine(t, s) {
  const [a, b] = [REAR.getPoint(t / 6), FRONT.getPoint(t / 6)];
  return [a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s];
}
/** 휜 탄창을 따라 구부러진 네모 윤곽 */
function patch(t0, t1, s0, s1) {
  const steps = Math.max(1, Math.ceil((t1 - t0) * 5));
  const along = Array.from({ length: steps + 1 }, (_, i) => t0 + ((t1 - t0) * i) / steps);
  return [...along.map((t) => onMagazine(t, s1)), ...along.toReversed().map((t) => onMagazine(t, s0))];
}
const RIBS = [0.88, 1.65, 2.55, 3.5, 4.25, 5.15]; // 앞쪽 가는 갈빗대의 자리
const [MARK_TOP, MARK_LOW] = [patch(0.32, 0.72, 0.6, 1.012), patch(3.68, 4.08, 0.6, 1.012)]; // 누렇게 칠한 칸
const REAR_BLOCKS = [[0.1, 0.9], ...[1, 2, 3, 4].map((k) => [k + 0.06, k + 0.88]), [5.06, 5.3]].map(([a, b]) => patch(a, b, -0.012, 0.36));
const FRONT_BLOCKS = [[1.05, 1.46], [1.83, 2.35], [2.74, 3.3], [4.43, 4.97]].map(([a, b]) => patch(a, b, 0.6, 1.012));
const CHANNEL = patch(0.1, 4.9, 0.42, 0.54);
const BASE = [[[227.4, 150.6], [233, 142.4], [246.8, 141.6], [238.6, 157]], [[233, 136.4], [243, 126.8], [253.2, 132.4], [247.2, 141], [233, 141.6], [229.6, 139]]];
const [REAR_FACE, FRONT_FACE, CHANNEL_FACE, BASE_FACE] = [0.069, 0.075, 0.068, 0.079];

const buildMagazine = () => [slab(patch(0, 5.98, 0, 1), MAGAZINE, 0.01)];
const buildBlocks = () => [
  ...REAR_BLOCKS.map((outline) => slab(outline, REAR_FACE, 0.007)),
  ...FRONT_BLOCKS.map((outline) => slab(outline, FRONT_FACE, 0.007)),
  slab(CHANNEL, CHANNEL_FACE, 0.004),
  ...BASE.map((outline, i) => slab(outline, BASE_FACE - 0.004 * i, 0.01)),
];
const buildMarks = () => [MARK_TOP, MARK_LOW].map((outline) => slab(outline, FRONT_FACE, 0.007));
const buildRibs = () => [
  ...RIBS.map((t) => slab(patch(t - 0.055, t + 0.055, 0.6, 1.018), FRONT_FACE + 0.002, 0.004)),
  // 칸마다 위쪽 모서리가 닳았다
  ...[1, 2, 3, 4].flatMap((k) => plate(patch(k + 0.07, k + 0.12, 0.03, 0.33), REAR_FACE + 0.0015, 0.012, 0.001)),
  ...plate(patch(0.6, 4.86, 0.415, 0.43), CHANNEL_FACE + 0.0015, 0.012, 0.001),
];

/** 탄창 옆면의 판들과 그 높이. 그림을 입힐 때 쓴다 */
const MAGAZINE_FACES = [
  [patch(0.3, 5.9, 0.03, 0.97), MAGAZINE],
  ...REAR_BLOCKS.map((outline) => [outline, REAR_FACE]),
  ...[...FRONT_BLOCKS, MARK_TOP, MARK_LOW].map((outline) => [outline, FRONT_FACE]),
  ...RIBS.map((t) => [patch(t - 0.055, t + 0.055, 0.6, 1.018), FRONT_FACE + 0.002]),
  [CHANNEL, CHANNEL_FACE], [BASE[0], BASE_FACE], [BASE[1], BASE_FACE - 0.004],
];
/** 탄창 그림이 덮는 화소 범위 [왼쪽, 위, 폭, 높이] */
export const WRAP = [168, 74, 88, 88];

/** 탄창의 높낮이를 따라 그림 한 장을 양쪽 옆면에 입힌다 */
export function wrapMagazine(sheet, name) {
  const [left, top, w, h] = sheet[name];
  return MAGAZINE_FACES.flatMap(([outline, z]) => {
    // 깎인 모서리 밖으로 그림이 뜨지 않게 가운데로 조금 줄인다
    const [cx, cy] = [0, 1].map((k) => outline.reduce((sum, point) => sum + point[k], 0) / outline.length);
    const keep = outline.length > 40 ? 1 : 0.9;
    const shape = new THREE.Shape(outline.map(([px, py]) => new THREE.Vector2(X(cx + (px - cx) * keep), Y(cy + (py - cy) * keep))));
    return both((side) => {
      const g = new THREE.ShapeGeometry(shape);
      const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
      for (let i = 0; i < p.count; i += 1) {
        const [u, v] = [(p.getX(i) - X(WRAP[0])) * SCALE / WRAP[2], (Y(WRAP[1]) - p.getY(i)) * SCALE / WRAP[3]];
        uv.setXY(i, (left + u * w) / sheet.size, (top + v * h) / sheet.size);
      }
      if (side < 0) { // 반대쪽 옆면은 바깥을 보게 뒤집는다
        g.setIndex([...g.getIndex().array].reverse());
        g.getAttribute('normal').array.forEach((value, i, all) => { all[i] = -value; });
      }
      return g.translate(0, 0, side * (z + 0.0012));
    });
  });
}

/** 'coat' 그림이 덮는 화소 범위 [폭, 높이]. 옆에서 본 총 전체다 */
export const COAT = [384, 192];
/** 옆에서 본 자리 그대로 그림 한 장을 펴 바른다 */
function stretchCoat(g) {
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, (192 + p.getX(i) * SCALE) / COAT[0], (90 - p.getY(i) * SCALE) / COAT[1]);
  return g;
}

const DEFAULT_DECALS = [
  ['maker', 0.335, 0.036, 201, 42.4, TOP + 0.0012],
  ['emblem', 0.066, 0.053, 187.4, 73, PANEL + 0.0012],
  ['warning', 0.034, 0.031, 211.6, 65.6, PANEL + 0.0012],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.body] 위아래 몸체
 * @param {string} [options.panel] 몸체 옆의 여섯모 판
 * @param {string} [options.stock] 어깨받이와 막대
 * @param {string} [options.rear] 막대가 들어가는 틀
 * @param {string} [options.guard] 앞덮개
 * @param {string} [options.top] 위쪽 긴 막대
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.magazine] 탄창의 속
 * @param {string} [options.block] 탄창의 칸
 * @param {string} [options.accent] 누렇게 칠한 탄창 칸과 멈치
 * @param {string} [options.stripe] 걸쇠 둘레의 바랜 띠
 * @param {boolean} [options.sight] 접이식 가늠자를 달지
 * @param {string[]} [options.coat] 총 전체를 덮는 그림 한 장('coat' 표면)으로 칠할 부품 이름
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {string} [options.wrap] 탄창에 입힐 그림의 이름
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildAjaxParts({
  body = 'body', panel = body, stock = 'polymer', rear = body, guard = 'guard', top = body, grip = 'grip', magazine = 'magazine', block = 'block',
  accent = 'accent', stripe = 'stripe', sight = true, coat = [], decals = DEFAULT_DECALS, sheet = DECALS, wrap, extra = [],
} = {}) {
  const parts = [
    ['butt', stock, buildButt(), 0.4],
    ['pad', 'grip', buildPad(), 0.3],
    ['stock-bar', stock, buildStockBar(), 0.3],
    ['rear', rear, buildRear(), 0.3],
    ['upper', body, buildUpper(), 0.5],
    ['lower', body, buildLower(), 0.5],
    ['panel', panel, buildPanel(), 0.4],
    ['handguard', guard, buildHandguard(), 0.5],
    ['under-rail', 'polymer', buildUnderRail(), 0.4],
    ['dark', 'dark', buildDark(), 0.3],
    ['edge', 'edge', buildEdge(), 0.3],
    ['barrel', 'steel', buildBarrel(), 0.3],
    ['bright', 'bright', buildBright(), 0.25],
    ['top', top, buildTop(!sight), 0.4],
    ['top-rail', 'polymer', buildTopRail(), 0.3],
    ...(sight ? [['sight', 'polymer', buildSight(), 0.3]] : []),
    ['stripe', stripe, buildStripe(), 0.2],
    ['catch', accent, buildCatch(), 0.2],
    ['grip', grip, buildGrip(), 0.35],
    ['grip-cap', 'dark', buildGripCap(), 0.3],
    ['trigger', 'edge', buildTrigger(), 0.2],
    ['magazine', magazine, buildMagazine(), 0.4],
    ['blocks', block, buildBlocks(), 0.4],
    ['marks', accent, buildMarks(), 0.2],
    ['ribs', 'edge', buildRibs(), 0.2],
    ...extra,
  ].map(([name, surface, pieces, tile]) => {
    const geometry = mergeGeometries(pieces.map((g) => finish(g, tile)));
    return coat.includes(name) ? { name, geometry: stretchCoat(geometry), material: { surface: 'coat' } } : { name, geometry, material: { surface } };
  });
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.18, strength: 1.6 });

  parts.push({ name: 'void', geometry: finish(plug(333, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  const art = [...decals.flatMap((item) => place(sheet, ...item)), ...(wrap ? wrapMagazine(sheet, wrap) : [])];
  parts.push({ name: 'decals', geometry: mergeGeometries(art).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeAjax(outputPath) {
  const { decal, ...surfaces } = await buildAjaxTextures();
  await writeModel(outputPath, 'ajax', buildAjaxParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/ajax.glb');
  await writeAjax(output);
  const { size } = await stat(output);
  console.log(`models/ajax.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
