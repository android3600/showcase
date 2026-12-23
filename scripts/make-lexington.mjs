// 렉싱턴 모델 만들기: 도형을 조립해 models/lexington.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:lexington 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildLexingtonTextures, DECALS } from './lexington-textures.mjs';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';

// 키운 그림에서 잰 화소 위치를 그대로 쓰고, 405화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 405;
const X = (px) => (px - 688) / SCALE;
const Y = (py) => (460 - py) / SCALE;
export const SLIDE_HALF = 0.2;
export const FRAME_HALF = 0.185;
export const GRIP_HALF = 0.205;
const NOSE_HALF = 0.216;
const FRONT = 1252; // 앞코 끝
const TAIL = 268; // 슬라이드에서 뒤쪽 끝을 나누는 자리
const BARREL = 180; // 총열 중심 높이(화소)
export const BARREL_Y = Y(BARREL);

/** 같은 몸체를 쓰는 변형 모델도 이 도구를 쓴다 */
export const shapes = createShapes(X, Y);
const { slab, screw, box, rail, ring, place, pipe, plug } = shapes;

/** 옆면에 덧댄 판을 좌우에 하나씩 만든다. inner~outer 는 가운데에서 잰 거리 */
export const plates = (outline, inner, outer, bevel = 0.008, holes = []) =>
  both((side) => slab(outline, (outer - inner) / 2, bevel, holes).translate(0, 0, (side * (outer + inner)) / 2));

/** 앞으로 갈수록 위쪽 깎인 면이 넓어지는 슬라이드. 뒤쪽 끝은 위로 갈수록 앞으로 기운다 */
function wedge(left, right) {
  const cut = (px) => THREE.MathUtils.clamp((px - 615) / 415, 0, 1);
  const section = (px) => {
    const edge = 134 + 50 * cut(px); // 깎인 면이 시작하는 높이
    const roof = SLIDE_HALF - 0.035 - 0.06 * cut(px);
    const half = [[SLIDE_HALF - 0.01, 262], [SLIDE_HALF, 258], [SLIDE_HALF, edge + 3], [SLIDE_HALF - 0.005, edge - 1], [roof + 0.006, 123], [roof - 0.006, 120]];
    return [...half, ...half.toReversed().map(([z, py]) => [-z, py])]
      .map(([z, py]) => new THREE.Vector3(X(px < 150 ? px + (262 - py) * 0.17 : px), Y(py), z));
  };
  const stations = [left, ...(left < 615 && right > 615 ? [615] : []), right].map(section);
  const triangles = [];
  for (let k = 1; k < stations.length; k += 1) {
    const [a, b] = [stations[k - 1], stations[k]];
    a.forEach((_, i) => {
      const j = (i + 1) % a.length;
      triangles.push(a[i], b[i], b[j], a[i], b[j], a[j]);
    });
  }
  const [first, last] = [stations[0], stations.at(-1)];
  for (let i = 1; i < first.length - 1; i += 1) {
    triangles.push(first[0], first[i], first[i + 1], last[0], last[i + 1], last[i]);
  }
  return new THREE.BufferGeometry().setFromPoints(triangles);
}

function buildSlide() {
  return [
    wedge(TAIL, 462),
    rail([[-SLIDE_HALF, 262], [SLIDE_HALF, 262], [SLIDE_HALF, 194], [-SLIDE_HALF, 194]], 456, 620, 0.008),
    wedge(613, 1032),
  ];
}

