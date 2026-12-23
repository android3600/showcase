// 말로리안 암즈 3516 모델 만들기: 도형을 조립해 models/malorian-3516.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:malorian 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildMalorianTextures, DECALS, GRIP_SHEET } from './malorian-textures.mjs';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';

// 6배로 키운 그림에서 잰 위치를 그대로 쓰고, 542화소를 길이 1 로 본다. 총구가 +X, 위가 +Y.
// 원점은 손잡이 그림의 모서리에 맞춘다. 그래야 손잡이 질감이 윤곽과 겹친다
const SCALE = 542;
const X = (px) => (px - GRIP_SHEET.left - GRIP_SHEET.size) / SCALE;
const Y = (py) => (GRIP_SHEET.top - py) / SCALE;
const FRONT = 2096; // 총구 쪽 끝
const COVER_HALF = 0.165;
const FRAME_HALF = 0.158;
const BARREL_Y = Y(262);
const BORE = 0.06;
const NOZZLE_Y = Y(416);
const NOZZLE = 0.052;

const { tube, slab, screw, box, rail, ring, place, pipe, plug } = createShapes(X, Y);
const moved = (geometry, z) => geometry.translate(0, 0, z);

/** 점마다 앞뒤로 민다 */
function shift(geometry, amount) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setX(i, p.getX(i) + amount(p.getX(i), p.getY(i)));
  return geometry;
}

/** 손잡이 옆모습. 질감도 이 윤곽을 따라 칠한다 */
export const GRIP = [
  [700, 316], [279, 318], [257, 341], [228, 354], [200, 384], [203, 414], [228, 435], [342, 435], [372, 447], [398, 482], [408, 520],
  [402, 556], [384, 600], [355, 662], [317, 730], [274, 823], [266, 882], [279, 945], [303, 992], [325, 1009], [469, 1053], [490, 1047],
  [500, 1017], [496, 975], [503, 945], [532, 928], [539, 907], [528, 882], [528, 844], [549, 812], [551, 793], [528, 742], [490, 687],
  [492, 662], [511, 641], [545, 628], [634, 627], [646, 616], [700, 616],
];
export const GRIP_HOLES = [
  [[372, 742], [393, 742], [473, 791], [481, 806], [477, 844], [465, 869], [448, 871], [363, 819], [352, 797], [355, 776]],
  [[329, 846], [342, 851], [435, 903], [443, 924], [435, 967], [427, 978], [359, 950], [329, 916], [321, 882], [323, 851]],
];

/** 덮개의 단면: 아래가 열린 ㄷ자. 위쪽 모서리가 깎여 있고, 속으로 총열이 지난다 */
const coverSection = () => [
  [-COVER_HALF, 276], [-0.114, 276], [-0.114, 196], [0.114, 196], [0.114, 276], [COVER_HALF, 276],
  [COVER_HALF, 186], [0.095, 147], [-0.095, 147], [-COVER_HALF, 186],
];

/** 은빛 덮개. 앞쪽 위가 비스듬히 눌려 있다 */
function buildCover() {
  // 앞쪽만 휘도록 먼저 잘게 나눈다
  const cover = new TessellateModifier(0.1, 6).modify(rail(coverSection(), 993, FRONT - 1, 0.01).deleteAttribute('uv'));
  const p = cover.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const forward = Math.max(0, (p.getX(i) - X(1940)) / (X(FRONT) - X(1940)));
    const height = Math.max(0, (p.getY(i) - Y(196)) / (Y(147) - Y(196)));
    p.setY(i, p.getY(i) - forward * height * (20 / SCALE));
  }
  return [
    cover,
    // 앞쪽 절반은 옆면이 조금 더 내려온다. 가운데는 총열이 지나므로 비운다
    ...both((side) => moved(slab([[1590, 262], [FRONT - 4, 262], [FRONT - 4, 282], [1604, 282]], 0.02, 0.005), side * (COVER_HALF - 0.019))),
  ];
}

