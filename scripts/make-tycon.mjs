// 타이콘 모델 만들기: 도형을 조립해 models/tycon.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:tycon 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildTyconTextures, DECALS } from './tycon-textures.mjs';

// 3.78배로 키운 그림에서 잰 위치를 그대로 쓰고, 276화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 276;
const X = (px) => (px - 755) / SCALE;
const Y = (py) => (390 - py) / SCALE;
const UPPER_HALF = 0.155;
const FRAME_HALF = 0.172;
const GRIP_HALF = 0.172;
const BASE_HALF = 0.18;
const REAR_HALF = 0.16;
const BARREL_PX = 172;
const BARREL_Y = Y(BARREL_PX);
const BORE = 0.056;
const FRONT = 1233; // 기울기를 주기 전 앞면의 자리

const { block, slab, screw, box, rail, ring, place, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();

/** 높이마다 앞면이 있는 자리. 위에서 아래로 갈수록 앞으로 나오다가 끝에서 살짝 들어간다 */
const frontAt = (py) => (py < 340 ? FRONT + (py - 219) * 0.24 : 1262 - (py - 340) * 0.22);

/** from 보다 앞에 있는 점을 비스듬한 앞면에 맞춰 옮긴다 */
function rake(geometry, from = 1150) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    if (p.getX(i) > X(from)) p.setX(i, p.getX(i) + (frontAt(390 - p.getY(i) * SCALE) - FRONT) / SCALE);
  }
  return geometry;
}

/** 옆면 한쪽에만 얇게 붙는 판 */
const strip = (left, top, right, bottom, z, thick = 0.012, radius = 0.004) => sides((side) => [
  block((X(left) + X(right)) / 2, (Y(top) + Y(bottom)) / 2, side * z, X(right) - X(left), Y(top) - Y(bottom), 2 * thick, radius),
]);

/** 뒤쪽 통의 둥근 네모 단면 */
const rearSection = (half, tall) => Array.from({ length: 48 }, (_, i) => {
  const angle = (i / 48) * 2 * Math.PI;
  const soft = (v) => Math.sign(v) * Math.abs(v) ** 0.8;
  return [soft(Math.cos(angle)) * half, 171 - soft(Math.sin(angle)) * tall];
});

/** 총열을 감싼 검은 윗몸 */
const buildUpper = () => [
  rake(rail([[-UPPER_HALF, 221], [UPPER_HALF, 221], [UPPER_HALF, 146], [UPPER_HALF - 0.05, 125], [-UPPER_HALF + 0.05, 125], [-UPPER_HALF, 146]],
    560, FRONT, 0.01, [[BARREL_PX, 0.1]])),
  // 통 뒤끝 마개와 앞쪽 이음 고리
  rail(rearSection(REAR_HALF + 0.004, 51), 248, 295, 0.03),
  rail(rearSection(REAR_HALF, 49), 290, 316, 0.006),
  rail(rearSection(REAR_HALF + 0.003, 50.5), 553, 588, 0.008),
];

/** 가죽처럼 오돌토돌한 뒤쪽 통 */
const buildWrap = () => [rail(rearSection(REAR_HALF + 0.008, 50.5), 312, 555, 0.014)];

/** 뒤쪽 위에 얹은 조준 장치 */
const buildSight = () => [
  slab([[393, 86], [400, 77], [540, 76], [587, 81], [587, 119], [545, 118], [500, 123], [460, 130], [430, 130], [408, 122], [406, 104], [393, 102]], 0.085, 0.014),
  slab([[440, 79], [585, 82], [585, 104], [440, 104]], 0.098, 0.01),
  box(314, 114, 400, 126, 0.05, 0.006),
];

/** 윗몸을 덮은 회색 덮개. 앞쪽은 매끈하고 뒤쪽은 빗금을 새겼다 */
const buildCover = () => [
  slab([[698, 91], [800, 98], [905, 107], [915, 112], [915, 122], [897, 172], [888, 180], [780, 180], [745, 171], [698, 153]], UPPER_HALF + 0.02, 0.035),
];
const buildRibs = () => [slab([[622, 87], [704, 91], [704, 180], [626, 180], [626, 121], [622, 118]], UPPER_HALF + 0.012, 0.024)];

/** 방아쇠울 안쪽 (찍은 점) */
const GUARD = smoothOutline([[577, 290], [640, 287], [708, 288], [722, 302], [716, 330], [694, 374], [610, 374], [566, 366], [545, 346], [540, 320], [552, 300]]);