/** 슬라이드 뒤쪽 끝 */
function buildTail() {
  const slant = (x, top, bottom, width) => [[x, top], [x + width, top], [x + width - 8, bottom], [x - 8, bottom]];
  return [
    wedge(106, TAIL),
    // 미끄럼 방지 턱과 그 사이의 둥근 판
    ...[146, 168, 190, 212].flatMap((x) => plates(slant(x, 129, 164, 12), 0.17, SLIDE_HALF + 0.014, 0.004)),
    ...[128, 150, 172, 194].flatMap((x) => plates(slant(x, 243, 260, 12), 0.17, SLIDE_HALF + 0.014, 0.004)),
    ...plates([[126, 172], [228, 172], [246, 184], [250, 204], [242, 226], [222, 238], [116, 238]], 0.17, SLIDE_HALF + 0.018, 0.006,
      [[[132, 181], [224, 181], [237, 190], [240, 204], [234, 221], [218, 229], [124, 229]]]),
    ...[190, 203, 216].flatMap((y) => plates([[134, y], [218, y], [216, y + 6], [132, y + 6]], 0.17, SLIDE_HALF + 0.012, 0.003)),
    // 세로로 이어진 작은 고리 셋
    ...[[290, 150], [286, 180], [282, 210]].flatMap(([x, y]) => plates(
      [[x + 5, y], [x + 46, y], [x + 50, y + 6], [x + 46, y + 25], [x + 40, y + 29], [x + 4, y + 29], [x, y + 22]],
      0.17, SLIDE_HALF + 0.014, 0.005, [[[x + 13, y + 8], [x + 38, y + 8], [x + 36, y + 21], [x + 11, y + 21]]],
    )),
  ];
}

function buildFrame() {
  const guard = [
    [590, 325], [760, 325], [830, 352], [908, 365], [908, 424], [852, 470], [818, 491], [684, 491], [630, 479], [588, 470],
  ];
  // 방아쇠울 안쪽의 뚫린 자리
  const hole = [[606, 434], [620, 392], [646, 347], [756, 347], [827, 374], [827, 440], [800, 463], [692, 465], [650, 455]];
  return [
    slab(
      [[104, 262], [1072, 262], [1072, 300], [905, 300], [905, 380], [828, 372], [760, 346], [645, 346], [625, 376], [600, 440],
        [586, 480], [500, 774], [400, 774], [346, 802], [222, 802], [222, 770], [256, 670], [325, 445], [342, 392], [350, 338], [340, 312], [322, 295], [292, 284], [100, 284]],
      FRAME_HALF, 0.02,
    ),
    slab(guard, 0.105, 0.03, [hole]),
    slab([[828, 366], [905, 378], [910, 422], [862, 470], [828, 442]], 0.135, 0.02),
    slab([[434, 430], [578, 422], [600, 440], [594, 471], [503, 475], [488, 494], [432, 736], [396, 760], [348, 742], [226, 790], [222, 772],
      [382, 700]], GRIP_HALF, 0.018),
    // 방아쇠 위의 조작부 판
    ...plates([[612, 282], [806, 280], [808, 331], [706, 332], [676, 322], [640, 334], [600, 332]], 0.1, FRAME_HALF + 0.012, 0.008),
  ];
}

/** 손잡이 위쪽을 감싸는 어깨와 손잡이 등 */
function buildShell() {
  return [
    ...plates([[352, 300], [556, 270], [606, 272], [566, 392], [582, 416], [432, 424], [388, 440], [330, 438], [348, 390], [358, 340]],
      0.1, GRIP_HALF, 0.022),
    slab([[392, 444], [426, 434], [376, 696], [222, 764], [244, 682], [334, 660], [352, 642]], GRIP_HALF + 0.014, 0.024),
  ];
}

/** 탄창 받침 */
function buildMagazine() {
  return [
    slab([[220, 797], [346, 797], [402, 768], [512, 768], [505, 800], [514, 846], [482, 846], [392, 828], [240, 826], [218, 816]],
      GRIP_HALF + 0.008, 0.026),
    ...[778, 791, 804, 817].flatMap((y) => [slab([[466, y], [510, y], [510, y + 7], [466, y + 7]], GRIP_HALF + 0.018, 0.004)]),
  ];
}

/** 손잡이 뒤쪽 판 */
const buildGripBack = () => slab([[332, 446], [384, 460], [378, 502], [346, 638], [330, 654], [254, 673], [270, 624]], GRIP_HALF + 0.006, 0.03);

/** 손가락 자리가 파인 손잡이 앞쪽 판 */
function buildGrip() {
  return [
    slab([[506, 482], [598, 476], [578, 508], [575, 540], [571, 564], [551, 596], [551, 628], [547, 650], [527, 684], [527, 718],
      [520, 748], [446, 753], [437, 736], [492, 500]], GRIP_HALF + 0.006, 0.045),
  ];
}

