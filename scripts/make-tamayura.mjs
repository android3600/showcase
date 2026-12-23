// 타마유라 모델 만들기: 도형을 조립해 models/tamayura.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:tamayura 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';
import { buildTamayuraTextures, DECALS } from './tamayura-textures.mjs';

// 크게 키운 그림에서 잰 위치를 그대로 쓰고, 290화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 290;
const X = (px) => (px - 756) / SCALE;
const Y = (py) => (376 - py) / SCALE;
const HALF = 0.2; // 슬라이드와 몸체의 절반 두께
const GRIP_HALF = 0.205;
const FRONT = 1231; // 총구 쪽 끝
const BARREL_PX = 130; // 총열 높이(화소 y)
const BARREL_Y = Y(BARREL_PX);
const BORE = 0.064;
const SEAM = 44 / 132; // 앞뒤 슬라이드를 가르는 비스듬한 틈의 기울기

const { tube, slab, screw, box, rail, ring, place, pipe, plug } = createShapes(X, Y);

/** 위쪽 모서리를 깎은 단면 [z, 화소 y] */
const topSection = (bottom, top = 83, half = HALF) =>
  [[-half, bottom], [half, bottom], [half, top + 25], [half - 0.075, top], [-half + 0.075, top], [-half, top + 25]];

/** 점마다 앞뒤로 민다 */
function shift(geometry, amount) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setX(i, p.getX(i) + amount(p.getX(i), p.getY(i)));
  return geometry;
}

const moved = (geometry, z) => geometry.translate(0, 0, z);

/** 비스듬한 틈을 따라 아래로 갈수록 뒤로 물러난다 */
const alongSeam = (y) => -(Y(83) - y) * SEAM;

/**
 * 앞뒤로 높이가 달라지는 덩어리. 자리마다 [아래, 어깨, 위] 세 점(화소)을 이어 붙인다
 * @param {number[][][]} stations 뒤에서 앞으로
 */
