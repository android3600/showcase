// 누에 모델 만들기: 도형을 조립해 models/nue.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:nue 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';
import { DECALS as DORADA_DECALS } from './dorada-textures.mjs';
import { buildNueTextures, DECALS } from './nue-textures.mjs';
import { DECALS as RISKIT_DECALS } from './riskit-textures.mjs';

// 크게 키운 그림에서 잰 위치를 그대로 쓰고, 376화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 376;
const X = (px) => (px - 683) / SCALE;
const Y = (py) => (455 - py) / SCALE;
const FRONT = 1338; // 슬라이드 앞쪽 끝
const SLIDE_HALF = 0.19;
const FRAME_HALF = 0.182;
const GRIP_HALF = 0.2;
const BARREL_Y = Y(164);
const BORE = 0.064;

const { tube, slab, screw, box, rail, ring, place, pipe, plug } = createShapes(X, Y);

/** 슬라이드 윗면의 단면. 위쪽 모서리가 깎여 있다. grow 만큼 부풀리고, bottom 은 아래 끝 화소 */
const topSection = (grow = 0, bottom = 122) => {
  const [half, rise] = [SLIDE_HALF + grow, grow * SCALE];
  return [[-half, bottom], [half, bottom], [half, 92], [half - 0.07, 64 - rise], [-half + 0.07, 64 - rise], [-half, 92]];
};

/** 점마다 앞뒤로 민다 */
function shift(geometry, amount) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setX(i, p.getX(i) + amount(p.getX(i), p.getY(i)));
  return geometry;
}

/** 옆면을 따라가는 도드라진 줄 */
function bead(points, z, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map(([px, py]) => new THREE.Vector3(X(px), Y(py), z)), false, 'centripetal');
  return new THREE.TubeGeometry(curve, points.length * 5, radius, 8);
}

const moved = (geometry, z) => geometry.translate(0, 0, z);

function buildTop() {
  // 뒤쪽 끝은 위로 갈수록 앞으로 눕는다
  const rear = shift(rail(topSection(), 145, 522), (x, y) => (x < X(200) ? ((y - Y(122)) / (Y(64) - Y(122))) * (80 / SCALE) : 0));
  const serrations = Array.from({ length: 14 }, (_, i) =>
    shift(rail(topSection(0.011), 212 + i * 16.5, 221 + i * 16.5, 0.004), (_x, y) => (y - Y(122)) * 0.28));
  const nose = shift(rail(topSection(), 724, FRONT), (x, y) => (x > X(1300) ? ((y - Y(122)) / (Y(64) - Y(122))) * (-10 / SCALE) : 0));
  return [
    rear, ...serrations, nose,
    slab([[790, 112], [1232, 112], [1204, 124], [1180, 138], [834, 138], [815, 126]], SLIDE_HALF + 0.001, 0.008),
  ];
}

/** 가는 세로 홈이 이어진 판. 위에서 본 톱니 윤곽을 위아래로 뽑는다 */
function buildRibs() {
  const [left, right, pitch] = [806, 1190, 8];
  const edge = [];
  for (let px = left; px < right; px += pitch) {
    edge.push([X(px), SLIDE_HALF - 0.022], [X(px + pitch * 0.35), SLIDE_HALF - 0.014], [X(px + pitch * 0.65), SLIDE_HALF - 0.014]);
  }
  edge.push([X(right), SLIDE_HALF - 0.022]);
  const outline = [...edge, ...edge.map(([x, z]) => [x, -z]).reverse()];
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z))),
    { depth: Y(130) - Y(225), bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g.translate(0, Y(225), 0);
}

function buildSlide() {
  const rear = [
    [146, 120], [522, 120], [525, 132], [537, 143], [706, 143], [720, 133], [725, 120], [788, 118], [814, 127], [829, 141],
    [814, 208], [802, 224], [770, 238], [104, 238], [116, 216],
  ];
  const muzzle = [[-SLIDE_HALF, 212], [SLIDE_HALF, 212], [SLIDE_HALF, 117], [-SLIDE_HALF, 117]];
  return [
    slab(rear, SLIDE_HALF, 0.014),
    // 앞쪽 덩어리: 뒤는 비스듬히 깎이고, 앞은 총열이 지나는 구멍이 뚫려 있다
    slab([[1224, 117], [1236, 117], [1236, 239], [1186, 239], [1162, 228], [1156, 214], [1172, 160], [1194, 131]], SLIDE_HALF, 0.012),
    rail(muzzle, 1228, FRONT + 1, 0.012, [[164, 0.105]]),
    slab([[1226, 208], [1304, 208], [1288, 220], [1276, 239], [1226, 239]], SLIDE_HALF, 0.01),
  ];
}

