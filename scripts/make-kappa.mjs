// 쓰나미 카파 모델 만들기: 도형을 조립해 models/kappa.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:kappa 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildKappaTextures, DECALS } from './kappa-textures.mjs';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 10배로 키운 그림에서 잰 위치를 그대로 쓰고, 900화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 900;
const X = (px) => (px - 1950) / SCALE;
const Y = (py) => (850 - py) / SCALE;
const BODY_HALF = 0.12;
export const SHELL_HALF = 0.155; // 앞쪽 몸통
const COWL_HALF = 0.15; // 위에 얹힌 조준 장치
const GRIP_HALF = 0.14;
const LEAN = 0.4; // 손잡이가 뒤로 누운 각도

export const shapes = createShapes(X, Y);
const { slab, screw, box, rail, ring, place, tube, pipe, plug, trigger } = shapes;
export const sides = (make) => both((side) => make(side)).flat();

/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
export const plate = (outline, z, thickness = 0.02, bevel = 0.004) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);

/** 앞에서 본 둥근 네모 단면 [z, 화소 y] */
export function rounded(half, top, bottom, radius) {
  const r = radius * SCALE;
  const corner = (z, py, from) => Array.from({ length: 9 }, (_, i) => {
    const angle = from + ((i / 8) * Math.PI) / 2;
    return [z + radius * Math.sin(angle), py - r * Math.cos(angle)];
  });
  const right = [...corner(half - radius, top + r, 0), ...corner(half - radius, bottom - r, Math.PI / 2)];
  return [...right, ...right.map(([z, py]) => [-z, py]).reverse()];
}

/** 뒤로 뻗은 몸체와 방아쇠울 */
const buildFrame = () => [
  slab([
    [668, 696], [1900, 696], [1900, 830], [1500, 842], [1130, 850], [1092, 822], [796, 822], [788, 838], [672, 838], [670, 784], [690, 762], [668, 742],
  ], BODY_HALF, 0.02),
  // 손잡이 위의 두툼한 자리
  slab([[1120, 740], [1500, 740], [1486, 800], [1462, 880], [1440, 897], [1300, 897], [1250, 884], [1130, 880]], BODY_HALF + 0.012, 0.012),
  // 손잡이 앞 기둥
  slab([[1240, 860], [1470, 820], [1620, 800], [1622, 846], [1604, 852], [1580, 910], [1534, 1064], [1240, 980]], 0.105, 0.016),
  // 방아쇠울: 뒤가 트여 있다
  slab([
    ...smoothOutline([[1732, 1156], [1738, 1140], [1800, 1141], [1884, 1146], [1894, 1138], [1950, 985], [1948, 940], [1928, 896], [1884, 868],
      [1806, 840], [1720, 836], [1560, 840], [1560, 780], [1720, 770], [1900, 770], [2060, 846], [2112, 918], [2160, 950], [2136, 1000], [2052, 1246], [2030, 1262], [1900, 1222], [1745, 1176]], 150),
  ], 0.085, 0.016),
];

/** 몸체 위쪽을 따라가는 얇은 띠 */
const buildTrim = () => [
  box(666, 678, 1900, 696, BODY_HALF + 0.004, 0.004),
  // 방아쇠울 아래 안쪽의 닳은 면
  slab([[1764, 1138], [1884, 1142], [1944, 1184], [1930, 1190]], 0.066, 0.002),
];

const GRIP = [
  [1130, 860], [1300, 860], [1480, 960], [1484, 1060], [1462, 1180], [1456, 1230], [1468, 1298], [1452, 1326], [1392, 1368], [1376, 1404], [1384, 1480],
  [1384, 1514], [1330, 1548], [1294, 1600], [1012, 1520], [950, 1548], [854, 1510], [866, 1430], [902, 1310], [1010, 1100],
];

