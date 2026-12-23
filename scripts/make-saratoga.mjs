// 밀리테크 M221 사라토가 모델 만들기: 도형을 조립해 models/saratoga.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:saratoga 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, onSides, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildSaratogaTextures, DECALS } from './saratoga-textures.mjs';
import { smooth } from './texture-tools.mjs';

// 10배로 키운 그림에서 잰 위치를 그대로 쓰고, 1000화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 1000;
export const X = (px) => (px - 1920) / SCALE;
export const Y = (py) => (960 - py) / SCALE;
const BODY = 0.12; // 몸통 두께의 절반
const LOWER = 0.105;
const GRIP = 0.088;
const BARREL_PX = 550;
export const BARREL_Y = Y(BARREL_PX);
const BORE = 0.036;
const GAS_PX = 452; // 총열 위 통의 가운데 높이

const { slab, screw, box, rail, ring, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
/** 오른쪽 절반의 단면 [z, 화소 y] 을 좌우로 펼친다 */
const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
/** 옆면에 얇게 덧댄 판. rise 는 면에서 튀어나온 높이 */
const plate = (outline, face, rise = 0.006, bevel = 0.003) => onSides((half) => slab(outline, half, bevel), face + rise);
/** 양 끝이 둥근 길쭉한 윤곽 */
const pill = (left, right, py, radius) => Array.from({ length: 28 }, (_, k) => {
  const angle = ((k + 0.5) / 28) * 2 * Math.PI - Math.PI / 2;
  return [(k < 14 ? right - radius : left + radius) + Math.cos(angle) * radius, py + Math.sin(angle) * radius];
});

/** 삼각형으로 뚫린 개머리판과 접이 경첩 */
const buildStock = () => [
  slab([[405, 420], [1440, 420], [1440, 562], [1062, 562], [1030, 575], [520, 912], [440, 962], [405, 962]], 0.062, 0.016,
    [[[470, 492], [884, 488], [912, 500], [914, 528], [900, 552], [545, 790], [498, 822], [468, 812]]]),
  // 구멍 안쪽의 얇은 막과 턱
  slab([[806, 480], [930, 480], [930, 550], [806, 620]], 0.03, 0.004),
  slab([[450, 480], [478, 490], [478, 655], [502, 672], [506, 800], [470, 830], [450, 830]], 0.036, 0.006),
  slab([[1405, 410], [1476, 362], [1500, 362], [1500, 606], [1462, 600], [1420, 566]], 0.084, 0.012),
];

/** 어깨에 닿는 판과 가로 골 */
const buildButt = () => [
  slab([[322, 436], [346, 400], [398, 396], [418, 412], [430, 450], [430, 940], [462, 958], [428, 984], [348, 984], [322, 952]], 0.09, 0.024),
  ...Array.from({ length: 9 }, (_, i) => box(314, 486 + i * 48, 332, 506 + i * 48, 0.066, 0.006)),
];

/** 뒤쪽 덮개. 삼각 창 두 개가 나 있다 */
const WINDOWS = [
  [[1700, 418], [1890, 364], [1982, 360], [1994, 376], [1984, 440], [1968, 474], [1812, 480]],
  [[1640, 446], [1796, 536], [1796, 606], [1640, 606]],
];
const buildRear = () => [
  slab([[1470, 408], [1486, 356], [1540, 348], [1900, 320], [2040, 314], [2040, 510], [1830, 510], [1812, 640], [1470, 640]], 0.108, 0.014, WINDOWS),
];
/** 창 안쪽에 비치는 얇은 뼈대. 가운데는 끝까지 뚫려 있다 */
const buildLattice = () => [
  slab([[1624, 404], [1900, 350], [2010, 346], [2010, 500], [1820, 500], [1810, 620], [1624, 620]], 0.062, 0.005,
    [[[1752, 430], [1955, 386], [1968, 396], [1958, 448], [1944, 460], [1794, 460]], [[1672, 490], [1722, 520], [1726, 536], [1726, 597], [1672, 597]]]),
];

/** 국방색 몸통: 위가 깎인 상자에서 탄창 삽입구까지 한 덩어리로 내려온다 */
const buildBody = () => [
  rail(mirrored([[0.074, 424], [0.09, 428], [BODY, 474], [BODY, 640], [0.108, 652]]), 2030, 2640, 0.006),
  slab([[1816, 506], [2060, 506], [2060, 652], [1816, 652]], 0.112, 0.01),
  // 앞쪽 비스듬한 기둥
  slab([[2590, 440], [2622, 412], [2676, 358], [2724, 352], [2668, 470], [2664, 540], [2590, 540]], 0.104, 0.012),
  slab([
    [2330, 560], [2900, 560], [2900, 766], [2824, 772], [2784, 790], [2768, 830], [2776, 870], [2788, 902], [2776, 926], [2784, 950], [2492, 1016], [2466, 996],
    [2436, 890], [2408, 780], [2330, 700],
  ], BODY, 0.018),
  // 총열을 감싼 긴 받침
  rail(mirrored([[0.066, 494], [0.084, 498], [0.114, 524], [0.114, 606]]), 2640, 3472, 0.006, [[BARREL_PX, 0.044]]),
  // 앞쪽 마감 틀
  slab([[3352, 352], [3452, 352], [3470, 400], [3474, 506], [3352, 506]], 0.09, 0.012, [[[3376, 412], [3440, 412], [3444, 496], [3376, 496]]]),
];

/** 몸통 옆면에 도드라진 판 */
const buildPanels = () => [
  ...plate([[2064, 492], [2310, 492], [2310, 548], [2282, 578], [2108, 578], [2064, 548]], BODY, 0.005),
  ...plate([[2598, 584], [2872, 584], [2872, 668], [2760, 684], [2704, 740], [2690, 850], [2706, 926], [2524, 968], [2496, 870], [2540, 760], [2560, 640]], BODY, 0.005),
];

/** 위쪽 긴 레일과 앞쪽 새장 속의 어두운 속살 */
const buildRail = () => [
  rail(mirrored([[0.042, 311], [0.05, 316], [0.05, 328], [0.04, 332], [0.066, 337], [0.066, 350], [0.05, 356]]), 2020, 3462, 0.004),
  rail(mirrored([[0.05, 350], [0.05, 388]]), 2030, 2700, 0.004),
  rail(mirrored([[0.04, 350], [0.04, 424]]), 2680, 3450, 0.004),
];

/** 새장 속의 통과 그것을 문 고리 */
const buildGas = () => [
  tube([[2640, 0], [2640, 0.024], [2756, 0.024], [2806, 0.045], [2930, 0.045], [2934, 0.04], [3300, 0.04], [3304, 0.048], [3440, 0.048], [3440, 0]], Y(GAS_PX)),
];
const buildHoops = () => [2835, 2965, 3125, 3265].flatMap((px) => [
  box(px - 11, 356, px + 11, 506, 0.066, 0.006),
  ...sides((side) => [screw(px, 470, side * 0.068, 0.013)]),
]);

/** 총열 아래를 감싼 검은 덮개 */
const buildHandguard = () => [
  rail(mirrored([[0.112, 602], [0.12, 612], [0.12, 678], [0.108, 712], [0.082, 740], [0.05, 756]]), 2894, 3488, 0.01),
  rail(mirrored([[0.114, 610], [0.124, 620], [0.124, 682], [0.112, 714], [0.084, 738], [0.05, 746]]), 3392, 3498, 0.012),
  box(3000, 740, 3300, 778, 0.07, 0.014),
];

/** 앞손잡이: 세로로 선 통. 손가락이 닿는 뒤쪽에 골이 패어 있다 */
function buildForegrip() {
  const [top, bottom, radius] = [740, 1204, 0.105];
  const rows = Array.from({ length: 117 }, (_, i) => top + 4 * i);
  const profile = rows.map((py) => new THREE.Vector2(radius - 0.026 * (1 - Math.sqrt(1 - smoothEdge(py, bottom) ** 2)), Y(py)));
  const g = new THREE.LatheGeometry([...profile, new THREE.Vector2(0, Y(bottom))], 56);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const py = 960 - p.getY(i) * SCALE;
    const angle = Math.atan2(p.getZ(i), p.getX(i)); // 0 이 앞, π 가 뒤
    const groove = Math.max(...[986, 1036, 1086].map((at) => 1 - smooth(Math.abs(py - at), 7, 15)));
    const depth = groove * (0.026 * smooth(-Math.cos(angle), 0.45, 0.75) + 0.008 * smooth(Math.cos(angle), 0.7, 0.9));
    const keep = 1 - depth / radius;
    p.setX(i, p.getX(i) * keep);
    p.setZ(i, p.getZ(i) * keep * 0.86);
  }
  return [g.translate(X(3155), 0, 0)];
}
const smoothEdge = (py, bottom) => Math.min(1, Math.max(0, (py - (bottom - 26)) / 26));