function buildFrame() {
  const receiver = [
    [84, 258], [100, 253], [1330, 253], [1330, 286], [976, 286], [976, 320], [505, 320], [470, 345], [440, 395], [330, 420],
    [182, 372], [178, 330], [150, 312], [84, 302], [76, 284],
  ];
  const teeth = [[982, 1011], [1035, 1090], [1114, 1170], [1194, 1250], [1274, 1330]];
  return [
    slab(receiver, FRAME_HALF, 0.022),
    slab([[430, 396], [466, 418], [480, 445], [497, 468], [482, 493], [450, 483], [420, 474]], 0.12, 0.02),
    slab([[972, 295], [1330, 295], [1330, 318], [972, 318]], FRAME_HALF + 0.006, 0.016),
    ...teeth.map(([left, right]) => slab([[left, 328], [right, 328], [right, 352], [left, 352]], 0.165, 0.014)),
  ];
}

/** 손잡이 위쪽 덮개와 방아쇠울. 변형 모델에서 몸체와 색을 달리하는 부품 */
const buildShell = () => [
  // 손잡이 위쪽 덮개
  slab([[234, 276], [384, 273], [402, 306], [470, 309], [483, 322], [414, 396], [350, 400], [336, 430], [276, 418], [266, 350]],
    GRIP_HALF + 0.012, 0.024),
  // 방아쇠울: 앞쪽에서 내려와 뒤로 굽은 갈고리
  slab([[700, 366], [860, 366], [859, 392], [828, 446], [726, 510], [640, 510], [629, 496], [640, 485], [694, 486], [722, 471],
    [737, 446], [740, 415], [728, 391]], 0.085, 0.016),
];

/** 총열 아래의 어두운 안쪽 뼈대 */
const buildRail = () => [
  box(760, 218, 1326, 258, 0.155, 0.01),
  slab([[492, 314], [1322, 314], [1322, 338], [902, 338], [880, 372], [712, 372], [690, 352], [474, 352]], 0.135, 0.02),
];

function buildGrip() {
  const core = [
    [180, 312], [245, 268], [395, 268], [480, 312], [440, 396], [440, 468], [412, 500], [330, 760], [300, 800], [120, 760],
    [80, 700], [96, 660], [172, 405], [180, 370],
  ];
  const base = [
    [60, 710], [92, 695], [140, 701], [195, 730], [245, 747], [288, 728], [306, 700], [330, 720], [318, 776], [346, 804], [351, 832], [344, 862],
    [296, 884], [64, 780], [49, 757],
  ];
  return [
    slab(core, GRIP_HALF, 0.05),
    slab(base, GRIP_HALF + 0.016, 0.034),
    ...both((side) => bead([[186, 402], [222, 420], [264, 452], [310, 470], [352, 486], [356, 512], [330, 590], [300, 690], [278, 722],
      [244, 738], [196, 724], [146, 700], [112, 694]], side * GRIP_HALF, 0.014)),
  ];
}

const buildPanel = () => [
  slab([[184, 414], [218, 432], [264, 464], [342, 494], [344, 510], [318, 588], [286, 690], [242, 724], [194, 712], [146, 688],
    [102, 686], [108, 660], [176, 432]], GRIP_HALF + 0.007, 0.03),
];

const buildTrigger = () => [
  slab([[520, 346], [583, 346], [575, 392], [562, 430], [557, 484], [543, 459], [530, 447], [514, 446], [514, 421], [528, 404], [524, 384], [516, 364]],
    0.045, 0.012),
];