/** 덮개 아래로 드러난 검은 속몸체와 총열 */
function buildCore() {
  const section = (half) => [
    [-half, 350], [half, 350], [half, 270], [0.112, 270], [0.112, 198], [-0.112, 198], [-0.112, 270], [-half, 270],
  ];
  return [
    rail(section(0.143), 985, 1600, 0.006),
    rail(section(0.156), 1590, FRONT + 1, 0.01, [[262, 0.092]]),
    pipe(1900, FRONT + 5, 0.091, BORE, BARREL_Y),
    slab([[560, 284], [1074, 284], [1074, 354], [560, 354]], 0.135, 0.01),
  ];
}

/** 노리쇠 쪽의 둥근 몸통 */
const buildBolt = () => [
  tube([[590, 0], [590, 0.12], [627, 0.12], [630, 0.131], [890, 0.131], [896, 0.122], [902, 0.122], [906, 0.133], [974, 0.133], [980, 0.127],
    [1010, 0.127], [1010, 0]], Y(249)),
  slab([[968, 180], [996, 176], [996, 256], [1064, 256], [1074, 266], [1074, 298], [988, 298], [976, 284]], 0.15, 0.012),
];

function buildRear() {
  const section = (grow = 0) => [
    [-0.142 - grow, 318], [0.142 + grow, 318], [0.142 + grow, 216], [0.082, 179 - grow * SCALE], [-0.082, 179 - grow * SCALE], [-0.142 - grow, 216],
  ];
  // 뒤쪽 끝은 위로 갈수록 앞으로 눕는다
  const lean = (x, y) => (x < X(330) ? ((y - Y(318)) / (Y(179) - Y(318))) * (32 / SCALE) : 0);
  return [
    shift(rail(section(), 301, 618), lean),
    ...[367, 400, 428, 457, 486].map((left) => rail(section(0.008), left, left + 14, 0.004)),
  ];
}

/** 방아쇠 위에서 앞손잡이까지 이어지는 몸체와 방아쇠울 */
function buildFrame() {
  const guard = [
    [690, 430], [672, 520], [659, 566], [675, 612], [705, 650], [739, 660], [840, 658], [890, 646], [914, 638], [918, 604], [938, 566], [960, 560], [960, 430],
  ];
  const inside = [[762, 494], [883, 494], [902, 502], [910, 517], [914, 553], [904, 620], [832, 642], [735, 642], [712, 626], [696, 596], [696, 494]];
  return [
    slab([[690, 352], [1340, 352], [1340, 480], [1224, 480], [1168, 542], [925, 542], [918, 494], [690, 494]], FRAME_HALF, 0.014),
    slab(guard, 0.085, 0.01, [inside]),
    slab([[1330, 358], [1822, 358], [1822, 470], [1772, 498], [1330, 498]], FRAME_HALF - 0.014, 0.014),
    slab([[1366, 356], [1782, 356], [1782, 476], [1760, 490], [1366, 490]], FRAME_HALF + 0.006, 0.016),
    rail([[-0.148, 450], [-0.12, 473], [0.12, 473], [0.148, 450], [0.148, 355], [-0.148, 355]], 1812, FRONT + 1, 0.012, [[416, 0.082]]),
    slab([[1826, 366], [2080, 366], [2080, 446], [1826, 446]], 0.154, 0.008),
  ];
}

/** 몸체 가장자리를 따라 빛나는 띠, 화살대처럼 가는 줄 */
const buildTrim = () => [
  slab([[690, 351], [1338, 351], [1338, 364], [690, 364]], FRAME_HALF + 0.005, 0.005),
  slab([[1336, 351], [FRONT - 4, 351], [FRONT - 4, 357], [1336, 357]], FRAME_HALF, 0.003),
  slab([[926, 523], [1160, 523], [1220, 462], [1336, 462], [1336, 473], [1225, 473], [1165, 534], [926, 534]], FRAME_HALF + 0.005, 0.005),
  slab([[740, 366], [832, 366], [824, 380], [746, 380]], FRAME_HALF + 0.006, 0.005),
  ...both((side) => screw(883, 388, side * (FRAME_HALF + 0.002), 0.016)),
  ...both((side) => ring(949, 425, side * FRAME_HALF, 0.058, 0.006)),
  // 앞손잡이 아래의 원통
  tube([[1506, 0], [1506, 0.05], [1512, 0.057], [1700, 0.057], [1703, 0.05], [1712, 0.05], [1716, 0.054], [1760, 0.054], [1766, 0.046], [1766, 0]], Y(532)),
];

