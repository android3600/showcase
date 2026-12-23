// 카오스 모델 만들기: 도형을 조립해 models/chaos.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:chaos 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildChaosTextures, DECALS } from './chaos-textures.mjs';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 10배로 키운 그림에서 잰 위치를 그대로 쓰고, 740화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 740;
const X = (px) => (px - 1900) / SCALE;
const Y = (py) => (900 - py) / SCALE;
const SLIDE_HALF = 0.155;
const FRAME_HALF = 0.172;
const GRIP_HALF = 0.178;
const MUZZLE = 3282; // 총구 끝
const BARREL_PX = 408;
const BARREL_Y = Y(BARREL_PX);
const BORE = 0.056;
const TORCH_PX = 864; // 총열 아래 전등의 높이

const { tube, block, slab, screw, box, rail, ring, place, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();

/** 위쪽 모서리를 깎은 단면 [z, 화소 y] */
const topSection = (bottom, top = 190, half = SLIDE_HALF) =>
  [[-half, bottom], [half, bottom], [half, top + 34], [half - 0.06, top], [-half + 0.06, top], [-half, top + 34]];

/** 뒤쪽 끝을 아래로 갈수록 뒤로 눕힌다 */
function slant(geometry, limit, amount) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) if (p.getX(i) < X(limit)) p.setX(i, p.getX(i) - (Y(190) - p.getY(i)) * amount);
  return geometry;
}

/** 붉은 덮개. 뒤쪽이 비스듬하고 앞쪽 아래가 한 단 파였다 */
const buildSlide = () => [
  slant(rail(topSection(428), 1035, 2770, 0.008), 1200, 0.66),
  rail(topSection(384), 2760, 2958, 0.008),
  ...[1290, 2525].map((px) => box(px - 27, 384, px + 27, 446, SLIDE_HALF + 0.008, 0.006)),
  slab([[1050, 293], [1390, 293], [1384, 301], [1044, 301]], SLIDE_HALF + 0.005, 0.003),
  slab([[1024, 334], [1366, 334], [1360, 344], [1017, 344]], SLIDE_HALF + 0.005, 0.003),
];

/** 덮개 뒤로 튀어나온 검은 꼬리와 화살 모양 돌기, 앞쪽 검은 덩어리 */
const buildCore = () => [
  slab([[566, 236], [582, 222], [1080, 222], [1080, 450], [655, 450], [615, 420], [580, 415], [566, 400]], 0.112, 0.014),
  ...[574, 634, 694].map((a) => slab(
    [[a, 224], [a + 38, 224], [a + 98, 286], [a + 98, 384], [a + 60, 446], [a + 24, 446], [a + 62, 380], [a + 62, 292]], 0.142, 0.012,
  )),
  rail(topSection(507, 200, 0.16), 2952, 3242, 0.012, [[BARREL_PX, 0.1]]),
  box(1000, 425, 3056, 462, 0.146, 0.004),
  box(2700, 380, 2960, 430, 0.14, 0.004),
  slab([[1548, 427], [1562, 405], [1780, 407], [1910, 427]], SLIDE_HALF + 0.005, 0.004),
  // 앞쪽 옆판과 그 위의 긴 홈
  box(2440, 456, 3064, 562, 0.152, 0.006),
  box(2540, 494, 2960, 518, 0.158, 0.005),
];

/** 방아쇠울 안쪽 (찍은 점) */
const GUARD_POINTS = [[1450, 652], [1645, 652], [1695, 674], [1722, 715], [1722, 815], [1695, 856], [1645, 880], [1465, 880], [1418, 850], [1403, 805],
  [1403, 705], [1416, 670]];
const GUARD = smoothOutline(GUARD_POINTS);
/** 방아쇠울 안쪽을 두른 검은 테의 바깥쪽 */
const GUARD_RIM = smoothOutline(GUARD_POINTS.map(([x, y]) => [x + Math.sign(x - 1562) * 15, y + Math.sign(y - 766) * 15]));
/** 방아쇠울 앞의 탄창 멈치 자리 */
const LATCH = [[1790, 702], [2008, 702], [2030, 724], [2030, 792], [2000, 836], [1790, 836]];

/** 꼬리부터 총구 아래까지 이어지는 붉은 몸체. 방아쇠울은 손가락이 들어가게 얇다 */
const buildFrame = () => [
  slab([
    [634, 512], [672, 470], [694, 458], [955, 458], [962, 520], [984, 540], [1110, 540], [1126, 520], [1132, 458],
    [2114, 458], [2116, 562], [2132, 580], [2284, 580], [2298, 562], [2302, 458], [2450, 458], [2454, 544], [2466, 558], [3046, 558], [3060, 546],
    [3062, 506], [3250, 506], [3248, 700], [3240, 752], [2390, 752], [2330, 776], [2270, 840], [2190, 920], [2094, 1004], [2068, 1016], [1746, 1016],
    [1742, 636], [1180, 636], [1150, 668], [830, 668], [792, 620], [740, 596], [652, 582], [634, 566],
  ], FRAME_HALF, 0.024, [LATCH]),
  slab([[1150, 610], [1820, 610], [1820, 1012], [1642, 1012], [1592, 952], [1400, 946], [1320, 938], [1240, 860], [1180, 700]], 0.085, 0.022, [GUARD_RIM]),
  // 손잡이 목에서 방아쇠울로 좁아지는 자리
  slab([[1150, 610], [1372, 610], [1372, 928], [1320, 936], [1240, 860], [1180, 700]], 0.13, 0.04),
  box(1964, 708, 2024, 830, 0.156, 0.012),
];