/** 앞코 아래 덩어리: 옆판과 가운데 심 */
function buildChin() {
  return [
    ...plates([[1070, 196], [1206, 199], [1206, 362], [1150, 336], [1098, 330], [1072, 298]], 0.14, NOSE_HALF, 0.014),
    ...plates([[1200, 199], [FRONT, 201], [FRONT, 264], [1246, 352], [1200, 363]], 0.14, NOSE_HALF - 0.022, 0.03),
    slab([[1070, 232], [FRONT, 232], [FRONT, 264], [1246, 352], [1204, 362], [1150, 336], [1098, 330], [1070, 298]], 0.16, 0.012),
  ];
}

/** 총열을 감싸는 앞코. 앞으로 갈수록 조금 좁아진다 */
function buildNose() {
  const h = NOSE_HALF - 0.008;
  const nose = rail([[-h, 234], [h, 234], [h, 186], [h - 0.1, 122], [-h + 0.1, 122], [-h, 186]], 1066, FRONT, 0.012, [[BARREL, 0.104]]);
  const p = nose.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    if (Math.hypot(p.getY(i) - BARREL_Y, p.getZ(i)) < 0.12) continue;
    p.setZ(i, p.getZ(i) * (1 - (0.09 * (p.getX(i) - X(1066))) / (X(FRONT) - X(1066))));
  }
  return [nose];
}

function buildBracket() {
  const notch = (x) => [[x + 34, 491], [x + 22, 446], [x + 16, 433], [x + 3, 430], [x, 446], [x, 491]];
  return [
    // 총열 아래 긴 판
    slab([[903, 295], [1066, 295], [1094, 332], [1148, 340], [1158, 354], [1150, 372], [1134, 386], [910, 386]], FRAME_HALF + 0.012, 0.014),
    ...plates([[822, 281], [902, 281], [904, 379], [858, 369], [822, 350]], 0.09, FRAME_HALF + 0.008, 0.012),
    // 이가 파인 아래 레일
    slab([[910, 399], [1136, 399], [1152, 388], [1168, 366], [1226, 361], [1231, 374], [1231, 438], [1186, 491],
      ...notch(1129), ...notch(1051), ...notch(974), [862, 491], [858, 470], [910, 424]], 0.142, 0.03),
  ];
}

function buildSteel() {
  return [
    ...both((side) => screw(643, 301, side * (FRAME_HALF + 0.014), 0.024)),
    ...both((side) => screw(853, 401, side * 0.135, 0.032)),
    ...plates([[299, 189], [324, 189], [322, 200], [297, 200]], 0.17, SLIDE_HALF + 0.008, 0.003),
  ];
}

/** 가늠쇠. sight 는 앞뒤로 옮기는 거리(화소) */
const buildForesight = (sight) =>
  slab([[1128, 126], [1134, 100], [1160, 80], [1200, 78], [1216, 110], [1217, 126]].map(([x, y]) => [x + sight, y]), 0.05, 0.012);

/** 미끄럼 방지 턱 아래에 깔린 바탕 */
const buildNotches = () => [
  ...plates([[143, 128], [226, 128], [216, 166], [134, 166]], 0.17, SLIDE_HALF + 0.002, 0.002),
  ...plates([[122, 241], [208, 241], [204, 261], [114, 261]], 0.17, SLIDE_HALF + 0.002, 0.002),
];

/** 손잡이 뒤쪽 판의 작은 점 */
const buildDots = () =>
  [[364, 486], [324, 500], [345, 535], [306, 548], [328, 584], [290, 597], [310, 630], [275, 648]]
      .flatMap(([x, y]) => both((side) => screw(x, y, side * (GRIP_HALF + 0.002), 0.014)));