/** 방아쇠울 안쪽 */
const GUARD = smoothOutline([[2036, 860], [2052, 826], [2086, 806], [2200, 804], [2312, 806], [2320, 822], [2296, 890], [2276, 940], [2256, 952], [2150, 953],
  [2064, 951], [2046, 928]], 90);

/** 검은 아래 몸통과 방아쇠울 */
const buildLower = () => [
  slab([[1466, 600], [1830, 620], [1830, 646], [2400, 646], [2420, 700], [2420, 806], [1774, 806], [1768, 764], [1740, 730], [1704, 718], [1606, 718],
    [1600, 726], [1486, 726], [1466, 706]], LOWER, 0.014),
  slab([[1980, 780], [2424, 780], [2456, 926], [2322, 926], [2292, 968], [2264, 982], [2046, 982], [2016, 966], [2004, 900]], 0.056, 0.012, [GUARD]),
  // 삽입구 뒤의 받침
  slab([[2330, 780], [2424, 780], [2456, 924], [2322, 924], [2314, 900]], 0.086, 0.012),
];

const buildGrip = () => [
  slab([[1776, 770], [1990, 770], [2008, 800], [2014, 880], [2020, 958], [2002, 982], [1938, 1008], [1910, 1040], [1842, 1202], [1846, 1262], [1836, 1302],
    [1816, 1326], [1790, 1326], [1574, 1226], [1564, 1204], [1600, 1120], [1700, 912], [1766, 800]], GRIP, 0.016,
  [[[1702, 1082], [1758, 1228], [1744, 1254], [1652, 1212]]]),
  // 구멍 속의 얇은 막
  slab([[1700, 1060], [1780, 1240], [1760, 1270], [1630, 1220]], 0.05, 0.004, [[[1704, 1128], [1736, 1210], [1680, 1188]]]),
];
/** 손잡이 옆면의 고무 판 */
const buildInlay = () => plate(smoothOutline([[1812, 850], [1880, 838], [1972, 876], [1984, 936], [1916, 984], [1872, 1040], [1814, 1186], [1782, 1186], [1734, 1060],
  [1750, 984]], 60), GRIP, 0.006, 0.004);