const buildGrip = () => [
  slab(smoothOutline(GRIP, 150), GRIP_HALF, 0.045),
  // 손가락 위를 덮는 돌기
  slab([[1250, 966], [1652, 1104], [1650, 1130], [1634, 1156], [1560, 1138], [1500, 1146], [1440, 1190], [1300, 1160]], 0.1, 0.014),
  // 미끄럼을 막는 돋은 점
  ...sides((side) => Array.from({ length: 8 }, (_, row) => (row < 4 ? [0, 1, 2, 3] : [2, 3]).map((column) =>
    new THREE.SphereGeometry(0.0115, 10, 6).scale(1, 1, 0.8)
      .translate(X(1200 + 52 * column - 22 * row), Y(1020 + 21.5 * column + 52 * row), side * GRIP_HALF))).flat()),
];

/** 손잡이 밑마개 */
const buildCap = () => [
  slab([
    [858, 1500], [950, 1538], [1012, 1510], [1290, 1592], [1284, 1640], [1297, 1690], [1288, 1712], [1230, 1755], [1160, 1755], [1110, 1735],
    [1090, 1700], [1000, 1670], [955, 1685], [850, 1650], [830, 1620], [840, 1560],
  ], GRIP_HALF + 0.006, 0.026),
];

/** 등판: 빛나는 긴 판. 질감 좌표를 판의 길이와 높이에 맞춘다 */
function buildPanel() {
  const [left, top, right, bottom] = [986, 560, 2206, 672];
  const g = finish(box(left, top, right, bottom, BODY_HALF - 0.004, 0.008), 1);
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  const portion = (v, from, to) => Math.min(0.998, Math.max(0.002, (v - from) / (to - from)));
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, portion(p.getX(i), X(left), X(right)), portion(p.getY(i), Y(top), Y(bottom)));
  return g;
}

/** 앞쪽 몸통 */
const buildShell = () => [
  slab([[1868, 600], [2196, 594], [2262, 560], [2700, 560], [2700, 936], [2180, 938], [2126, 926], [2060, 838], [1960, 806], [1868, 790]], SHELL_HALF, 0.018),
];

/** 몸통 옆의 육각 덮개 */
const buildBadge = () =>
  plate([[2378, 656], [2712, 656], [2724, 742], [2806, 742], [2806, 778], [2716, 852], [2364, 852], [2298, 792], [2298, 734]], SHELL_HALF + 0.026, 0.05, 0.01);

/** 육각 덮개의 윗면과 앞쪽 걸쇠 */
const buildBadgeTop = () => [
  slab([[2404, 582], [2668, 580], [2722, 602], [2772, 622], [2776, 634], [2724, 640], [2706, 662], [2370, 662]], SHELL_HALF + 0.03, 0.022),
  ...plate([[2726, 706], [2786, 706], [2812, 736], [2726, 740]], SHELL_HALF + 0.036, 0.05, 0.008),
];

/** 은빛 모서리 */
const buildSilver = () => [
  slab([[1870, 582], [2196, 580], [2264, 546], [2392, 546], [2340, 630], [2226, 630], [2186, 606], [1870, 606]], SHELL_HALF + 0.008, 0.01),
  slab([[1872, 638], [2194, 638], [2210, 646], [2196, 670], [1872, 670]], SHELL_HALF + 0.008, 0.009),
  // 육각 덮개를 두른 변
  ...plate([[2262, 806], [2276, 794], [2368, 868], [2656, 870], [2656, 898], [2362, 898]], SHELL_HALF + 0.02, 0.04, 0.006),
  ...plate([[2284, 738], [2284, 722], [2378, 628], [2396, 634]], SHELL_HALF + 0.018, 0.03, 0.004),
];

