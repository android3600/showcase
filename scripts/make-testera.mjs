// 로스토빅 DB-2 테스테라 모델 만들기: 도형을 조립해 models/testera.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:testera 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildIglaStock } from './igla-stock.mjs';
import { loft } from './make-shigure.mjs';
import { both, createShapes, finish, onSides, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { roundedSection, sliceGeometry, wrapShell } from './shell-tools.mjs';
import { buildTesteraTextures, DECALS } from './testera-textures.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const AXIS = 62.6;
export const BARREL_Y = Y(AXIS);
/** 두 총열은 가운데에서 이만큼 좌우로 떨어져 있다 */
export const BARREL_Z = 0.074;
const BARREL = 0.068;
const BORE = 0.052;
/** 총열 덮개 두께의 절반 */
const HOOD = 0.156;
const FRONT = 352.3;

const { slab, screw, rail, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
/** 오른쪽 절반의 단면 [z, 화소 y] 을 좌우로 펼친다 */
const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
/** 두 총열에 똑같이 다는 부품 */
const twin = (pieces) => sides((side) => pieces.map((g) => g.clone().translate(0, 0, side * BARREL_Z)));
const block = (stations) => loft(stations, [X, Y]);

/** 이글라와 같은 개머리판. 이 그림에서는 총이 1.29배 크게 그려져 있다 */
const ZOOM = 1.29;
const buildStock = () => {
  const axes = { X: (px) => X(33.6 + (px - 33) * ZOOM), Y: (py) => Y(81.4 + (py - 84) * ZOOM) };
  return Object.fromEntries(Object.entries(buildIglaStock(axes)).map(([name, pieces]) => [name, pieces.map((g) => g.scale(1, 1, ZOOM))]));
};

/* ---- 기관부 ---- */
const buildReceiver = () => [
  rail(mirrored([[0.055, 57.3], [0.085, 57.9], [0.107, 59.6], [0.121, 62.4], [0.127, 66], [0.127, 77.4], [0.121, 79.8], [0.1, 81]]), 194.6, 208.6, 0.012),
  slab([[198.4, 57.6], [199.4, 56.4], [209.4, 56.2], [209.4, 60], [198.4, 60]], 0.066, 0.006),
];
/** 뒤로 갈수록 얇아져 목에 붙는 옆판 */
const buildPlate = () => {
  const outline = [[166.2, 75.4], [167.4, 72], [170.4, 69.2], [176, 66.6], [183, 64.8], [190, 63.8], [196, 63.5], [207.4, 63.5], [207.4, 80.6], [181, 80.6], [176, 80], [170.6, 78.8], [167.4, 77.4]];
  const [tail, bend] = [X(166), X(195)];
  // 얇아지기 시작하는 자리에서 면을 끊어 두어야 접힌 자국이 곧게 난다
  const g = sliceGeometry(slab(outline, 0.133, 0.006), 'x', [bend]);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setZ(i, p.getZ(i) * Math.min(1, 0.72 + (0.28 * (p.getX(i) - tail)) / (bend - tail)));
  return [g];
};
/** 약실 밑으로 뻗은 틀. 앞쪽 핀에서 총이 꺾인다 */
const buildFrame = () => [
  slab([[207, 70.8], [229, 70.8], [232.6, 72.4], [234.2, 75.4], [233, 79], [230, 80.8], [226.4, 81.6], [223.8, 85], [221, 86.8], [208, 86.8], [206.4, 82]], 0.121, 0.01),
  ...onSides((depth) => slab(rect(210, 78.4, 225, 80), depth, 0.003), 0.126),
];
const buildBreech = () => [
  ...twin([tube([[209.6, 0], [209.6, 0.066], [210.8, 0.074], [218.2, 0.074], [218.8, 0.071], [224, 0.071], [224.4, 0.075], [229, 0.075], [230, 0.07], [230, 0]], BARREL_Y)]),
];
const buildRib = () => [slab(rect(209.8, 54.8, 231, 70), 0.024, 0.004), slab([[219.6, 53.8], [229.6, 53], [235.6, 53], [235.6, 56], [219.6, 56]], 0.036, 0.005)];
/** 총을 꺾어 여는 지렛대와 그 뒤의 작은 돌기 */
const buildLever = () => [
  slab(smoothOutline([[179.4, 56], [181, 55], [183.6, 55.2], [185, 57.2], [187.4, 58.4], [195, 57.6], [207.6, 56], [207.6, 58.6], [195, 60.6], [184, 61.4], [181.4, 59.4], [180, 57.4]], 80), 0.019, 0.005),
  slab(smoothOutline([[168.8, 65.6], [169.6, 63], [171.4, 61.6], [173.6, 61.8], [174, 64.4]], 40), 0.03, 0.006),
];
const buildReceiverDark = () => [
  ...onSides((depth) => slab(rect(198.8, 72.8, 201.8, 76.4), depth, 0.002), 0.1345),
  ...onSides((depth) => slab(rect(204.4, 72.8, 206.6, 77.4), depth, 0.002), 0.1345),
  ...onSides((depth) => slab(rect(179.4, 71.9, 192.6, 72.4), depth, 0.001), 0.1338),
  slab(rect(208.2, 58, 210, 71), 0.118, 0.003),
  ...sides((side) => [screw(177, 73.8, side * 0.102, 0.021), screw(222, 83.6, side * 0.114, 0.018), screw(229.8, 75.6, side * 0.117, 0.046)]),
];
const buildPins = () => sides((side) => [
  screw(177, 73.8, side * 0.106, 0.012), screw(222, 83.6, side * 0.117, 0.009), screw(229.8, 75.6, side * 0.122, 0.025),
  screw(156.8, 88.6, side * 0.09, 0.009), screw(146.8, 101.8, side * 0.09, 0.009), screw(198.8, 119, side * 0.078, 0.009),
]);

/* ---- 손잡이와 앞으로 이어진 테 ---- */
const GRIP = 0.09;
const HOOP = 0.074;
const buildGrip = () => [
  slab([[164, 79], [183, 79], [183, 83.4], [176.6, 85.4], [173.2, 87.4], [170.8, 90.8], [171, 94.6], [167.4, 97], [166.2, 99.4], [166.4, 101.8], [162.8, 103.6], [161.4, 105.8], [164, 109.6],
    [161.4, 111.4], [150, 113], [143.6, 111.4], [143, 107], [145, 98.4], [149, 90.6], [155.4, 84]], GRIP, 0.022),
];
/** 손잡이 옆면의 도드라진 판과 비스듬한 골 */
const buildGripPanel = () => [
  ...onSides((depth) => slab([[160.4, 82.6], [177.4, 82.6], [172, 86.2], [166.4, 88.6], [156, 103.6], [152.6, 105.6], [152, 98.6], [155.4, 89.6]], depth, 0.005), GRIP + 0.005),
  ...onSides((depth) => slab([[167.6, 89.4], [169.4, 90], [168.4, 94.4], [160.4, 104.4], [157.4, 104.6]], depth, 0.005), GRIP + 0.005),
  ...onSides((depth) => slab([[197.4, 111.8], [200, 111.8], [214.2, 88.8], [211, 88.8]], depth, 0.004), HOOP + 0.005),
  ...onSides((depth) => slab([[202, 110], [204.4, 107.4], [217.6, 88.8], [215.6, 88.8]], depth, 0.004), HOOP + 0.005),
];
/** 손잡이 밑에서 앞손잡이까지 이어지는 테 */
const buildHoop = () => [
  slab([[208, 83], [225, 83], [223.8, 86.2], [221.6, 88.4], [218.8, 89.8], [217, 92], [216.8, 94.8], [213.2, 97.2], [211.8, 99.4], [211.8, 101.8], [208, 104.2], [206.6, 106.6], [206.6, 109], [203.4, 111],
    [202.8, 114.4], [203.6, 118.8], [201.4, 122.8], [195, 122.4], [147, 114.7], [144, 112.8], [142, 108.8], [150, 105], [161, 110.6], [184.6, 115], [187.6, 113.4], [206.6, 86]], HOOP, 0.012),
];
const buildHoopCap = () => onSides((depth) => slab([[195.4, 114.2], [202.4, 114.2], [203.2, 118.8], [201, 122.4], [195.6, 121.8]], depth, 0.006), HOOP + 0.008);
/** 손이 들어가는 쪽 모서리에 댄 은빛 쇠 */
const buildEdge = () => [
  slab([[161, 110.4], [184.6, 114.8], [187.4, 113.2], [206.4, 86], [208, 86.6], [189, 114.4], [185.2, 116.6], [161, 112]], HOOP + 0.006, 0.004),
];
const buildGuard = () => {
  const outer = smoothOutline([[181.6, 80.6], [182, 86], [183.4, 91], [186.4, 94.3], [191, 95], [199, 95], [203, 92.2], [206.4, 87.6], [208, 81], [195, 79]], 110);
  const inner = smoothOutline([[183.1, 81.6], [183.4, 86], [184.7, 90.4], [187.3, 93.2], [191, 93.8], [198.6, 93.7], [202, 91], [204.8, 87], [205.4, 83.4], [203.8, 81.2], [195, 80.4]], 90);
  return [slab(outer, 0.034, 0.004, [inner.reverse()])];
};
const buildTrigger = () => [trigger([[191.4, 80, 4], [189.8, 82.8, 3.3], [188.4, 86, 2.6], [187.8, 89, 2], [188.2, 91.8, 1.5]], 0.026)];

/* ---- 총열 ---- */
const JACKET = [248, 337];
/** 덮개의 열린 자리로 보이는, 구멍 뚫린 총열 겉통 */
function buildJacket() {
  const section = roundedSection({ halfWidth: BARREL, halfHeight: BARREL, radius: BARREL, centerY: BARREL_Y });
  const around = 2 * section.half;
  const level = section.lengthAt(Y(61.2));
  const hole = (px, s) => Array.from({ length: 14 }, (_, i) => [X(px) + 0.0185 * Math.cos((i / 7) * Math.PI), s + 0.0185 * Math.sin((i / 7) * Math.PI)]);
  const holes = [252.2, 264.2, 276.1, 288, 300, 312, 324].flatMap((px) => [hole(px, level), hole(px, around - level)]);
  const [left, right] = JACKET.map(X);
  return [wrapShell(section, [[left, 0], [right, 0], [right, around], [left, around]], holes, { thickness: 0.009, bevel: 0.002 })];
}
/** 총열 질감은 앞뒤 자리와 둘레 각도로 편다. 달아오른 색이 정해진 자리에 온다 */
export const HEAT = [230, 353];
function wrapHeat(g) {
  const [p, uv, normal] = ['position', 'uv', 'normal'].map((name) => g.getAttribute(name));
  const angle = (i) => Math.atan2(p.getY(i) - BARREL_Y, p.getZ(i)) / (2 * Math.PI);
  for (let i = 0; i < p.count; i += 1) {
    // 구멍 둘레의 세모 모양 때문에 비친 빛이 일그러지지 않게, 바깥 면의 법선을 축에서 곧게 뻗은 방향으로 맞춘다
    const [y, z] = [p.getY(i) - BARREL_Y, p.getZ(i)];
    const radius = Math.hypot(y, z);
    if ((normal.getY(i) * y + normal.getZ(i) * z) / radius > 0.97) normal.setXYZ(i, 0, y / radius, z / radius);
    const first = angle(i - (i % 3));
    const turn = angle(i) - Math.round(angle(i) - first);
    uv.setXY(i, (p.getX(i) - X(HEAT[0])) / (X(HEAT[1]) - X(HEAT[0])), -turn);
  }
  return g;
}
/** 겉통의 구멍 속으로 비치는 은빛 속통. 바깥 면만 있으면 된다 */
const buildBarrel = () => [tube([[244, BARREL - 0.012], [338, BARREL - 0.012]], BARREL_Y)];
const buildMuzzle = () => [
  tube([[336, BORE], [336, 0.064], [346.4, 0.064], [346.8, 0.071], [347.6, 0.074], [350, 0.074], [351.6, 0.07], [FRONT, 0.062], [FRONT - 0.2, BORE + 0.004], [351, BORE], [336, BORE]], BARREL_Y),
];

/* ---- 총열 덮개 ---- */
/** 모서리가 둥근 토막. 두 총열이 지나갈 자리를 뚫는다 */
function casing(left, right, top, bottom, half, radius, bevel = 0.006) {
  const [low, high] = [Y(bottom), Y(top)];
  const corners = [[1, low + radius, -0.5], [1, high - radius, 0], [-1, high - radius, 0.5], [-1, low + radius, 1]];
  const shape = new THREE.Shape(corners.flatMap(([side, y, from]) => Array.from({ length: 15 }, (_, i) => {
    const angle = (from + i / 28) * Math.PI;
    return new THREE.Vector2(side * (half - radius) + radius * Math.cos(angle), y + radius * Math.sin(angle));
  })));
  // 모서리를 깎으면 구멍이 bevel 만큼 넓어진다. 두 구멍이 가운데에서 맞닿으면 면이 깨지므로 조금 작게 뚫는다
  shape.holes = [1, -1].map((side) => new THREE.Path().absarc(side * BARREL_Z, BARREL_Y, 0.072 - bevel, 0, 2 * Math.PI, true));
  return new THREE.ExtrudeGeometry(shape, {
    depth: X(right) - X(left) - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 24,
  }).rotateY(Math.PI / 2).translate(X(left) + bevel, 0, 0);
}
/** 총열 덮개: 뒤 토막, 앞 토막. round 면 데저터처럼 둥근 조임 고리다 */
const buildHoodEnds = (round) => (round ? [
  casing(229.4, 246.6, 53, 70.6, 0.158, 0.075), casing(245.6, 250.8, 51.2, 71.6, 0.17, 0.085),
  casing(330.8, 336, 51.2, 71.6, 0.17, 0.085), casing(335.4, 345.6, 52.6, 71, 0.16, 0.078),
] : [
  casing(229.4, 236, 53.8, 70, 0.15, 0.03), casing(235, 249.8, 52.4, 70.2, HOOD + 0.002, 0.028), casing(335.6, 346, 52.6, 71, HOOD + 0.002, 0.03),
]);
/** 앞뒤 토막을 잇는 윗덮개와 아래 살 */
const buildHoodBars = () => [
  rail(mirrored([[0.1, 52.4], [0.135, 53.1], [0.151, 54.4], [HOOD, 55.8], [HOOD, 56.8], [0.143, 56.8], [0.142, 55.4], [0.12, 54.1], [0.02, 53.9]]), 249, 336.4, 0.003),
  ...onSides((depth) => slab(rect(249, 66.2, 336.4, 68.4), depth, 0.003), HOOD),
];
const buildHoodDark = (round) => [
  slab(rect(232, 68.4, 345, 74.4), 0.112, 0.01),
  slab(rect(249, 68, 336, 70.6), 0.144, 0.004),
  ...[277.4, 298.8, 320].flatMap((px) => onSides((depth) => slab(rect(px, 55.1, px + 4, 55.9), depth, 0.001), HOOD + 0.0006)),
  ...(round ? [] : sides((side) => [[238.6, 55], [341, 55]].map(([px, py]) => screw(px, py, side * (HOOD - 0.006), 0.016)))),
];

/* ---- 총열 밑 ---- */
const buildLink = () => [block([[232, 0.084, 72, 80.6, 0.02, 0.034], [249.6, 0.084, 72, 80.6, 0.02, 0.034]])];
const buildCollar = () => [
  block([[249.2, 0.09, 71.6, 80.8, 0.02, 0.036], [249.8, 0.097, 71.4, 81.2, 0.02, 0.036], [253.8, 0.097, 71.4, 81.2, 0.02, 0.036], [254.4, 0.09, 71.6, 80.8, 0.02, 0.036]]),
  block([[332, 0.1, 73.4, 80.6, 0.02, 0.036], [342.6, 0.1, 73.4, 80.8, 0.02, 0.036], [345, 0.094, 73.4, 79.6, 0.02, 0.034], [346, 0.084, 73.4, 77.4, 0.012, 0.018]]),
];
const FORE = 0.114;
/** 손으로 받치는 배가 부른 덮개 */
const FORE_STATIONS = [
  [254, 0.098, 73.6, 80.2, 0.012, 0.034], [261, 0.1, 73.6, 80.2, 0.012, 0.034], [264, 0.104, 73.6, 81.6, 0.012, 0.04], [267, 0.109, 73.6, 85, 0.012, 0.05], [270, 0.113, 73.6, 87.8, 0.012, 0.055],
  [273, FORE, 73.6, 89, 0.012, 0.058], [276, FORE, 73.6, 89.2, 0.012, 0.058], [282, FORE, 73.6, 88, 0.012, 0.056], [290, FORE, 73.6, 86.2, 0.012, 0.052], [300, FORE, 73.6, 85.2, 0.012, 0.05],
  [325, FORE, 73.6, 84.9, 0.012, 0.05], [328, 0.112, 73.6, 84, 0.012, 0.045], [331, 0.107, 73.6, 81.6, 0.012, 0.038], [333, 0.102, 73.6, 80.6, 0.012, 0.034],
];
/** 드문드문 잰 자리를 매끄럽게 이어 배의 곡선이 꺾여 보이지 않게 한다 */
const buildFore = () => {
  const curves = [[1, 3, 0], [4, 5, 0]].map(([a, b]) => new THREE.CatmullRomCurve3(FORE_STATIONS.map((s) => new THREE.Vector3(s[0], s[a] * (a === 1 ? 100 : 1), s[b])), false, 'centripetal'));
  return [block(Array.from({ length: 41 }, (_, i) => {
    const [shape, corner] = curves.map((curve) => curve.getPoint(i / 40));
    return [shape.x, shape.y / 100, 73.6, shape.z, corner.y, corner.z];
  }))];
};
const buildRibs = () => Array.from({ length: 22 }, (_, i) => 279.6 + i * 2.2)
  .flatMap((px) => onSides((depth) => slab(rect(px, 75.6, px + 1.1, px < 292 ? 81.4 : 79.8), depth, 0.0025), FORE + 0.0045));

const DEFAULT_DECALS = [['maker', 0.105, 0.0165, 188, 68.4, 0.1288], ['name', 0.128, 0.0166, 242.6, 62.6, HOOD + 0.0034]];

/** 'coat' 그림이 덮는 화소 범위 [폭, 높이]. 옆에서 본 총 전체다 */
export const COAT = [384, 192];
function stretchCoat(g) {
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, (192 + p.getX(i) * SCALE) / COAT[0], (96 - p.getY(i) * SCALE) / COAT[1]);
  return g;
}

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {Record<string, string>} [options.surfaces] 부품 표면 { 부품 이름: 표면 }
 * @param {string[]} [options.coat] 총 전체를 덮는 그림 한 장('coat' 표면)으로 칠할 부품 이름
 * @param {boolean} [options.round] 총열 덮개 양 끝을 둥근 조임 고리로 바꾼다
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildTesteraParts({ surfaces = {}, coat = [], round = false, decals = DEFAULT_DECALS, sheet = DECALS, extra = [] } = {}) {
  const stock = buildStock();
  const surfaceOf = (name, surface) => ({ surface: coat.includes(name) ? 'coat' : surfaces[name] ?? surface });
  const parts = [
    ['stock', 'stock', stock.body, 0.8],
    ['stock-cap', 'cap', stock.cap, 0.6],
    ['stock-band', 'cap', stock.band, 0.6],
    ['stock-panel', 'panel', stock.panel, 0.5],
    ['pocket', 'pocket', stock.pocket, 0.3],
    ['receiver', 'steel', buildReceiver(), 0.5],
    ['plate', 'plate', buildPlate(), 0.5],
    ['frame', 'frame', buildFrame(), 0.5],
    ['breech', 'steel', buildBreech(), 0.5],
    ['rib', 'steel', buildRib(), 0.4],
    ['lever', 'plate', buildLever(), 0.4],
    ['pins', 'silver', buildPins(), 0.3],
    ['grip', 'grip', buildGrip(), 0.5],
    ['grip-panel', 'frame', buildGripPanel(), 0.4],
    ['hoop', 'grip', buildHoop(), 0.5],
    ['hoop-cap', 'plate', buildHoopCap(), 0.4],
    ['edge', 'silver', buildEdge(), 0.4],
    ['guard', 'plate', buildGuard(), 0.4],
    ['trigger', 'dark', buildTrigger(), 0.2],
    ['hood-ends', 'hood', buildHoodEnds(round), 0.5],
    ['hood-bars', 'bright', buildHoodBars(), 0.5],
    ['link', 'link', buildLink(), 0.4],
    ['collar', 'plate', buildCollar(), 0.4],
    ['fore', 'fore', buildFore(), 0.5],
    ['ribs', 'fore', buildRibs(), 0.3],
    ['dark', 'dark', [...buildReceiverDark(), ...buildHoodDark(round)], 0.3],
    ['liner', 'dark', twin([pipe(322, FRONT - 1.4, BORE + 0.003, BORE - 0.0015, BARREL_Y)]), 0.3],
    ...extra,
  ].map(([name, surface, pieces, tile]) => {
    const geometry = mergeGeometries(pieces.map((g) => finish(g, tile)));
    return { name, geometry: coat.includes(name) ? stretchCoat(geometry) : geometry, material: surfaceOf(name, surface) };
  });
  for (const [name, surface, pieces] of [['jackets', 'heat', buildJacket()], ['barrels', 'silver', buildBarrel()], ['muzzles', 'muzzle', buildMuzzle()]]) {
    const geometry = mergeGeometries(twin(pieces.map((g) => wrapHeat(finish(g, 0.5)))));
    parts.push({ name, geometry, material: surfaceOf(name, surface) });
  }
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.14, strength: 1.4 });

  const plugs = twin([plug(326, BORE + 0.001, BARREL_Y)]).map((g) => finish(g, 1));
  parts.push({ name: 'void', geometry: mergeGeometries(plugs), material: { surface: 'void' } });
  if (decals.length) parts.push({ name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => place(sheet, ...item))).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeTestera(outputPath) {
  const { decal, ...surfaces } = await buildTesteraTextures();
  await writeModel(outputPath, 'testera', buildTesteraParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/testera.glb');
  await writeTestera(output);
  const { size } = await stat(output);
  console.log(`models/testera.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