/** 공이치기, 가늠자와 가늠쇠, 핀 */
function buildDark() {
  const hammer = [[122, 196], [106, 188], [92, 172], [76, 174], [60, 201], [34, 210], [27, 230], [40, 247], [62, 240], [90, 246], [130, 240]];
  const eye = Array.from({ length: 12 }, (_, i) => [47 + 8 * Math.cos((i * Math.PI) / 6), 226 + 8 * Math.sin((i * Math.PI) / 6)]);
  return [
    slab(hammer, 0.055, 0.012, [eye]),
    // 가늠자: 바닥 위에 기둥 두 개
    box(250, 58, 356, 72, 0.12, 0.006),
    ...both((side) => moved(slab([[256, 62], [262, 39], [284, 31], [346, 48], [352, 62]], 0.038, 0.008), side * 0.07)),
    slab([[1212, 68], [1241, 34], [1307, 34], [1307, 68]], 0.036, 0.008),
    box(1152, 60, 1316, 68, 0.06, 0.004),
    box(976, 283, 1326, 298, FRAME_HALF - 0.02, 0.004),
    ...both((side) => ring(323, 320, side * (GRIP_HALF + 0.012), 0.062, 0.01)),
    ...both((side) => screw(790, 312, side * (FRAME_HALF - 0.002), 0.056)),
    ...both((side) => screw(262, 198, side * (SLIDE_HALF + 0.03), 0.05)),
    tube([[1290, 0], [1326, 0], [1326, 0.032], [1290, 0.032]], Y(230)), // 총열 아래 막대
    pipe(1236, FRONT + 5, 0.1, BORE, BARREL_Y),
  ];
}

/** 안전장치가 앉은 자리 */
const buildSeat = () => [
  slab([[172, 246], [206, 186], [236, 156], [266, 154], [312, 173], [346, 201], [392, 212], [399, 246]], SLIDE_HALF + 0.006, 0.006),
];

/** 덮개 색의 작은 나사와 단추, 테두리 */
function buildFittings() {
  const capsule = [[346, 410], [360, 405], [424, 427], [436, 441], [430, 462], [416, 466], [352, 441], [340, 426]];
  return [
    slab(capsule, GRIP_HALF + 0.022, 0.012),
    ...both((side) => screw(323, 320, side * (GRIP_HALF + 0.012), 0.048)),
    ...both((side) => ring(790, 312, side * (FRAME_HALF + 0.004), 0.05, 0.008)),
    ...both((side) => bead([[340, 408], [360, 400], [428, 423], [442, 441], [434, 466], [414, 471], [350, 446], [335, 426], [340, 408]],
      side * (GRIP_HALF + 0.012), 0.01)),
  ];
}

/** 손잡이 바닥의 단추 */
const buildSlot = () => [
  slab([[140, 766], [152, 760], [234, 797], [246, 815], [238, 826], [200, 823], [146, 797]], GRIP_HALF + 0.022, 0.012),
  ...both((side) => bead([[136, 764], [152, 754], [237, 792], [252, 815], [240, 832], [198, 829], [142, 802], [136, 764]],
    side * (GRIP_HALF + 0.016), 0.009)),
];

/** 몸체 뒤쪽을 덮는 꼬리 */
const buildTail = () => [
  slab([[74, 284], [83, 257], [100, 251], [186, 251], [206, 272], [246, 274], [262, 330], [172, 380], [170, 334],
    [144, 316], [84, 305]], FRAME_HALF + 0.004, 0.022),
];

/** 손잡이 앞면을 따라 내려오는 띠 */
const buildStrap = () => [slab([[424, 400], [452, 400], [450, 474], [424, 508], [340, 768], [312, 768]], 0.13, 0.02)];

/** 안전장치 손잡이와 방아쇠 앞의 멈춤쇠, 울의 핀 */
const buildLever = () => [
  ...both((side) => ring(262, 198, side * (SLIDE_HALF + 0.022), 0.066, 0.022)),
  ...both((side) => screw(262, 198, side * (SLIDE_HALF + 0.036), 0.022)),
  ...both((side) => moved(slab([[302, 194], [380, 219], [377, 249], [366, 250], [292, 222]], 0.022, 0.01), side * (SLIDE_HALF + 0.02))),
  slab([[634, 360], [654, 364], [650, 385], [629, 380]], 0.05, 0.008),
  ...both((side) => screw(766, 398, side * 0.083, 0.018)),
];

/** 총을 이루는 부품의 표면 이름. 변형 모델은 필요한 것만 바꾼다 */
const NUE = { decals: [['maker', 0.83, 0.1297, 598, 180, SLIDE_HALF + 0.002]] };