/** 조준 장치의 받침, 뒤 막대, 뼈대 */
const buildMount = () => [
  slab([[2262, 556], [2338, 466], [2430, 466], [2470, 420], [2780, 430], [2764, 460], [2656, 578], [2262, 578]], 0.115, 0.01),
  slab([[1668, 206], [1684, 190], [1766, 172], [2240, 168], [2240, 236], [1668, 236]], 0.12, 0.014),
  slab([[1772, 280], [2240, 280], [2520, 430], [2400, 470], [2290, 520], [2160, 525], [1980, 420], [1792, 386], [1772, 366]], 0.095, 0.01),
];

/** 조준 장치의 큰 덮개 */
const buildCowl = () => [
  slab([[2206, 170], [2540, 162], [2760, 184], [2980, 290], [2980, 372], [2926, 448], [2604, 450], [2540, 430], [2206, 240]], COWL_HALF, 0.024),
];

const buildDark = () => [
  // 등판 뒤 마개와 등판 아래의 턱
  box(664, 562, 990, 684, BODY_HALF, 0.01),
  box(984, 662, 1880, 684, BODY_HALF - 0.002, 0.004),
  ...[1300, 1570, 1830].map((px) => slab([[px - 60, 670], [px - 36, 648], [px + 36, 648], [px + 60, 670]], BODY_HALF, 0.004)),
  // 몸체 옆을 지나는 골
  ...plate([[680, 762], [1080, 762], [1140, 806], [680, 818]], BODY_HALF + 0.003, 0.02),
  ...plate([[1180, 700], [1690, 700], [1690, 712], [1180, 712]], BODY_HALF + 0.004, 0.02),
  ...plate([[1492, 770], [1868, 770], [1868, 798], [1480, 798]], BODY_HALF + 0.003, 0.02),
  // 손잡이와 밑마개 사이
  slab([[880, 1480], [1280, 1560], [1270, 1620], [880, 1560]], GRIP_HALF - 0.016, 0.01),
  // 은빛 띠 사이와 육각 덮개 둘레
  slab([[1870, 600], [2200, 600], [2210, 644], [1870, 644]], SHELL_HALF + 0.001, 0.004),
  slab([[2400, 566], [2700, 566], [2812, 700], [2822, 782], [2742, 878], [2360, 878], [2262, 796], [2262, 726]], SHELL_HALF + 0.004, 0.004),
  // 육각 덮개 앞의 걸쇠
  slab([[2722, 634], [2784, 634], [2800, 690], [2800, 712], [2722, 712]], SHELL_HALF + 0.022, 0.012),
  // 조준 장치 뒤 막대의 아래쪽
  slab([[1672, 228], [2240, 228], [2240, 288], [1748, 288], [1700, 272], [1674, 248]], 0.123, 0.012),
  slab([[2190, 232], [2240, 232], [2560, 420], [2900, 440], [2900, 462], [2540, 462], [2190, 290]], 0.125, 0.006),
  // 뼈대의 움푹한 자리
  ...plate([[2016, 420], [2052, 368], [2116, 368], [2074, 440]], 0.097, 0.02),
  ...plate([[2120, 446], [2166, 402], [2206, 402], [2266, 470], [2244, 500], [2166, 494]], 0.097, 0.02),
  ...plate([[2240, 378], [2300, 366], [2404, 414], [2380, 440], [2300, 440]], 0.097, 0.02),
  ...sides((side) => [
    screw(1972, 335, side * 0.089, 0.032), screw(2180, 335, side * 0.089, 0.032),
    ...[[2424, 808], [2534, 808], [2646, 808]].map(([px, py]) => screw(px, py, side * (SHELL_HALF + 0.018), 0.009)),
  ]),
];