/** 몸체의 파인 자리를 채우는 검은 속과 방아쇠울 테두리 */
function buildRecess() {
  return [
    box(940, 440, 1140, 556, 0.138, 0.004),
    box(2104, 440, 2310, 596, 0.138, 0.004),
    box(1776, 690, 2044, 850, 0.125, 0.004),
    ...Array.from({ length: 5 }, (_, i) => box(1800 + i * 32, 710, 1824 + i * 32, 828, 0.15, 0.006)),
    slab(smoothOutline(GUARD_POINTS.map(([x, y]) => [x + Math.sign(x - 1562) * 20, y + Math.sign(y - 766) * 20])), 0.08, 0.008, [GUARD]),
    // 기울어진 조정 단추의 바탕
    tilted(150, 122, 0.19),
  ];
}

/** 방아쇠 뒤쪽 위, 비스듬히 앉은 조정 단추의 조각. dy 는 가운데에서 내려온 거리(화소) */
function tilted(width, height, half, dy = 0) {
  const g = block(0, -dy / SCALE, 0, width / SCALE, height / SCALE, 2 * half, 0.012);
  return g.rotateZ(-0.3).translate(X(1300), Y(584), 0);
}

/** 은빛 가로살과 핀, 덮개 아래의 가는 선 */
const buildSteel = () => [
  ...[466, 487, 508].map((py) => box(972, py, 1112, py + 9, 0.16, 0.003)),
  ...[488, 509, 530, 551].map((py) => box(2142, py, 2276, py + 9, 0.16, 0.003)),
  ...[-38, -13, 13, 38].map((dy) => tilted(126, 9, 0.196, dy)),
  box(1170, 432, 2100, 441, 0.158, 0.003),
  box(820, 338, 1000, 357, 0.12, 0.004),
  ...both((side) => screw(1455, 586, side * (FRAME_HALF - 0.004), 0.024)),
  ...both((side) => screw(1945, 497, side * (FRAME_HALF - 0.004), 0.052)),
  slab([[1754, 519], [1762, 494], [1775, 474], [1788, 494], [1796, 519]], FRAME_HALF + 0.004, 0.003),
  ...both((side) => ring(910, 1030, side * GRIP_HALF, 0.05, 0.006)),
  ...both((side) => ring(948, 1276, side * GRIP_HALF, 0.05, 0.006)),
];

/** 가늠자와 가늠쇠, 방아쇠, 총열, 손잡이 나사 */
const buildDark = () => [
  box(1036, 178, 1206, 196, 0.075, 0.004),
  ...sides((side) => [box(1036, 163, 1206, 186, 0.026, 0.005).translate(0, 0, side * 0.048)]),
  box(3040, 186, 3190, 206, 0.05, 0.005),
  slab([[3056, 192], [3066, 168], [3092, 168], [3104, 178], [3112, 162], [3166, 162], [3176, 192]], 0.022, 0.005),
  pipe(3010, MUZZLE, 0.097, BORE, BARREL_Y),
  trigger([[1466, 636, 86], [1462, 692, 68], [1478, 756, 48], [1498, 812, 33], [1526, 850, 19]], 0.056),
  ...[[910, 1030, 0.7], [948, 1276, -0.42]].flatMap(([px, py, angle]) => sides((side) => [
    screw(px, py, side * (GRIP_HALF - 0.006), 0.046),
    block(0, 0, 0, 0.076, 0.012, 0.01, 0.003).rotateZ(angle).translate(X(px), Y(py), side * (GRIP_HALF + 0.005)),
  ])),
];

/** 총열 아래 전등 */
function buildTorch() {
  const [half, tall] = [0.15, 106]; // 단면의 절반 폭과 절반 높이(화소)
  const section = Array.from({ length: 40 }, (_, i) => {
    const angle = (i / 40) * 2 * Math.PI;
    const soft = (v) => Math.sign(v) * Math.abs(v) ** 0.55;
    return [soft(Math.cos(angle)) * half, TORCH_PX - soft(Math.sin(angle)) * tall];
  });
  return [
    rail(section, 2492, 3250, 0.03, [[TORCH_PX, 0.126]]),
    slab([[2262, 872], [2300, 812], [2350, 772], [2400, 760], [2500, 760], [2500, 906], [2262, 906]], 0.125, 0.012),
    slab([[2262, 916], [2500, 916], [2500, 968], [2290, 968], [2262, 950]], 0.118, 0.012),
  ];
}