function loft(stations) {
  const loops = stations.map(([low, shoulder, top]) => [
    [low, -HALF], [shoulder, -HALF], [top, -HALF + 0.075], [top, HALF - 0.075], [shoulder, HALF], [low, HALF],
  ].map(([[px, py], z]) => [X(px), Y(py), z]));
  const position = [];
  const triangle = (...corners) => position.push(...corners.flat());
  for (let s = 0; s + 1 < loops.length; s += 1) {
    const [a, b] = [loops[s], loops[s + 1]];
    a.forEach((_, i) => {
      const j = (i + 1) % a.length;
      triangle(a[i], a[j], b[i]);
      triangle(a[j], b[j], b[i]);
    });
  }
  const [first, last] = [loops[0], loops.at(-1)];
  for (let i = 1; i + 1 < first.length; i += 1) {
    triangle(first[0], first[i + 1], first[i]);
    triangle(last[0], last[i], last[i + 1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  return g;
}

function buildSlide() {
  return [
    loft([
      [[340, 215], [378, 128], [388, 110]],
      [[430, 215], [440, 109], [436, 95]],
      [[470, 215], [470, 105], [466, 93]],
      [[498, 215], [498, 101], [498, 82]],
      [[620, 215], [620, 100], [620, 82]],
    ]),
    slab([[614, 139], [788, 139], [788, 215], [772, 215], [772, 186], [614, 186]], HALF, 0.006),
    shift(rail(topSection(215), 781, 1005), (x, y) => (x > X(900) ? alongSeam(y) : 0)),
    // 앞 덮개의 윗면
    shift(rail(topSection(110), 1010, 1222, 0.006), (x, y) => (x < X(1100) ? alongSeam(y) : 0)),
    // 옆면의 얕은 판
    box(552, 103, 616, 118, HALF + 0.004, 0.003),
    box(440, 194, 588, 204, HALF + 0.004, 0.003),
    box(590, 189, 641, 214, HALF + 0.01, 0.006),
    box(650, 198, 776, 209, HALF - 0.014, 0.004),
  ];
}

/** 앞 덮개의 옆 창 두 개 */
const WINDOWS = [
  [[1007, 219], [1019, 192], [1103, 192], [1110, 219]],
  [[1125, 219], [1125, 192], [1207, 192], [1214, 219]],
];

/** 앞 덮개에서 뒤쪽 몸체까지 한 장으로 이어진 옆판. 창이 뚫려 있다 */
const buildPlates = () => [
  ...both((side) => moved(slab([
    [336, 218], [965, 218], [1002, 108], [1221, 108], [1221, 280], [412, 280], [400, 262], [380, 246], [350, 237], [322, 237],
  ], 0.03, 0.008, WINDOWS), side * (HALF - 0.03))),
  box(400, 222, 985, 277, HALF - 0.062, 0.004), // 옆판 사이를 채우는 속
  box(344, 222, 404, 240, HALF - 0.062, 0.004),
  rail(topSection(280), 1219, FRONT, 0.008, [[BARREL_PX, 0.108], [236, 0.062]]),
];

/** 창 안쪽의 비스듬한 은빛 면과 가는 은빛 선, 손잡이의 은빛 장식 */
function buildSilver() {
  const slope = (outline) => both((side) => {
    const g = slab(outline, 0.012, 0.003);
    g.translate(-X(1110), -Y(219), 0);
    g.rotateX(-side * 0.42);
    return g.translate(X(1110), Y(219), side * (HALF - 0.016));
  });
  return [
    ...WINDOWS.flatMap(slope),
    box(397, 278, 641, 283, HALF + 0.006, 0.003),
    box(812, 278, FRONT - 1, 283, HALF + 0.006, 0.003),
    ...[[893, 341, 345], [888, 360, 364], [882, 378, 382], [875, 397, 401]].map(([left, top, bottom]) => box(left, top, 1222, bottom, HALF - 0.004, 0.003)),
    slab([[536, 354], [545, 350], [596, 375], [562, 382], [530, 367]], 0.135, 0.01),
    slab([[298, 589], [308, 589], [379, 620], [385, 632], [372, 630], [299, 599]], GRIP_HALF + 0.014, 0.006),
    slab([[340, 629], [352, 629], [460, 667], [466, 674], [462, 680], [436, 673]], GRIP_HALF + 0.018, 0.006),
    slab([[498, 76], [506, 64], [545, 64], [553, 76]], 0.1, 0.008), // 가늠자 윗부분
  ];
}

const buildChamber = () => [rail(topSection(142, 96, HALF - 0.02), 616, 786, 0.006)];

/** 방아쇠 위아래를 감싸는 검은 몸체 */
function buildFrame() {
  return [
    slab([[394, 280], [1230, 280], [1230, 336], [784, 340], [770, 320], [742, 304], [704, 297], [606, 299], [590, 322], [584, 352],
      [588, 376], [540, 356], [440, 334], [394, 324]], HALF - 0.004, 0.012),
    slab([[776, 332], [1222, 332], [1222, 440], [698, 440], [716, 412], [750, 407], [770, 390], [778, 366]], HALF - 0.022, 0.012),
    box(740, 402, 1223, 440, HALF - 0.006, 0.016),
    // 방아쇠울 아래쪽
    slab([[528, 350], [592, 377], [657, 408], [735, 411], [762, 400], [790, 404], [790, 440], [697, 440], [588, 393], [560, 394], [553, 404],
      [522, 394]], 0.115, 0.014),
    // 손등을 받치는 꼬리
    slab([[279, 239], [289, 243], [318, 238], [336, 228], [372, 230], [402, 246], [426, 284], [396, 284], [388, 268], [368, 257], [286, 255]],
      HALF - 0.012, 0.014),
    // 앞쪽 옆면의 세 줄 홈 사이 막대
    ...[[891, 347, 357], [886, 366, 376], [880, 384, 395]].map(([left, top, bottom]) => box(left, top, 1229, bottom, HALF + 0.004, 0.01)),
  ];
}

/** 세 줄 홈 앞의 회색 판 */
const buildPanel = () => [
  slab([[784, 339], [896, 339], [878, 400], [768, 400], [779, 384], [783, 362]], HALF - 0.004, 0.006),
];

const buildGrip = () => [
  slab([[392, 318], [482, 318], [538, 352], [524, 393], [552, 404], [549, 440], [540, 466], [517, 490], [512, 525], [477, 608], [395, 572],
    [370, 534], [318, 512], [345, 420], [362, 365], [376, 335]], GRIP_HALF, 0.055),
];

/** 손잡이 아래쪽 탄창과 받침 */
const buildMagazine = () => [
  slab([[317, 516], [367, 538], [391, 576], [474, 612], [460, 668], [297, 592], [295, 578]], GRIP_HALF - 0.004, 0.036),
  slab([[297, 588], [380, 622], [387, 633], [461, 664], [468, 675], [464, 689], [448, 692], [293, 627], [291, 612]], GRIP_HALF + 0.012, 0.02),
];

/** 둥근 자리에 앉은 나사 [화소 x, 화소 y, z, 반지름] */
const SCREWS = [
  [428, 385, GRIP_HALF, 0.066], [425, 530, GRIP_HALF, 0.066], [884, 243, HALF, 0.062], [603, 244, HALF, 0.04], [784, 420, HALF - 0.006, 0.034],
];
/** 슬라이드 뒤쪽의 둥근 표식 셋 */
const DOTS = [[517, 121], [477, 152], [557, 152]];

/** 구멍 속 뼈대, 가늠자와 가늠쇠, 나사 머리 */
function buildDark() {
  const bore = [[BARREL_PX, 0.108], [236, 0.062]];
  const inner = [[-0.145, 280], [0.145, 280], [0.145, 100], [-0.145, 100]];
  return [
    rail(inner, 990, 1221, 0.004, bore),
    shift(rail(topSection(112, 87, HALF - 0.012), 985, 1030, 0.004), (_x, y) => alongSeam(y)), // 비스듬한 틈의 바닥
    box(400, 204, 1000, 224, 0.16, 0.004),
    box(610, 150, 800, 214, 0.17, 0.004),
    box(768, 87, 786, 142, 0.15, 0.006),
    box(641, 192, 660, 214, HALF - 0.004, 0.004),
    box(798, 186, 830, 195, HALF + 0.0015, 0.001),
    slab([[497, 73], [592, 75], [600, 80], [592, 90], [497, 90]], 0.11, 0.006),
    // 가늠쇠
    box(1172, 75, 1219, 86, 0.06, 0.004),
    ...[1176, 1186, 1196, 1206].map((px) => box(px, 65, px + 6, 80, 0.035, 0.004)),
    box(1176, 67, 1213, 80, 0.031, 0.003),
    pipe(1120, FRONT + 3, 0.102, BORE, BARREL_Y),
    tube([[1190, 0], [1226, 0], [1226, 0.044], [1220, 0.05], [1190, 0.05]], Y(236)), // 총열 아래 막대
    ...DOTS.flatMap(([px, py]) => both((side) => screw(px, py, side * (HALF - 0.008), 0.08))),
    ...SCREWS.flatMap(([px, py, z, r]) => both((side) => screw(px, py, side * (z - 0.004), r * 0.86))),
    slab([[522, 366], [540, 366], [560, 384], [553, 405], [521, 394]], 0.15, 0.01),
  ];
}

/** 표식과 나사 자리의 강철 부분, 방아쇠 */
const buildFittings = () => [
  ...DOTS.flatMap(([px, py]) => both((side) => screw(px, py, side * (HALF - 0.004), 0.066))),
  ...SCREWS.flatMap(([px, py, z, r]) => both((side) => ring(px, py, side * z, r * 0.92, r * 0.13))),
  ...SCREWS.flatMap(([px, py, z, r]) => both((side) => screw(px, py, side * (z - 0.001), r * 0.42))),
  slab([[611, 292], [665, 292], [656, 325], [656, 350], [673, 380], [667, 389], [650, 385], [630, 363], [612, 330]], 0.05, 0.014),
];

/** 변형 모델이 바꿀 수 있는 기본값 */
const TAMAYURA = {
  decals: [
    ['maker', 0.63, 0.096, 1126, 137, HALF + 0.002],
    ['model', 0.24, 0.0328, 818, 245, HALF + 0.002],
    ['model', 0.24, 0.0328, 832, 369, HALF - 0.002],
  ],
};

/**
 * @param {object} options
 * @param {string} [options.slide] 슬라이드
 * @param {string} [options.body] 옆판과 앞 덮개
 * @param {string} [options.frame] 방아쇠 둘레의 몸체
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.magazine] 탄창과 받침
 * @param {string} [options.accent] 은빛 창과 선
 * @param {string} [options.chamber] 약실
 * @param {string} [options.fittings] 둥근 표식, 나사 테두리, 방아쇠
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildTamayuraParts({
  slide = 'steel', body = slide, frame = 'frame', grip = 'grip', magazine = frame, accent = 'silver', chamber = accent, fittings = slide,
  sheet = DECALS, decals = TAMAYURA.decals, extra = [],
} = {}) {
  const parts = [
    ['slide', slide, buildSlide(), 1],
    ['plates', body, buildPlates(), 1],
    ['panel', body, buildPanel(), 1],
    ['frame', frame, buildFrame(), 1],
    ['chamber', chamber, buildChamber(), 1],
    ['silver', accent, buildSilver(), 0.6],
    ['grip', grip, buildGrip(), 0.36],
    ['magazine', magazine, buildMagazine(), 1],
    ['dark', 'dark', buildDark(), 0.4],
    ['fittings', fittings, buildFittings(), 0.5],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));

  parts.push({ name: 'void', geometry: finish(plug(1128, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({
    name: 'decals',
    geometry: mergeGeometries(decals.flatMap((plate) => place(sheet, ...plate))).toNonIndexed(),
    material: { surface: 'decal' },
  });
  return parts;
}

export async function writeTamayura(outputPath) {
  const { decal, ...surfaces } = await buildTamayuraTextures();
  await writeModel(outputPath, 'tamayura', buildTamayuraParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/tamayura.glb');
  await writeTamayura(output);
  const { size } = await stat(output);
  console.log(`models/tamayura.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