/** 몸체와 앞손잡이, 총열 아래 덮개 */
const buildFrame = () => [
  slab([[522, 221], [780, 221], [780, 287], [522, 287]], FRAME_HALF - 0.004, 0.012),
  // 모서리를 크게 굴린 몸통. 위쪽 모서리는 윗몸 속에 묻는다
  slab([
    [680, 212], [1231, 212], [1262, 338], [1250, 396], [918, 396], [902, 401], [891, 416], [817, 588], [782, 617], [577, 613],
    [690, 360], [712, 302], [700, 287], [680, 262],
  ], FRAME_HALF, 0.085),
];

/** 뒷손잡이 */
const buildGrip = () => [
  slab([
    [352, 221], [346, 250], [347, 263], [366, 277], [379, 294], [384, 312], [381, 332], [368, 360], [335, 425], [313, 480], [303, 515], [300, 545],
    [431, 560], [530, 230], [530, 221],
  ], GRIP_HALF, 0.055),
];

/** 손잡이 앞쪽 뼈대와 방아쇠울, 앞손잡이로 이어지는 가는 다리 */
const buildBridge = () => [
  slab([
    [526, 224], [580, 224], [580, 284], [558, 290], [544, 304], [538, 320], [542, 346], [556, 372], [546, 386], [528, 394], [514, 416], [500, 455],
    [480, 530], [474, 556], [428, 558],
  ], 0.15, 0.03),
  slab([[522, 262], [735, 262], [725, 330], [690, 396], [584, 396], [548, 384], [522, 372]], 0.08, 0.018, [GUARD]),
  slab([[448, 552], [482, 550], [500, 564], [578, 606], [606, 612], [606, 655], [576, 640], [470, 580], [446, 576]], 0.07, 0.018),
];

/** 손잡이 바닥판과 앞쪽 탄창 바닥판 */
const buildBases = () => [
  slab([[300, 542], [350, 549], [375, 555], [398, 570], [449, 579], [446, 603], [350, 603], [318, 597], [296, 582], [296, 556]], BASE_HALF, 0.026),
  slab([[577, 612], [610, 610], [624, 599], [672, 602], [782, 616], [798, 621], [795, 634], [773, 678], [630, 657], [580, 648]], BASE_HALF, 0.02),
];

/** 은빛 선과 나사, 노리쇠, 멈치 */
const buildSteel = () => [
  ...strip(586, 178, 1212, 188, UPPER_HALF),
  ...strip(908, 376, 1236, 386, 0.158),
  ...strip(530, 241, 590, 246, FRAME_HALF, 0.006, 0.002),
  slab([[592, 234], [604, 230], [668, 223], [676, 226], [676, 240], [655, 250], [604, 253], [594, 249]], FRAME_HALF + 0.022, 0.012),
  slab([[590, 257], [672, 252], [672, 256], [590, 261]], FRAME_HALF + 0.006, 0.003),
  slab([[664, 149], [698, 153], [698, 166], [668, 164]], UPPER_HALF + 0.034, 0.008),
  box(296, 119, 311, 134, 0.09, 0.006),
  slab([[1054, 217], [1070, 197], [1163, 197], [1156, 213], [1146, 217]], UPPER_HALF + 0.006, 0.004),
  slab([[300, 540], [350, 547], [375, 553], [398, 568], [449, 577], [449, 580], [398, 572], [375, 557], [350, 551], [300, 544]], BASE_HALF - 0.004, 0.002),
  slab([[610, 608], [624, 597], [676, 600], [676, 603], [625, 601], [611, 612]], BASE_HALF - 0.002, 0.002),
  box(720, 634, 764, 638, BASE_HALF + 0.006, 0.003),
  ...sides((side) => [
    ring(340, 153, side * (REAR_HALF + 0.008), 0.046, 0.009), ring(398, 190, side * (REAR_HALF + 0.006), 0.04, 0.009),
    screw(340, 153, side * (REAR_HALF + 0.004), 0.022), screw(398, 190, side * (REAR_HALF + 0.002), 0.02),
    ring(722, 257, side * FRAME_HALF, 0.036, 0.007), ring(510, 364, side * 0.148, 0.032, 0.008),
    ring(890, 239, side * FRAME_HALF, 0.024, 0.006), ring(974, 239, side * FRAME_HALF, 0.024, 0.006),
    screw(655, 203, side * UPPER_HALF, 0.014),
  ]),
];