/** 방아쇠. 옆으로 구멍이 두 줄 뚫려 있다 */
function buildTrigger() {
  const hole = (cx, cy) => Array.from({ length: 10 }, (_, i) => [cx + 7.5 * Math.cos((i * Math.PI) / 5), cy + 9 * Math.sin((i * Math.PI) / 5)]);
  const outline = [[690, 488], [764, 488], [758, 520], [760, 556], [775, 608], [718, 608], [694, 576], [688, 530]];
  return [slab(outline, 0.045, 0.008, [[709, 514], [733, 514], [709, 540], [733, 540], [711, 566], [735, 566], [738, 590]].map(([x, y]) => hole(x, y)))];
}

/** 탄창. 아래쪽 가장자리는 톱니처럼 끊겨 있다 */
function buildMagazine() {
  const bottom = Array.from({ length: 15 }, (_, i) => {
    const x = 1318 - i * 24;
    const y = 688 + (1342 - x) * 0.098;
    return [[x, y], [x - 4, y - 5], [x - 10, y - 4], [x - 14, y + 1.5]];
  }).flat();
  return [
    slab([[962, 520], [1150, 520], [1212, 460], [1318, 460], [1318, 646], [962, 620]], 0.112, 0.014),
    slab([[944, 607], [1188, 607], [1214, 632], [1340, 632], [1343, 645], [1342, 686], ...bottom, [957, 726], [944, 714]], 0.138, 0.014),
  ];
}

const buildMagazineTrim = () => [
  slab([[956, 594], [1190, 594], [1190, 607], [956, 607]], 0.12, 0.005),
  slab([[1218, 620], [1332, 620], [1332, 633], [1218, 633]], 0.12, 0.005),
];

/** 가늠자와 가늠쇠, 배출구 덮개, 노출된 홈 */
function buildDark() {
  return [
    box(989, 124, 1124, 150, 0.05, 0.006),
    box(1010, 114, 1050, 128, 0.026, 0.004),
    ...both((side) => moved(slab([[942, 100], [956, 97], [966, 116], [990, 120], [990, 150], [956, 150], [950, 162], [942, 162]], 0.026, 0.005), side * 0.038)),
    box(950, 128, 990, 150, 0.06, 0.005),
    slab([[1820, 152], [1822, 138], [1846, 104], [1858, 101], [1900, 101], [1911, 112], [1912, 152]], 0.036, 0.008),
    slab([[680, 312], [680, 250], [697, 224], [722, 212], [832, 212], [842, 222], [846, 252], [842, 312]], 0.143, 0.01),
    ...Array.from({ length: 5 }, (_, i) => box(508, 214 + i * 15, 602, 223 + i * 15, 0.15, 0.004)),
    slab([[742, 379], [828, 379], [834, 392], [756, 392]], FRAME_HALF + 0.003, 0.004),
    slab([[1306, 476], [1336, 476], [1336, 646], [1306, 646]], 0.118, 0.006),
    slab([[944, 604], [962, 604], [962, 727], [954, 727], [944, 716]], 0.142, 0.006),
    slab([[696, 464], [924, 464], [924, 481], [696, 481]], FRAME_HALF + 0.003, 0.004),
    // 손잡이 위의 조정간
    slab([[402, 330], [420, 325], [446, 328], [452, 346], [448, 366], [412, 364], [402, 354]], 0.168, 0.01),
    slab([[460, 332], [472, 329], [590, 358], [594, 374], [584, 378], [462, 368]], 0.174, 0.01),
    // 화염 분사구
    pipe(1930, FRONT + 5, 0.081, NOZZLE, NOZZLE_Y),
    ...[-0.026, 0, 0.026].map((offset) => tube([[1960, 0.006], [FRONT - 12, 0.006], [FRONT - 10, 0]], NOZZLE_Y + offset)),
  ];
}