/** 앞으로 휜 탄창. 앞쪽 절반이 한 단 두껍다 */
const buildMagazine = () => [
  slab([[2484, 990], [2780, 920], [2800, 962], [2900, 1280], [2996, 1588], [2990, 1616], [2930, 1642], [2728, 1702], [2706, 1690], [2600, 1390]], 0.07, 0.016),
  slab([[2648, 960], [2780, 928], [2800, 966], [2896, 1282], [2990, 1590], [2982, 1612], [2926, 1636], [2826, 1662], [2800, 1560], [2716, 1240]], 0.082, 0.012),
  ...plate([[2520, 1010], [2622, 986], [2690, 1240], [2772, 1570], [2720, 1590], [2620, 1330]], 0.07, 0.006, 0.004),
];

/** 가늠자와 가늠쇠 */
const buildSights = () => [
  box(2056, 300, 2146, 326, 0.052, 0.006),
  new THREE.CylinderGeometry(0.038, 0.038, 0.076, 28).rotateX(Math.PI / 2).translate(X(2100), Y(266), 0),
  ...sides((side) => [new THREE.CylinderGeometry(0.026, 0.03, 0.02, 24).rotateX(side * Math.PI / 2).translate(X(2100), Y(266), side * 0.046)]),
  box(3270, 296, 3392, 322, 0.05, 0.006),
  slab([[3276, 304], [3278, 250], [3290, 222], [3310, 216], [3322, 240], [3318, 304]], 0.024, 0.006),
];