/**
 * @param {object} options
 * @param {string} [options.top] 슬라이드 윗면을 칠할 표면 이름
 * @param {string} [options.slide] 슬라이드 옆면
 * @param {string} [options.ribs] 슬라이드 옆면의 세로 홈
 * @param {THREE.BufferGeometry[]} [options.flank] 세로 홈 자리를 대신할 도형
 * @param {string} [options.seat] 안전장치가 앉은 자리
 * @param {string} [options.frame] 몸체
 * @param {string} [options.shell] 손잡이 위쪽 덮개와 방아쇠울, 작은 나사와 단추
 * @param {string} [options.gripBody] 손잡이 뼈대와 바닥 단추
 * @param {string} [options.grip] 손잡이 판
 * @param {string} [options.accent] 공이치기, 가늠자
 * @param {string} [options.trigger] 방아쇠
 * @param {string} [options.lever] 안전장치 손잡이
 * @param {string} [options.chamber] 약실
 * @param {number} [options.boreEnd] 총구 구멍이 끝나는 화소 x
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, ...number[]][]} options.decals 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildNueParts({
  decals, top = 'silver', slide = 'slide', frame = 'frame', shell = frame, gripBody = shell, grip = 'grip', accent = 'dark', lever = 'silver',
  chamber = top, ribs = slide, flank = [buildRibs()], seat = accent, trigger = accent, boreEnd = 1244, sheet = DECALS, extra = [],
} = NUE) {
  const parts = [
    ['frame', frame, buildFrame(), 1],
    ['shell', shell, buildShell(), 1],
    ['rail', 'rail', buildRail(), 0.5],
    ['top', top, buildTop(), 1],
    ['slide', slide, buildSlide(), 1],
    ['ribs', ribs, flank, 1],
    ['seat', seat, buildSeat(), 1],
    ['chamber', chamber, [box(512, 74, 734, 150, SLIDE_HALF - 0.03, 0.03)], 1],
    ['grip', gripBody, buildGrip(), 1],
    ['panel', grip, buildPanel(), 0.6],
    ['dark', accent, buildDark(), 0.4],
    ['trigger', trigger, buildTrigger(), 0.4],
    ['slot', gripBody, buildSlot(), 0.5],
    ['fittings', shell, buildFittings(), 0.5],
    ['lever', lever, buildLever(), 0.5],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));

  parts.push({ name: 'void', geometry: finish(plug(boreEnd, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({
    name: 'decals',
    geometry: mergeGeometries(decals.flatMap((plate) => place(sheet, ...plate))).toNonIndexed(),
    material: { surface: 'decal' },
  });
  return parts;
}

/** 데스 앤 택스: 보라 줄무늬 슬라이드와 자줏빛 몸체에 회색 손잡이를 쓴다 */
export const buildTaxesParts = () => buildNueParts({
  top: 'stripes',
  slide: 'paint',
  shell: 'shell',
  seat: 'paint',
  chamber: 'silver',
  decals: NUE.decals,
  extra: [
    ['tail', 'shell', buildTail(), 1],
    ['strap', 'frame', buildStrap(), 1],
    ['pin', 'frame', both((side) => screw(790, 312, side * (FRAME_HALF + 0.003), 0.044)), 0.5],
  ],
});

/** 리스크잇의 슬라이드 옆면: 세로 홈 없이 매끈하게 패여 있고, 위쪽 경계에만 잔 톱니가 있다 */
function buildSmoothFlank() {
  const [left, right, pitch] = [836, 1184, 8];
  const count = (right - left) / pitch;
  const teeth = Array.from({ length: count }, (_, i) => [[left + i * pitch, 141], [left + (i + 0.5) * pitch, 135]]).flat();
  const [half, foot] = [SLIDE_HALF - 0.02, SLIDE_HALF - 0.035];
  return [
    rail([[-half, 216], [half, 216], [half, 124], [-half, 124]], 800, 1236, 0.004),
    // 몸체와 맞닿는 아래쪽은 안으로 비스듬히 깎인다
    rail([[-foot, 253], [foot, 253], [half, 232], [half, 212], [-half, 212], [-half, 232]], 108, 1322, 0.004),
    slab([[left, 128], ...teeth, [right, 141], [right, 128]], SLIDE_HALF - 0.004, 0.001),
  ];
}