function buildGrip() {
  const cut = GRIP.findIndex(([, y]) => y === 730);
  const upper = [...GRIP.slice(0, cut), [330, 708], [500, 702], ...GRIP.slice(GRIP.findIndex(([, y]) => y === 687))];
  const lower = [[404, 560], ...GRIP.slice(GRIP.findIndex(([, y]) => y === 600), GRIP.findIndex(([, y]) => y === 641)), [500, 560]];
  return [slab(upper, 0.15, 0.036), slab(lower, 0.118, 0.034, GRIP_HOLES)];
}

/** 엄지와 검지 사이를 받치는 붉은 금속 갈고리 */
const buildSpur = () => [slab([
  [350, 447], [389, 450], [418, 475], [431, 511], [432, 570], [414, 596], [372, 621], [342, 663], [312, 677], [325, 646], [350, 608], [380, 578],
  [395, 553], [399, 519], [389, 485], [372, 464],
], 0.158, 0.02)];

const DEFAULT_DECALS = [
  ['maker', 0.59, 0.0738, 1862, 234, COVER_HALF + 0.003],
  ['model', 0.62, 0.0581, 1190, 240, COVER_HALF + 0.002],
  ['magazine', 0.25, 0.03125, 1080, 645, 0.14],
  ['seal', 0.1, 0.1, 949, 425, FRAME_HALF + 0.002],
  ['marks', 0.085, 0.0425, 734, 438, FRAME_HALF + 0.002],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.cover] 은빛 덮개를 칠할 표면 이름
 * @param {string} [options.rear] 슬라이드 뒤쪽
 * @param {string} [options.bolt] 둥근 몸통
 * @param {string} [options.frame] 몸체와 방아쇠울, 탄창
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.spur] 손잡이 뒤의 갈고리
 * @param {string} [options.trim] 가는 띠와 앞쪽 원통, 방아쇠
 * @param {string} [options.accent] 가늠자, 조정간, 홈
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildMalorianParts({
  cover = 'chrome', rear = 'frame', bolt = 'steel', frame = 'frame', grip = 'grip', spur = 'spur', trim = 'rail', accent = 'dark',
  decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['cover', cover, buildCover(), 1],
    ['core', accent, buildCore(), 1.4],
    ['bolt', bolt, buildBolt(), 1],
    ['rear', rear, buildRear(), 0.5],
    ['frame', frame, buildFrame(), 0.5],
    ['trim', trim, buildTrim(), 0.5],
    ['trigger', bolt, buildTrigger(), 0.5],
    ['magazine', frame, buildMagazine(), 0.5],
    ['magazine-trim', trim, buildMagazineTrim(), 0.5],
    ['dark', accent, buildDark(), 0.4],
    ['grip', grip, buildGrip(), GRIP_SHEET.size / SCALE],
    ['spur', spur, buildSpur(), 0.5],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));

  const deep = [plug(1910, BORE + 0.001, BARREL_Y), plug(1940, NOZZLE + 0.001, NOZZLE_Y)];
  parts.push({ name: 'void', geometry: mergeGeometries(deep.map((g) => finish(g, 1))), material: { surface: 'void' } });
  parts.push({
    name: 'decals',
    geometry: mergeGeometries(decals.flatMap((plate) => place(sheet, ...plate))).toNonIndexed(),
    material: { surface: 'decal' },
  });
  return parts;
}

export async function writeMalorian(outputPath) {
  const { decal, ...surfaces } = await buildMalorianTextures(GRIP, GRIP_HOLES);
  await writeModel(outputPath, 'malorian-3516', buildMalorianParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/malorian-3516.glb');
  await writeMalorian(output);
  const { size } = await stat(output);
  console.log(`models/malorian-3516.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
