// 오마하 모델 만들기: 도형을 조립해 models/omaha.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:omaha 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildOmahaTextures, DECALS } from './omaha-textures.mjs';

// 10배로 키운 그림에서 잰 위치를 그대로 쓰고, 540화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 540;
const X = (px) => (px - 1900) / SCALE;
const Y = (py) => (900 - py) / SCALE;
const SLIDE_HALF = 0.142; // 푸른 슬라이드
const NOSE_HALF = 0.158; // 앞쪽 덮개
const FRAME_HALF = 0.176;
const RAIL_HALF = 0.168; // 총열 아래 옆판
const GRIP_HALF = 0.165;
const MUZZLE = 2920;
const BARREL_PX = 340;
const BARREL_Y = Y(BARREL_PX);
const BORE = 0.05;

const { block, slab, screw, box, rail, ring, place, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();

/** 위쪽 모서리를 깎은 단면 [z, 화소 y] */
const topSection = (bottom, top, half, cut = 0.045) =>
  [[-half, bottom], [half, bottom], [half, top + cut * SCALE], [half - cut, top], [-half + cut, top], [-half, top + cut * SCALE]];

/** 뒤쪽 끝에서 앞쪽 덮개 밑까지 이어지는 푸른 슬라이드. 앞쪽 혀 모양은 덮개 옆을 덮는다 */
const buildSlide = () => [
  slab([[922, 300], [932, 266], [956, 242], [990, 230], [1300, 230], [1300, 405], [922, 405]], SLIDE_HALF, 0.022),
  rail(topSection(425, 232, SLIDE_HALF), 1290, 1990, 0.006),
  slab([[1780, 266], [1850, 252], [2205, 252], [2240, 290], [2240, 388], [2212, 414], [1960, 414], [1930, 396], [1780, 396]], NOSE_HALF + 0.008, 0.008),
  // 슬라이드 뒤쪽 아랫단
  slab([[932, 418], [1160, 418], [1160, 548], [952, 548], [932, 524]], 0.128, 0.014),
];

/** 앞쪽 덮개의 옆면 */
const buildNose = () => [
  rail([[-NOSE_HALF, 396], [NOSE_HALF, 396], [NOSE_HALF, 240], [-NOSE_HALF, 240]], 1966, 2890, 0.008, [[BARREL_PX, 0.088]]),
];

/** 총구를 감싼 머리와 옆판 앞끝 */
const buildHead = () => [
  rail(topSection(430, 262, NOSE_HALF + 0.01, 0.03), 2766, 2908, 0.014, [[BARREL_PX, 0.088]]),
  box(2850, 502, 2902, 638, 0.16, 0.01),
];

/** 은빛 윗면 */
const buildBright = () => [
  slab([[1966, 196], [2872, 196], [2890, 214], [2890, 250], [2790, 250], [2762, 284], [2250, 284], [2208, 248], [1966, 248]], NOSE_HALF + 0.004, 0.034),
  slab([[1172, 210], [1180, 188], [1396, 188], [1422, 204], [1522, 204], [1522, 234], [1424, 234], [1396, 219], [1168, 219]], FRAME_HALF + 0.004, 0.012),
  // 몸체 윗변과 옆판 윗변의 밝은 띠
  slab([[1700, 462], [2212, 462], [2202, 484], [1704, 484], [1560, 452], [1572, 446]], FRAME_HALF + 0.003, 0.009),
  slab([[2246, 500], [2860, 500], [2860, 518], [2238, 518]], RAIL_HALF + 0.004, 0.007),
];

/** 아래 레일과 탄창 받침의 밝은 띠 */
const buildTrim = () => [
  box(2246, 660, 2610, 688, 0.118, 0.012),
  slab([[1002, 1432], [1020, 1414], [1438, 1558], [1444, 1590], [1400, 1590], [1000, 1452]], GRIP_HALF + 0.014, 0.018),
];

/** 방아쇠울 안쪽 */
const GUARD = smoothOutline([
  [1690, 650], [1860, 648], [2020, 650], [2064, 668], [2068, 706], [2050, 770], [2036, 832], [2010, 858], [1900, 862], [1774, 860],
  [1700, 838], [1660, 818], [1656, 740], [1662, 670],
], 110);

/** 뒤쪽 큰 덮개에서 방아쇠 위 팔까지 이어지는 몸체 */
const buildFrame = () => [
  slab([
    [1062, 470], [1172, 212], [1190, 200], [1510, 208], [1520, 222], [1520, 424], [1548, 442], [1700, 464], [2214, 464], [2166, 578],
    [1606, 578], [1562, 596], [1538, 640], [1530, 780], [1604, 852], [1450, 812], [1420, 778], [1236, 714], [1228, 668], [1208, 624],
    [1164, 584], [1108, 562], [1092, 536], [1098, 492],
  ], FRAME_HALF, 0.018),
  slab([
    [1500, 560], [2226, 560], [2222, 672], [2168, 688], [2134, 712], [2112, 762], [2098, 836], [2112, 868], [2104, 906], [2086, 918],
    [1772, 918], [1700, 896], [1640, 886], [1500, 842],
  ], 0.08, 0.018, [GUARD]),
  // 손잡이에서 방아쇠울로 좁아지는 자리
  slab([[1500, 772], [1534, 780], [1762, 864], [1766, 892], [1706, 895], [1590, 860], [1500, 836]], 0.112, 0.03),
  slab([[1500, 560], [1720, 560], [1712, 676], [1682, 700], [1664, 822], [1500, 780]], 0.132, 0.03),
];

/** 총열 아래 옆판 */
const buildRail = () => [
  slab([[2246, 504], [2866, 504], [2866, 636], [2820, 636], [2790, 622], [2202, 622]], RAIL_HALF, 0.014),
];

/** 몸체와 옆판 아래로 한 단 들어간 면 */
const buildFlank = () => [
  slab([[1560, 566], [2166, 566], [2196, 500], [2252, 500], [2214, 660], [2180, 680], [1700, 680], [1560, 640]], 0.138, 0.01),
  slab([[2220, 612], [2880, 612], [2868, 662], [2846, 680], [2832, 700], [2730, 700], [2704, 680], [2226, 680]], 0.14, 0.012),
];

/** 덮개와 몸체 사이의 검은 속, 옆면의 파인 자리 */
const buildCore = () => [
  box(1180, 398, 2760, 470, 0.132, 0.004),
  box(2190, 392, 2900, 510, 0.134, 0.008),
  // 아래 레일의 톱니
  ...[2228, 2332, 2430, 2532].map((px) => box(px, 676, px + 82, 720, 0.112, 0.008)),
  slab([[1026, 1330], [1488, 1460], [1466, 1524], [1006, 1400]], GRIP_HALF - 0.016, 0.008),
  // 슬라이드의 홈
  ...[[1524, 325, 1652, 343], [2072, 312, 2214, 330]].map(([a, b, c, d]) => box(a, b, c, d, (a > 2000 ? NOSE_HALF + 0.01 : SLIDE_HALF + 0.002), 0.002)),
  // 비스듬한 배출 홈 세 줄의 그늘
  ...[0, 62, 126].map((d) => slab([[2352 + d, 272], [2384 + d, 272], [2322 + d, 404], [2290 + d, 404]], NOSE_HALF + 0.006, 0.003)),
  // 총열 아래 앞면의 전자기 레일 구멍 자리
  box(2880, 528, 2908, 612, 0.115, 0.008),
];

/** 은빛 테와 핀, 홈 아래의 밝은 날 */
const buildSteel = () => [
  ...[[1524, 356, 1652, 366, SLIDE_HALF + 0.005], [2072, 360, 2214, 372, NOSE_HALF + 0.012], [2104, 398, 2200, 406, NOSE_HALF + 0.012],
    [2800, 412, 2880, 421, NOSE_HALF + 0.014], [946, 474, 1070, 488, 0.133], [2462, 478, 2682, 492, 0.14]].map((b) => box(...b, 0.003)),
  ...[0, 62, 126].map((d) => slab([[2384 + d, 276], [2408 + d, 276], [2346 + d, 402], [2322 + d, 402]], NOSE_HALF + 0.011, 0.004)),
  ...sides((side) => [
    ring(1320, 325, side * FRAME_HALF, 0.044, 0.008),
    ring(1112, 514, side * (FRAME_HALF - 0.012), 0.036, 0.012),
    ring(1320, 928, side * (GRIP_HALF + 0.002), 0.05, 0.012),
    ring(1316, 1628, side * (GRIP_HALF + 0.008), 0.046, 0.007),
    ring(2355, 570, side * RAIL_HALF, 0.058, 0.007),
    screw(1032, 302, side * (SLIDE_HALF - 0.004), 0.03),
    // 나사 가운데의 밝은 심
    screw(1320, 325, side * (FRAME_HALF - 0.001), 0.013),
    screw(1320, 928, side * (GRIP_HALF - 0.001), 0.014),
    screw(1316, 1628, side * (GRIP_HALF + 0.007), 0.012),
    screw(2355, 570, side * (RAIL_HALF - 0.001), 0.016),
    screw(1476, 662, side * (FRAME_HALF - 0.006), 0.016),
  ]),
  // 레일 구멍 속 두 줄의 도체
  ...[-0.05, 0.05].map((z) => box(2890, 544, 2914, 596, 0.012, 0.004).translate(0, 0, z)),
];

/** 가늠자와 가늠쇠, 총열, 방아쇠, 나사, 손잡이 앞의 돌기 */
const buildDark = () => [
  box(1160, 176, 1376, 196, 0.085, 0.005),
  ...sides((side) => [box(1160, 158, 1376, 184, 0.028, 0.006).translate(0, 0, side * 0.055)]),
  block(X(1158), Y(192), 0, 0.03, 0.03, 0.24, 0.01),
  slab([[2796, 200], [2806, 180], [2826, 172], [2862, 172], [2868, 200]], 0.02, 0.004),
  pipe(2700, MUZZLE, 0.084, BORE, BARREL_Y),
  trigger([[1752, 656, 118], [1754, 706, 108], [1762, 756, 86], [1778, 802, 52], [1796, 834, 22]], 0.056),
  ...sides((side) => [
    screw(1320, 325, side * (FRAME_HALF - 0.004), 0.036),
    screw(1112, 514, side * (FRAME_HALF - 0.012), 0.024),
    screw(1470, 764, side * (FRAME_HALF - 0.004), 0.036),
    screw(1320, 928, side * (GRIP_HALF - 0.004), 0.04),
    screw(1316, 1628, side * (GRIP_HALF + 0.004), 0.04),
    screw(2355, 570, side * (RAIL_HALF - 0.004), 0.048),
  ]),
  // 덮개의 단과 이음선
  slab([[1120, 452], [1284, 452], [1284, 462], [1116, 462]], FRAME_HALF + 0.002, 0.002),
  slab([[1284, 470], [1388, 470], [1388, 478], [1284, 478]], FRAME_HALF + 0.002, 0.002),
];

const buildGrip = () => [
  slab([
    [1234, 700], [1420, 764], [1452, 800], [1600, 846], [1664, 884], [1476, 1484], [1360, 1452], [1290, 1456], [1182, 1426], [1036, 1352], [1040, 1300],
    [1140, 996],
  ], GRIP_HALF, 0.07),
];

/** 손잡이 앞면의 미끄럼막이 */
function buildStrap() {
  const front = (t) => [1672 - 165 * t, 900 + 560 * t]; // 앞면을 따라 내려가는 위치
  return [
    slab([[1560, 860], [1680, 892], [1650, 990], [1500, 1470], [1440, 1470]], 0.092, 0.012),
    ...Array.from({ length: 11 }, (_, i) => {
      const [px, py] = front(0.06 + i * 0.088);
      const big = i === 2 || i === 9;
      return block(0, 0, 0, big ? 0.09 : 0.06, big ? 0.07 : 0.045, 0.17, 0.014).rotateZ(-0.29).translate(X(px + (big ? 4 : 0)), Y(py), 0);
    }),
  ];
}

/** 바닥이 비스듬한 탄창 받침 */
const buildMagazine = () => [
  slab([
    [1012, 1402], [1474, 1522], [1444, 1600], [1398, 1752], [1378, 1757], [1150, 1656], [978, 1546], [970, 1528], [996, 1450],
  ], GRIP_HALF + 0.008, 0.022),
  ...[[1004, 1572], [1054, 1602], [1104, 1630]].map(([px, py]) => block(0, 0, 0, 0.055, 0.05, 0.24, 0.01).rotateZ(-0.5).translate(X(px), Y(py), 0)),
];

const DEFAULT_DECALS = [
  ['label', 0.15, 0.0375, 1322, 412, FRAME_HALF + 0.003],
  ['arrow', 0.115, 0.115, 2800, 570, RAIL_HALF + 0.003],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.frame] 뒤쪽 덮개와 몸체를 칠할 표면 이름
 * @param {string} [options.nose] 앞쪽 덮개의 옆면
 * @param {string} [options.head] 총구를 감싼 머리
 * @param {string} [options.flank] 몸체 아래로 들어간 면
 * @param {string} [options.strap] 손잡이 앞면의 미끄럼막이
 * @param {string} [options.trim] 아래 레일과 탄창 받침의 띠
 * @param {string} [options.rail] 총열 아래 옆판
 * @param {string} [options.magazine] 탄창 받침
 * @param {string} [options.slide] 가운데 슬라이드
 * @param {string} [options.bright] 덮개 윗면과 모서리의 밝은 띠
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.steel] 핀과 고리
 * @param {string} [options.accent] 가늠자, 방아쇠, 파인 자리
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildOmahaParts({
  frame = 'metal', nose = frame, rail: under = frame, strap = frame, magazine = frame, slide = 'slide', head = slide, bright = 'bright',
  trim = bright, grip = 'grip', steel = 'steel', accent = 'dark', flank = accent, decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['slide', slide, buildSlide(), 0.8],
    ['nose', nose, buildNose(), 1],
    ['head', head, buildHead(), 0.8],
    ['bright', bright, buildBright(), 1],
    ['trim', trim, buildTrim(), 1],
    ['frame', frame, buildFrame(), 1],
    ['rail', under, buildRail(), 1],
    ['flank', flank, buildFlank(), 0.8],
    ['core', accent, buildCore(), 0.6],
    ['steel', steel, buildSteel(), 0.4],
    ['dark', accent, buildDark(), 0.4],
    ['grip', grip, buildGrip(), 0.26],
    ['strap', strap, buildStrap(), 0.6],
    ['magazine', magazine, buildMagazine(), 0.8],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));

  parts.push({ name: 'void', geometry: finish(plug(2712, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({
    name: 'decals',
    geometry: mergeGeometries(decals.flatMap((plate) => place(sheet, ...plate))).toNonIndexed(),
    material: { surface: 'decal' },
  });
  return parts;
}

export async function writeOmaha(outputPath) {
  const { decal, ...surfaces } = await buildOmahaTextures();
  await writeModel(outputPath, 'omaha', buildOmahaParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/omaha.glb');
  await writeOmaha(output);
  const { size } = await stat(output);
  console.log(`models/omaha.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