/** 전등 옆 단추와 렌즈 테두리, 몸체로 이어지는 짧은 선 */
const buildTorchDark = () => [
  slab([[2952, 872], [2964, 846], [2996, 832], [3080, 832], [3112, 846], [3124, 872], [3112, 898], [3080, 912], [2996, 912], [2964, 898]], 0.156, 0.008),
  slab([[2256, 880], [2496, 880], [2496, 940], [2256, 940]], 0.108, 0.006),
  pipe(3150, 3246, 0.098, 0.08, Y(TORCH_PX)),
  slab([[2186, 902], [2214, 890], [2282, 930], [2276, 958], [2250, 950]], 0.05, 0.012),
  ...both((side) => screw(2304, 948, side * 0.118, 0.032)),
];

/** 손잡이. 목 부분은 가늘고 그 아래가 한 단 부풀었다 */
const buildGrip = () => [
  slab([[822, 650], [1160, 650], [1200, 700], [1236, 790], [1290, 890], [1290, 960], [796, 960], [816, 830]], 0.142, 0.03),
  slab([
    ...smoothOutline([
      [812, 850], [900, 838], [1100, 838], [1200, 852], [1280, 890], [1326, 942], [1300, 1022], [1240, 1066], [1216, 1112], [1218, 1190],
      [1196, 1226], [1152, 1262], [1150, 1320], [1128, 1410], [1098, 1492], [960, 1500], [760, 1500], [620, 1495], [574, 1470], [562, 1410],
      [586, 1320], [650, 1180], [724, 1010], [772, 910],
    ], 110),
  ], GRIP_HALF, 0.055),
];

/** 바닥이 울퉁불퉁한 붉은 탄창 받침 */
const buildMagazine = () => [
  slab([
    [574, 1482], [680, 1494], [748, 1482], [798, 1434], [1000, 1480], [1100, 1500], [1096, 1524], [1072, 1560], [1046, 1580], [1036, 1606],
    [1046, 1640], [1022, 1700], [986, 1744], [932, 1760], [890, 1750], [864, 1724], [830, 1736], [750, 1712], [730, 1686], [702, 1680],
    [676, 1696], [630, 1672], [596, 1630],
  ], GRIP_HALF + 0.006, 0.03),
  slab([[798, 1564], [1038, 1618], [1046, 1640], [1040, 1654], [800, 1598]], GRIP_HALF + 0.016, 0.01),
];

/** 손잡이와 받침에 파인 어두운 줄 */
const buildSeams = () => [
  slab([[822, 1316], [830, 1318], [802, 1432], [794, 1430]], GRIP_HALF + 0.002, 0.002),
  slab([[804, 1518], [958, 1550], [956, 1562], [802, 1532]], GRIP_HALF + 0.008, 0.002),
];

const DEFAULT_DECALS = [
  ['name', 1.46, 0.214, 1890, 318, SLIDE_HALF + 0.003],
  ['arrows', 0.16, 0.08, 2520, 306, SLIDE_HALF + 0.002],
  ['emblem', 0.155, 0.155, 2668, 304, SLIDE_HALF + 0.002],
  ['lines', 0.13, 0.0325, 1866, 664, FRAME_HALF + 0.002],
  ['lines', 0.29, 0.0725, 1876, 934, FRAME_HALF + 0.002],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.slide] 덮개를 칠할 표면 이름
 * @param {string} [options.frame] 몸체
 * @param {string} [options.magazine] 탄창 받침
 * @param {string} [options.core] 꼬리와 총구 쪽 덩어리
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.torch] 총열 아래 전등
 * @param {string} [options.steel] 은빛 가로살과 핀
 * @param {string} [options.accent] 가늠자, 방아쇠, 파인 자리
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildChaosParts({
  slide = 'paint', frame = slide, magazine = frame, core = 'frame', grip = 'grip', torch = 'torch', steel = 'steel', accent = 'dark',
  decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['slide', slide, buildSlide(), 1],
    ['core', core, buildCore(), 0.6],
    ['frame', frame, buildFrame(), 1],
    ['recess', accent, buildRecess(), 0.4],
    ['steel', steel, buildSteel(), 0.4],
    ['dark', accent, buildDark(), 0.4],
    ['torch', torch, buildTorch(), 0.6],
    ['torch-dark', accent, buildTorchDark(), 0.4],
    ['lens', steel, [tube([[3196, 0.082], [3206, 0.074], [3214, 0.05], [3218, 0]], Y(TORCH_PX))], 0.4],
    ['grip', grip, buildGrip(), 0.36],
    ['magazine', magazine, buildMagazine(), 0.8],
    ['seams', accent, buildSeams(), 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));

  parts.push({ name: 'void', geometry: finish(plug(3020, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({
    name: 'decals',
    geometry: mergeGeometries(decals.flatMap((plate) => place(sheet, ...plate))).toNonIndexed(),
    material: { surface: 'decal' },
  });
  return parts;
}

export async function writeChaos(outputPath) {
  const { decal, ...surfaces } = await buildChaosTextures();
  await writeModel(outputPath, 'chaos', buildChaosParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/chaos.glb');
  await writeChaos(output);
  const { size } = await stat(output);
  console.log(`models/chaos.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