/** 밝은 강철: 가늠쇠 덮개, 노리쇠, 총구, 가는 줄들 */
const buildSteel = () => [
  pipe(3300, 3386, 0.046, 0.036, Y(262)),
  box(3334, 262, 3350, 306, 0.006, 0.002),
  box(3304, 288, 3390, 304, 0.04, 0.005),
  ...plate([[2328, 460], [2566, 460], [2566, 486], [2548, 486], [2541, 496], [2532, 486], [2522, 496], [2512, 486], [2328, 486]], BODY, 0.004),
  ...plate([[2332, 522], [2566, 522], [2566, 536], [2332, 536]], BODY, 0.004),
  ...plate([[2932, 434], [3298, 434], [3298, 446], [2932, 446]], 0.04, 0.012, 0.002),
  ...plate([[2716, 1672], [2826, 1640], [2830, 1650], [2720, 1684]], 0.07, 0.014, 0.002),
  ...plate([[2906, 602], [3482, 602], [3482, 611], [2906, 611]], 0.114, 0.007, 0.002),
  // 삽입구 위 단추의 받침 턱
  ...plate([[2416, 740], [2476, 740], [2518, 720], [2522, 730], [2482, 754], [2420, 754]], BODY, 0.005, 0.002),
  pipe(3400, 3512, 0.062, BORE, BARREL_Y),
  ...sides((side) => [screw(2235, 688, side * LOWER, 0.013), screw(2785, 1588, side * 0.076, 0.009), screw(2938, 652, side * 0.12, 0.011), screw(1552, 626, side * 0.1, 0.012)]),
];

/** 어두운 홈과 조작부 */
const buildDark = () => [
  // 탄피 나오는 자리
  ...plate([[2318, 448], [2576, 448], [2576, 546], [2318, 546]], BODY, 0.001, 0.0005),
  ...plate(pill(2334, 2520, 692, 48), BODY, 0.003, 0.001),
  ...plate([[2098, 730], [2262, 730], [2262, 744], [2098, 744]], LOWER, 0.003, 0.001),
  ...plate(pill(1892, 2070, 706, 68), LOWER, 0.002, 0.001),
  tube([[3476, 0.062], [3476, 0.07], [3496, 0.07], [3496, 0.062]], BARREL_Y),
  trigger([[2116, 786, 52], [2110, 836, 46], [2116, 886, 34], [2126, 916, 26], [2138, 944, 16]], 0.034),
];

/** 조정간, 탄창 멈치, 핀 */
const buildControls = () => [
  ...plate(pill(2348, 2502, 696, 34), BODY, 0.012, 0.005),
  ...plate([[1906, 676], [2024, 676], [2054, 696], [2058, 724], [2034, 754], [1996, 754], [1938, 792], [1924, 786], [1950, 730], [1906, 716]], LOWER, 0.014, 0.005),
  ...plate([[2098, 748], [2262, 748], [2262, 768], [2098, 768]], LOWER, 0.007),
  ...sides((side) => [
    screw(2016, 716, side * (LOWER + 0.012), 0.022), ring(2300, 696, side * LOWER, 0.018, 0.005), screw(2300, 696, side * (LOWER - 0.004), 0.012),
    ring(2235, 688, side * (LOWER + 0.002), 0.017, 0.004), screw(1878, 750, side * (LOWER - 0.004), 0.011), screw(1526, 494, side * 0.102, 0.012),
    ring(522, 766, side * 0.02, 0.026, 0.009),
  ]),
];