/** 가늠쇠, 총열, 방아쇠와 어두운 틈 */
const buildDark = () => [
  slab([[1160, 128], [1166, 114], [1178, 108], [1188, 114], [1191, 128]], 0.03, 0.006),
  pipe(1080, 1227, 0.096, BORE, BARREL_Y),
  trigger([[591, 280, 26], [590, 304, 21], [595, 326, 17], [606, 343, 13], [625, 355, 8]], 0.056),
  slab([[1072, 212], [1080, 201], [1156, 201], [1151, 212]], UPPER_HALF + 0.01, 0.003),
  ...strip(1000, 158, 1022, 177, UPPER_HALF - 0.004, 0.008),
  ...strip(1140, 158, 1170, 177, UPPER_HALF - 0.004, 0.008),
  slab([[638, 656], [642, 632], [664, 616], [700, 606], [704, 614], [668, 626], [658, 640], [656, 658]], BASE_HALF + 0.004, 0.003),
  box(662, 164, 700, 180, UPPER_HALF + 0.024, 0.006),
  ...sides((side) => [
    screw(722, 257, side * FRAME_HALF, 0.034), screw(510, 364, side * 0.148, 0.03),
    screw(340, 153, side * (REAR_HALF + 0.001), 0.046), screw(398, 190, side * (REAR_HALF - 0.001), 0.04),
  ]),
  // 덮개 앞면의 가로 홈 (상상해서 채운 자리)
  ...[258, 284, 310].map((py) => rake(box(FRONT - 8, py, FRONT + 2, py + 13, 0.07, 0.006))),
];

/** 조준 장치와 통 뒤끝의 노란 표시 */
const buildYellow = () => [
  box(516, 86, 549, 96, 0.101, 0.003),
  ...[[157, 167], [179, 189]].map(([top, bottom]) => box(296, top, 311, bottom, REAR_HALF + 0.003, 0.004)),
];

const DEFAULT_DECALS = [
  ['maker', 0.88, 0.12, 1104, 304, FRAME_HALF + 0.002],
  ['label', 0.44, 0.034, 958, 203, UPPER_HALF + 0.002],
  ['glow', 0.42, 0.05, 1130, 153, UPPER_HALF + 0.002],
  ['mark', 0.07, 0.07, 679, 646, BASE_HALF + 0.002],
  ['plate', 0.14, 0.07, 728, 655, BASE_HALF + 0.002],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.upper] 총열을 감싼 윗몸
 * @param {string} [options.wrap] 뒤쪽 통
 * @param {string} [options.cover] 윗몸을 덮은 덮개
 * @param {string} [options.ribs] 덮개 뒤쪽의 빗금 새긴 자리
 * @param {string} [options.frame] 몸체와 앞손잡이
 * @param {string} [options.grip] 뒷손잡이
 * @param {string} [options.base] 바닥판과 방아쇠울, 조준 장치
 * @param {string} [options.steel] 은빛 선과 나사
 * @param {string} [options.accent] 방아쇠와 총열, 어두운 틈
 * @param {string} [options.signal] 노란 표시
 * @param {string} [options.lamp] 탄창 바닥의 붉은 표시등
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildTyconParts({
  upper = 'upper', wrap = 'wrap', cover = 'cover', ribs = 'ribs', frame = 'frame', grip = frame, base = 'base', steel = 'steel', accent = 'dark',
  signal = 'yellow', lamp = 'red', decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['upper', upper, buildUpper(), 0.8],
    ['wrap', wrap, buildWrap(), 0.42],
    ['sight', base, buildSight(), 0.6],
    ['cover', cover, buildCover(), 0.6],
    ['ribs', ribs, buildRibs(), 0.36],
    ['frame', frame, buildFrame(), 0.55],
    ['grip', grip, buildGrip(), 0.55],
    ['bridge', base, buildBridge(), 0.6],
    ['bases', base, buildBases(), 0.6],
    ['steel', steel, buildSteel(), 0.4],
    ['dark', accent, buildDark(), 0.4],
    ['signal', signal, buildYellow(), 0.4],
    ['lamp', lamp, [box(724, 615, 763, 633, BASE_HALF + 0.004, 0.004)], 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));

  parts.push({ name: 'void', geometry: finish(plug(1090, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({
    name: 'decals',
    geometry: mergeGeometries(decals.flatMap((plate) => place(sheet, ...plate))).toNonIndexed(),
    material: { surface: 'decal' },
  });
  return parts;
}

export async function writeTycon(outputPath) {
  const { decal, ...surfaces } = await buildTyconTextures();
  await writeModel(outputPath, 'tycon', buildTyconParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/tycon.glb');
  await writeTycon(output);
  const { size } = await stat(output);
  console.log(`models/tycon.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