/** 기본은 모두 'dark' 표면인 작은 부품들. [묶음 이름, 도형] 이며 변형 모델은 묶음마다 표면을 달리할 수 있다 */
function buildDark(dots) {
  const z = FRAME_HALF + 0.012;
  const gripPins = [[473, 457], [388, 728]];
  return [
    ['port', [box(478, 126, 620, 205, SLIDE_HALF - 0.035, 0.02)]], // 약실
    // 고리 아래에 깔린 검은 바탕
    ['tailPlate', plates([[132, 181], [224, 181], [237, 190], [240, 204], [234, 221], [218, 229], [124, 229]], 0.17, SLIDE_HALF + 0.002, 0.002)],
    ['loops', plates([[298, 153], [330, 153], [324, 236], [290, 236]], 0.17, SLIDE_HALF + 0.002, 0.002)],
    ['rearSight', [slab([[242, 124], [243, 106], [248, 92], [264, 78], [282, 78], [330, 97], [336, 110], [374, 114], [376, 124]], 0.11, 0.012)]],
    // 탄창 멈치와 조작부의 세로 홈
    ['buttonFrame', plates([[463, 281], [535, 304], [519, 346], [452, 321]], 0.17, GRIP_HALF + 0.012, 0.01,
      [[[471, 292], [523, 309], [512, 335], [462, 316]]])],
    ['buttons', [
      ...[0, 1, 2].flatMap((i) => plates([[474 + i * 16, 297 + i * 5], [483 + i * 16, 300 + i * 5], [475 + i * 16, 319 + i * 5], [466 + i * 16, 316 + i * 5]],
        0.17, GRIP_HALF + 0.01, 0.003)),
      ...[718, 732, 746, 760, 774, 788].flatMap((x) => plates([[x, 288], [x + 9, 288], [x + 9, 325], [x, 325]], 0.17, z + 0.014, 0.004)),
    ]],
    ...(dots ? [['dots', buildDots()]] : []),
    // 손잡이와 슬라이드의 나사
    ['pinRings', gripPins.flatMap(([x, y]) => both((side) => ring(x, y, side * GRIP_HALF, 0.05, 0.01)))],
    ['pins', [
      ...gripPins.flatMap(([x, y]) => both((side) => screw(x, y, side * (GRIP_HALF + 0.002), 0.03))),
      ...[[362, 142], [410, 142]].flatMap(([x, y]) => both((side) => screw(x, y, side * (SLIDE_HALF - 0.004), 0.014))),
    ]],
  ];
}

const buildTrigger = () =>
  slab([[630, 342], [682, 342], [679, 376], [688, 412], [698, 438], [684, 444], [664, 422], [650, 386]], 0.045, 0.014);

/** 슬라이드 앞쪽과 총열 아래. 부품마다 칠할 표면을 고른다. [이름, 표면, 도형, 질감 크기] */
export function buildFront({ chin = 'body', nose = 'sheen', band = 'bracket', bracket = 'bracket', barrel = 'steel', bolts = 'steel', arrow = 'dark' } = {}) {
  const z = FRAME_HALF + 0.012;
  const muzzle = pipe(1150, 1275, 0.092, 0.06, BARREL_Y);
  const boltHeads = [[937, 357], [1112, 357]].flatMap(([x, y]) => both((side) => screw(x, y, side * (z + 0.004), 0.034)));
  return [
    ['chin', chin, buildChin(), 0.9],
    ['nose', nose, buildNose(), 0.7],
    // 슬라이드와 앞코 사이의 띠
    ['band', band, [
      rail([[-0.206, 262], [0.206, 262], [0.206, 185], [0.112, 121], [-0.112, 121], [-0.206, 185]], 1029, 1069, 0.008),
    ], 0.5],
    ['bracket', bracket, buildBracket(), 0.5],
    ['barrel', barrel, [muzzle, ...(bolts === barrel ? boltHeads : [])], 0.4],
    ...(bolts === barrel ? [] : [['bolts', bolts, boltHeads, 0.4]]),
    // 판 위의 화살표
    ['arrow', arrow, plates([[842, 346], [864, 312], [892, 304], [900, 348], [880, 344]], 0.17, z + 0.008, 0.005,
      [[[860, 336], [872, 320], [886, 317], [890, 336]]]), 0.4],
  ];
}

export const MARKS = [
  ['title', 0.88, 0.146, 850, 216, SLIDE_HALF + 0.002],
  ['nose', 0.2, 0.167, 1137, 252, NOSE_HALF + 0.002],
  ['marks', 0.24, 0.048, 752, 255, SLIDE_HALF + 0.002],
  ['rail', 0.12, 0.05, 1022, 358, FRAME_HALF + 0.014],
];