const DEFAULT_DECALS = [
  ['maker', 0.19, 0.028, 2618, 812, BODY + 0.0075],
  ['model', 0.2, 0.0215, 2186, 536, BODY + 0.0075],
  ['marks', 0.12, 0.021, 2806, 626, BODY + 0.0075],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.body] 국방색 몸통과 탄창 삽입구
 * @param {string} [options.panels] 몸통 옆면에 도드라진 판
 * @param {string} [options.rear] 삼각 창이 난 뒤쪽 덮개
 * @param {string} [options.lattice] 창 안쪽 뼈대
 * @param {string} [options.lower] 아래 몸통과 방아쇠울
 * @param {string} [options.stock] 개머리판
 * @param {string} [options.butt] 어깨에 닿는 판
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.inlay] 손잡이 옆의 고무 판
 * @param {string} [options.handguard] 총열 아래 덮개
 * @param {string} [options.foregrip] 앞손잡이
 * @param {string} [options.rail] 위쪽 레일
 * @param {string} [options.gas] 새장 속의 통
 * @param {string} [options.hoops] 통을 문 고리
 * @param {string} [options.sights] 가늠자와 가늠쇠
 * @param {string} [options.magazine] 탄창
 * @param {string} [options.steel] 밝은 강철
 * @param {string} [options.dark] 홈과 방아쇠
 * @param {string} [options.controls] 조정간과 핀
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildSaratogaParts({
  body = 'green', panels = body, rear = 'polymer', lattice = body, lower = 'polymer', stock = 'polymer', butt = 'rubber', grip = lower, inlay = 'rubber',
  handguard = 'polymer', foregrip = handguard, rail: top = 'polymer', gas = body, hoops = body, sights = 'polymer', magazine = 'magazine', steel = 'steel',
  dark = 'dark', controls = lower, decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['body', body, buildBody(), 1],
    ['panels', panels, buildPanels(), 1],
    ['rear', rear, buildRear(), 0.7],
    ['lattice', lattice, buildLattice(), 0.7],
    ['lower', lower, buildLower(), 0.7],
    ['stock', stock, buildStock(), 0.7],
    ['butt', butt, buildButt(), 0.4],
    ['grip', grip, buildGrip(), 0.7],
    ['inlay', inlay, buildInlay(), 0.3],
    ['handguard', handguard, buildHandguard(), 0.7],
    ['foregrip', foregrip, buildForegrip(), 0.7],
    ['rail', top, buildRail(), 0.7],
    ['gas', gas, buildGas(), 0.6],
    ['hoops', hoops, buildHoops(), 0.6],
    ['sights', sights, buildSights(), 0.5],
    ['magazine', magazine, buildMagazine(), 0.7],
    ['steel', steel, buildSteel(), 0.4],
    ['dark', dark, buildDark(), 0.5],
    ['controls', controls, buildControls(), 0.5],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.16, strength: 1.7 });

  parts.push({ name: 'void', geometry: finish(plug(3401, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({
    name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => place(sheet, ...item))).toNonIndexed(), material: { surface: 'decal' },
  });
  return parts;
}

export async function writeSaratoga(outputPath) {
  const { decal, ...surfaces } = await buildSaratogaTextures();
  await writeModel(outputPath, 'saratoga', buildSaratogaParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/saratoga.glb');
  await writeSaratoga(output);
  const { size } = await stat(output);
  console.log(`models/saratoga.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