/** 리스크잇: 온통 초록인 슬라이드와 손잡이, 방아쇠에 검은 몸체를 쓴다 */
export const buildRiskitParts = () => buildNueParts({
  top: 'sheen',
  slide: 'green',
  flank: buildSmoothFlank(),
  seat: 'green',
  chamber: 'silver',
  gripBody: 'rubber',
  grip: 'studs',
  trigger: 'green',
  sheet: RISKIT_DECALS,
  decals: [
    ['maker', 0.92, 0.12, 578, 180, SLIDE_HALF + 0.002],
    ['serial', 0.42, 0.0492, 640, 288, FRAME_HALF + 0.002],
  ],
  extra: [
    ['tail', 'rubber', buildTail(), 1],
    ['strap', 'frame', buildStrap(), 1],
    // 안전장치 자리를 두르는 검은 틈
    ['seat-line', 'dark', [slab([[163, 246], [201, 181], [233, 149], [268, 147], [316, 167], [349, 194], [399, 206], [406, 246]],
      SLIDE_HALF + 0.002, 0.002)], 1],
    // 몸체 앞쪽 홈을 따라가는 은빛 줄
    ['line', 'silver', [box(980, 295, 1328, 302, FRAME_HALF + 0.01, 0.004)], 0.5],
  ],
});

/** 라 칭고나 도라다의 총구 앞 보정기: 은빛 윗면이 비스듬한 틈 세 개로 갈라져 있다 */
function buildCompensator() {
  const [left, right] = [1339, 1594];
  const lean = (_x, y) => (Y(64) - y) * 0.68;
  const nose = (y) => ((y - Y(110)) / (Y(64) - Y(110))) * (-14 / SCALE);
  const ribs = [[left, 1377], [1407, 1435], [1465, 1493], [1523, right]].map(([from, to]) =>
    shift(rail(topSection(0, 110), from, to, 0.006), (x, y) => {
      if (from === left && x < X(1360)) return 0;
      return to === right && x > X(1570) ? nose(y) : lean(x, y);
    }));
  const body = [[-SLIDE_HALF, 214], [SLIDE_HALF, 214], [SLIDE_HALF, 108], [-SLIDE_HALF, 108]];
  return {
    ribs,
    body: [
      rail(body, left, right, 0.012, [[164, 0.105]]),
      slab([[left, 238], [1592, 238], [1589, 250], [1574, 266], [1536, 291], [left, 291]], SLIDE_HALF - 0.004, 0.014),
      slab([[left, 297], [1530, 297], [1492, 352], [left, 352]], SLIDE_HALF - 0.016, 0.014),
    ],
    dark: [
      box(left + 4, 78, 1572, 118, 0.15, 0.01),
      box(1322, 242, left + 8, 348, 0.165, 0.004), // 몸체와 이어지는 목
      slab([[left + 4, 207], [1584, 207], [1580, 240], [1524, 300], [left + 4, 300]], SLIDE_HALF - 0.034, 0.008),
      ...[1377, 1435, 1493].map((x) => slab([[x + 31, 109], [x + 61, 109], [x + 76, 131], [x + 70, 137], [x + 50, 137]], SLIDE_HALF + 0.002, 0.004)),
      pipe(left, right + 6, 0.1, BORE, BARREL_Y),
    ],
  };
}

/** 라 칭고나 도라다: 덩굴무늬를 새긴 금빛 슬라이드에 총구 보정기를 달고, 손잡이에 장식을 새긴다 */
export function buildDoradaParts() {
  const compensator = buildCompensator();
  return buildNueParts({
    top: 'gilded',
    slide: 'engraved',
    ribs: 'gold',
    seat: 'gold',
    chamber: 'silver',
    boreEnd: 1420,
    sheet: DORADA_DECALS,
    decals: [
      ['title', 0.5, 0.0683, 962, 113, SLIDE_HALF + 0.005],
      ['crown', 0.13, 0.13, 252, 512, GRIP_HALF + 0.009, 0.27],
      ['flower', 0.29, 0.435, 218, 622, GRIP_HALF + 0.009, 0.27],
    ],
    extra: [
      ['plaque', 'gold', [box(864, 98, 1060, 128, SLIDE_HALF + 0.003, 0.003)], 0.6], // 이름을 새긴 매끈한 자리
      ['compensator-top', 'silver', compensator.ribs, 1],
      ['compensator', 'slide', compensator.body, 1],
      ['compensator-dark', 'dark', compensator.dark, 0.4],
    ],
  });
}

export async function writeNue(outputPath) {
  const { decal, ...surfaces } = await buildNueTextures();
  await writeModel(outputPath, 'nue', buildNueParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/nue.glb');
  await writeNue(output);
  const { size } = await stat(output);
  console.log(`models/nue.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