const buildBright = () => [
  // 받침의 닳은 모서리
  slab([[2264, 552], [2330, 458], [2428, 458], [2460, 416], [2476, 428], [2436, 476], [2338, 476], [2282, 552]], 0.119, 0.004),
  ...plate([[2168, 844], [2212, 844], [2212, 854], [2168, 854]], SHELL_HALF + 0.002),
  ...plate([[2168, 900], [2212, 900], [2212, 908], [2168, 908]], SHELL_HALF + 0.002),
  ...plate([[2670, 868], [2742, 868], [2736, 878], [2670, 878]], SHELL_HALF + 0.014),
  ...sides((side) => [
    ring(1972, 335, side * 0.097, 0.034, 0.006), ring(2180, 335, side * 0.097, 0.034, 0.006),
    ...[[2384, 694], [2688, 694], [2424, 822], [2534, 822], [2646, 822]].map(([px, py]) => screw(px, py, side * (SHELL_HALF + 0.018), 0.008)),
  ]),
];

/** 방아쇠와 그 뒤의 안전장치 */
const buildTrigger = () => [
  trigger([[1752, 826, 50], [1722, 910, 58], [1712, 975, 54], [1728, 1035, 44], [1760, 1080, 22]], 0.056),
];
const buildTriggerBlock = () => [
  slab([[1606, 820], [1716, 820], [1700, 960], [1668, 1004], [1610, 1004]], 0.046, 0.01),
];

/** 카파의 앞부분: 옆으로 창이 난 총구 덮개와 조준 장치의 머리 */
export function buildFront({ body, shell, silver, bright, dark }) {
  return {
    bore: { deep: 2980, y: 755, radius: 0.047 },
    parts: [
      ['housing', body, [
        slab([[2690, 650], [2962, 650], [2962, 1010], [2690, 1016]], SHELL_HALF - 0.004, 0.018),
        slab([[2900, 824], [3184, 824], [3184, 888], [3060, 1004], [2900, 1012]], SHELL_HALF - 0.004, 0.018),
        box(2900, 650, 3184, 700, SHELL_HALF - 0.004, 0.012),
        // 총구 앞판
        rail(rounded(SHELL_HALF - 0.004, 650, 892, 0.024), 3110, 3185, 0.012, [[755, 0.074]]),
      ], 1],
      ['housing-top', silver, [slab([[2776, 636], [3178, 636], [3184, 644], [3180, 664], [2776, 664]], SHELL_HALF, 0.008)], 0.8],
      ['barrel', bright, [
        pipe(2880, 3182, 0.066, 0.047, Y(755)),
        ...plate([[2940, 826], [3126, 826], [3126, 838], [2940, 838]], SHELL_HALF + 0.002),
        ...plate([[3108, 706], [3118, 706], [3118, 818], [3108, 818]], SHELL_HALF),
      ], 0.6],
      ['underside', 'indigo', [slab([[2160, 926], [2720, 926], [2720, 1016], [2190, 1018], [2184, 990], [2160, 980]], 0.13, 0.012)], 0.8],
      ['hood', silver, [slab([[2530, 158], [2822, 158], [3076, 250], [3086, 316], [2960, 316], [2540, 200]], 0.1, 0.02)], 0.8],
      ['nose', shell, [slab([[2960, 312], [3092, 312], [3185, 350], [3185, 484], [2960, 484]], 0.12, 0.016)], 1],
      ['nose-dark', dark, [
        slab([[2740, 446], [3060, 440], [3180, 470], [3180, 532], [3158, 570], [3148, 624], [2872, 632], [2870, 600], [2832, 590], [2826, 522], [2862, 500], [2770, 474]], 0.11, 0.012),
        slab([[2930, 440], [2990, 372], [3030, 372], [2990, 450]], 0.135, 0.006),
        // 조준 렌즈의 테
        tube([[3170, 0.03], [3170, 0.058], [3196, 0.058], [3200, 0.054], [3200, 0.042], [3184, 0.036]], Y(420)),
        ...plate([[2900, 588], [3068, 588], [3068, 616], [2900, 616]], 0.114, 0.02),
      ], 0.6],
      ['contact', 'copper', plate([[2880, 498], [3040, 494], [3040, 520], [2880, 524]], 0.118, 0.03), 0.4],
      ['lens', 'glass', [tube([[3186, 0.04], [3192, 0.024], [3194, 0]], Y(420))], 0.4],
    ],
  };
}