/**
 * 같은 몸체를 쓰는 변형을 만들 수 있게 일부를 고를 수 있다
 * @param {object} options
 * @param {string} options.slide 슬라이드를 칠할 표면 이름
 * @param {string} [options.tail] 슬라이드 뒤쪽 끝. 없으면 slide 와 같다
 * @param {string} [options.shell] 손잡이 어깨와 등. 없으면 slide 와 같다
 * @param {number} options.shellTile 슬라이드와 어깨의 질감 한 장이 덮는 길이
 * @param {string} options.gripBack 손잡이 뒤쪽 판
 * @param {number} options.gripBackTile 손잡이 뒤쪽 판의 질감 한 장이 덮는 길이
 * @param {boolean} options.dots 손잡이 뒤쪽 판에 작은 점을 넣을지
 * @param {string} options.notches 미끄럼 방지 턱의 바탕
 * @param {string} options.foresight 가늠쇠
 * @param {string} options.trigger 방아쇠를 칠할 표면 이름
 * @param {string} options.magazine 탄창 받침을 칠할 표면 이름
 * @param {string} options.chamber 약실을 칠할 표면 이름
 * @param {number} options.sight 가늠쇠를 앞뒤로 옮기는 거리(화소)
 * @param {string} options.grip 손잡이 앞쪽 판
 * @param {string} options.steel 몸체의 나사와 옆면의 작은 조각
 * @param {Record<string, string>} options.details buildDark 의 묶음 이름마다 칠할 표면. 적지 않은 묶음은 'dark'
 * @param {[string, string, THREE.BufferGeometry[], number][]} options.extra 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @param {[string, string, THREE.BufferGeometry[], number][]} options.front 슬라이드 앞쪽과 총열 아래의 부품
 * @param {[string, ...number[]][]} options.marks 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z]
 * @param {Record<string, number | number[]>} options.sheet 각인 모음의 자리표
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildLexingtonParts({
  slide = 'body', tail = slide, shell = slide, shellTile = 0.9, grip = 'grip', gripBack = grip, gripBackTile = 0.42, dots = true,
  notches = 'dark', foresight = 'dark', trigger = 'dark', magazine = 'body', chamber = 'brass', sight = 0, front = buildFront(), marks = MARKS, sheet = DECALS,
  steel = 'steel', details = {}, extra = [],
} = {}) {
  const small = buildDark(dots);
  const recolored = small.filter(([name]) => (details[name] ?? 'dark') !== 'dark');
  const parts = [
    ['frame', 'body', buildFrame(), 0.9],
    ['shell', shell, buildShell(), shellTile],
    ['slide', slide, buildSlide(), shellTile],
    ['tail', tail, buildTail(), tail === slide ? shellTile : 0.9],
    ['grip', grip, buildGrip(), 0.42],
    ['grip-back', gripBack, [buildGripBack()], gripBackTile],
    ['steel', steel, buildSteel(), 0.4],
    ['dark', 'dark', small.filter((group) => !recolored.includes(group)).flatMap(([, pieces]) => pieces), 0.4],
    ...recolored.map(([name, pieces]) => [name, details[name], pieces, 0.4]),
    ['notches', notches, buildNotches(), 0.4],
    ['foresight', foresight, [buildForesight(sight)], 0.4],
    ['chamber', chamber, [box(492, 122, 614, 166, SLIDE_HALF - 0.03, 0.02)], 0.4],
    ['trigger', trigger, [buildTrigger()], 0.4],
    ['magazine', magazine, buildMagazine(), 0.9],
    ...front,
    ...extra,
  ].filter(([, , pieces]) => pieces.length > 0).map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));

  parts.push({ name: 'void', geometry: finish(plug(1180, 0.0605, BARREL_Y), 1), material: { surface: 'void' } });
  if (marks.length > 0) {
    parts.push({
      name: 'decals',
      geometry: mergeGeometries(marks.flatMap((mark) => place(sheet, ...mark))).toNonIndexed(),
      material: { surface: 'decal' },
    });
  }
  return parts;
}

export async function writeLexington(outputPath) {
  const { decal, ...surfaces } = await buildLexingtonTextures();
  await writeModel(outputPath, 'lexington', buildLexingtonParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/lexington.glb');
  await writeLexington(output);
  const { size } = await stat(output);
  console.log(`models/lexington.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