const DEFAULT_DECALS = [
  ['cowl', 660 / SCALE, 260 / SCALE, 2630, 310, COWL_HALF + 0.002],
  ['rear', 210 / SCALE, 55 / SCALE, 818, 624, BODY_HALF + 0.002],
  ['label', 200 / SCALE, 28 / SCALE, 2540, 692, SHELL_HALF + 0.028],
  ['dash', 42 / SCALE, 16 / SCALE, 1898, 342, 0.097],
  ['emblem', 96 / SCALE, 160 / SCALE, 1092, 1310, GRIP_HALF + 0.002, LEAN],
];

/**
 * 변형 모델은 바꿀 표면 이름과 앞부분만 넘긴다
 * @param {object} [options]
 * @param {string} [options.body] 뒤쪽 몸체
 * @param {string} [options.guard] 방아쇠울까지 이어지는 몸체 (생략하면 body)
 * @param {string} [options.shell] 앞쪽 몸통과 조준 장치
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.cap] 손잡이 밑마개
 * @param {string} [options.silver] 닳은 은빛 모서리
 * @param {string} [options.badge] 몸통 옆의 육각 덮개
 * @param {string} [options.badgeTop] 육각 덮개의 윗면
 * @param {string} [options.bright] 방아쇠와 잔 부품
 * @param {string} [options.dark] 검은 부품
 * @param {string} [options.panel] 등판
 * @param {string} [options.blade] 방아쇠
 * @param {string} [options.block] 방아쇠 뒤의 안전장치
 * @param {typeof buildFront} [options.front] 앞부분. 표면 이름을 받아 부품 [이름, 표면, 도형, 질감 크기] 과 총구 위치를 돌려준다
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildKappaParts({
  body = 'body', shell = 'shell', grip = 'rubber', cap = grip, silver = 'silver', badge = shell, badgeTop = silver, bright = 'bright',
  dark = 'dark', panel = 'light', blade = bright, block = dark, front = buildFront, decals = DEFAULT_DECALS,
} = {}) {
  const { bore, parts: frontParts } = front({ body, shell, silver, bright, dark });
  const parts = [
    ['frame', body, buildFrame(), 1],
    ['trim', bright, buildTrim(), 0.8],
    ['grip', grip, buildGrip(), 1],
    ['cap', cap, buildCap(), 1],
    ['shell', shell, buildShell(), 1],
    ['silver', silver, buildSilver(), 0.8],
    ['badge', badge, buildBadge(), 1],
    ['badge-top', badgeTop, buildBadgeTop(), 0.8],
    ['mount', shell, buildMount(), 1],
    ['cowl', shell, buildCowl(), 1],
    ['dark', dark, buildDark(), 0.6],
    ['bright', bright, buildBright(), 0.6],
    ['trigger', blade, buildTrigger(), 0.4],
    ['trigger-block', block, buildTriggerBlock(), 0.4],
    ...frontParts,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  parts.push({ name: 'panel', geometry: buildPanel(), material: { surface: panel } });
  shade(parts.map((part) => part.geometry));

  parts.push({ name: 'void', geometry: finish(plug(bore.deep, bore.radius + 0.001, Y(bore.y)), 1), material: { surface: 'void' } });
  parts.push({
    name: 'decals',
    geometry: mergeGeometries(decals.flatMap((item) => place(DECALS, ...item))).toNonIndexed(),
    material: { surface: 'decal' },
  });
  return parts;
}

export { DEFAULT_DECALS, GRIP_HALF, LEAN, SCALE };

export async function writeKappa(outputPath) {
  const { decal, ...surfaces } = await buildKappaTextures();
  await writeModel(outputPath, 'kappa', buildKappaParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/kappa.glb');
  await writeKappa(output);
  const { size } = await stat(output);
  console.log(`models/kappa.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
