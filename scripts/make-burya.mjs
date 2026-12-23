// 테크트로니카 RT-46 부르야 모델 만들기: 도형을 조립해 models/burya.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:burya 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildBuryaTextures, DECALS } from './burya-textures.mjs';
import { both, createShapes, decalPlane, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 10배로 키운 그림에서 잰 위치를 그대로 쓰고, 900화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 900;
const X = (px) => (px - 1950) / SCALE;
const Y = (py) => (950 - py) / SCALE;
const BORE_PX = 722; // 실린더의 맨 아래 약실에서 쏘므로 총열이 낮다
export const BARREL_Y = Y(BORE_PX);
const BORE = 0.085;
const DRUM_PX = 535;
const DRUM_Y = Y(DRUM_PX);
const DRUM_R = 272;
const SHELL_HALF = 0.235;
const GRIP_HALF = 0.165;
const GUARD_HALF = 0.1;
const JOINT_HALF = 0.288;
const FRAME_HALF = 0.158;

/** 앞쪽 끝의 화소 자리들을 총열이 늘어난 만큼(stretch) 앞으로 민다. 몸통 가운데보다 뒤에 있는 점은 그대로 둔다 */
const extend = (outline, stretch, from = 2800) => outline.map(([px, py]) => [px > from ? px + stretch : px, py]);

const { tube, slab, screw, box, rail, ring, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const lathe = (points, y) => tube(points.map(([px, r]) => [px, r / SCALE]), y);

/** 실린더 옆면에 놓은 도형을 축 둘레로 돌린다. angle 0 이 옆, 90 이 위(도) */
function around(geometry, angle) {
  geometry.translate(0, -DRUM_Y, 0);
  geometry.rotateX((-angle * Math.PI) / 180);
  return geometry.translate(0, DRUM_Y, 0);
}
const sixTimes = (make) => Array.from({ length: 6 }, (_, k) => around(make(), k * 60));

/** 축에서 본 각도와 반지름(화소)을 앞에서 본 단면 자리로 바꾼다 */
const polar = (degree, radius, center = DRUM_PX) => {
  const angle = (degree * Math.PI) / 180;
  return [(Math.cos(angle) * radius) / SCALE, center - Math.sin(angle) * radius];
};
const arc = (from, to, radius, center, steps = 10) =>
  Array.from({ length: steps + 1 }, (_, i) => polar(from + ((to - from) * i) / steps, radius, center));

/** 두 점 사이에 놓은, 양 끝이 둥근 막대. thick 은 옆으로 나온 정도 */
function pill(x1, y1, x2, y2, radius, z, thick = radius / SCALE) {
  const [dx, dy] = [X(x2) - X(x1), Y(y2) - Y(y1)];
  const g = new THREE.CapsuleGeometry(radius / SCALE, Math.hypot(dx, dy), 5, 14);
  g.scale(1, 1, (thick * SCALE) / radius);
  g.rotateZ(Math.atan2(dy, dx) - Math.PI / 2);
  return g.translate((X(x1) + X(x2)) / 2, (Y(y1) + Y(y2)) / 2, z);
}

// 몸통 옆면이 나온 정도 [화소 y, 폭의 절반]. 위쪽 두 면은 위를 향해 비스듬하다
const PROFILE = [[490, 0.15], [532, 0.196], [635, SHELL_HALF + 0.006], [700, SHELL_HALF + 0.006], [722, SHELL_HALF]];
function reach(py) {
  const next = PROFILE.findIndex(([y]) => y >= py);
  if (next < 0) return SHELL_HALF;
  if (next === 0) return FRAME_HALF; // 몸통 위로는 검은 덮개의 옆면
  const [[y0, z0], [y1, z1]] = [PROFILE[next - 1], PROFILE[next]];
  return z0 + ((z1 - z0) * (py - y0)) / (y1 - y0);
}

/** 납작한 도형을 비스듬한 옆면에 밀착시킨다 */
const hug = (make) => both((side) => {
  const g = make();
  if (side < 0) g.rotateY(Math.PI);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setZ(i, p.getZ(i) + side * reach(950 - p.getY(i) * SCALE));
  return g;
});
/** 볼록한 윤곽에서 화소 높이 top 과 bottom 사이만 남긴다 */
function band(outline, top, bottom) {
  const cut = (points, line, keep) => points.flatMap(([x1, y1], i) => {
    const [x0, y0] = points[(i + points.length - 1) % points.length];
    const cross = [x0 + ((x1 - x0) * (line - y0)) / (y1 - y0), line];
    if (keep(y0) !== keep(y1)) return keep(y1) ? [cross, [x1, y1]] : [cross];
    return keep(y1) ? [[x1, y1]] : [];
  });
  return cut(cut(outline, top, (y) => y > top), bottom, (y) => y < bottom);
}

/** 옆면에 붙이는 얇은 판. 옆면이 꺾이는 높이마다 나눠서 꺾인 면에 고르게 붙는다 */
const patch = (outline, thick = 0.006) => PROFILE.flatMap(([top], i) => {
  const piece = band(outline, top, PROFILE[i + 1]?.[0] ?? 9999);
  if (piece.length < 3) return [];
  const shape = new THREE.Shape(piece.map(([px, py]) => new THREE.Vector2(X(px), Y(py))));
  return both((side) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: 2 * thick, bevelEnabled: false }).translate(0, 0, -thick);
    const p = g.getAttribute('position');
    for (let k = 0; k < p.count; k += 1) p.setZ(k, p.getZ(k) + side * reach(950 - p.getY(k) * SCALE));
    return g;
  });
});

const buildGrip = () => [
  slab([[508, 866], [955, 866], [935, 960], [938, 1040], [968, 1138], [846, 1140], [834, 1200], [820, 1400], [800, 1510], [700, 1590], [655, 1616], [455, 1616],
    [425, 1590], [406, 1530], [400, 1400], [405, 1200], [440, 1060], [482, 920]], GRIP_HALF, 0.085),
  ...sides((side) => [new THREE.SphereGeometry(62 / SCALE, 28, 18).scale(1, 1, 0.45).translate(X(576), Y(1455), side * GRIP_HALF)]),
];

/** 앞으로 갈수록 아래가 짧아지는 앞 끝. 앞면에 있는 점만 뒤로 당긴다 */
function rakeFront(g, front) {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const low = 950 - p.getY(i) * SCALE - 1110;
    if (p.getX(i) > X(front - 100) && low > 0) p.setX(i, p.getX(i) - (low * 0.42) / SCALE);
  }
  return g;
}

/** 붉은 총열 아래 덮개와 실린더를 받치는 뼈대 */
function buildShell(stretch) {
  const front = 3440 + stretch;
  // 앞 끝이 꺾이는 높이에서 둘로 나눠 앞면을 평평하게 둔다
  const upper = [[SHELL_HALF, 722], [SHELL_HALF, 1112], [-SHELL_HALF, 1112], [-SHELL_HALF, 722], ...arc(180, 360, 142, BORE_PX, 24)];
  const half = [[SHELL_HALF, 1110], [0.276, 1195], [0.276, 1282], [0.262, 1294]];
  return [
    rail(upper, 1560, front, 0.001),
    rakeFront(rail([...half, ...half.toReversed().map(([z, py]) => [-z, py])], 1560, front, 0.001), front),
    slab([[432, 712], [716, 706], [716, 866], [502, 866]], 0.19, 0.014),
    box(700, 814, 1580, 872, 0.19, 0.014),
  ];
}

/** 총열을 감싼, 옆면이 비스듬한 쇠 몸통 */
function buildBody(stretch) {
  const half = PROFILE.map(([py, z]) => [z, py]);
  return [rail([...half, ...arc(0, 180, 142, BORE_PX, 24), ...half.toReversed().map(([z, py]) => [-z, py])], 1660, 3440 + stretch, 0.006)];
}

/** 총열 위 덮개 가운데 비스듬히 잘린 윗판 */
const buildCover = () => [
  slab([[1672, 252], [3390, 252], [3390, 392], [2040, 392]], 0.17, 0.012),
  ...sides((side) => [pill(2325, 368, 3205, 368, 34, side * 0.166, 0.03), stud(2174, 325, side * 0.168, 0.03)]),
];

const GUARD = [
  [848, 1145], [1018, 1145], [1020, 1172], [1000, 1188], [935, 1190], [908, 1212], [898, 1350], [880, 1480], [865, 1535], [840, 1572], [838, 1625], [862, 1678],
  [1062, 1678], [1102, 1655], [1132, 1610], [1160, 1582], [1345, 1578], [1500, 1430], [1535, 1370], [1560, 1300], [1745, 1300], [1745, 1420], [1430, 1730],
  [1160, 1725], [1110, 1742], [700, 1742], [680, 1725], [650, 1725], [640, 1742], [470, 1742], [420, 1762], [370, 1745], [362, 1700], [405, 1625], [440, 1600],
  [480, 1620], [655, 1620], [700, 1594], [803, 1513], [824, 1400], [838, 1200],
];

/** 방아쇠울과 앞쪽 이음쇠 */
const buildGuard = () => [
  slab(GUARD, GUARD_HALF, 0.016),
  slab([[1560, 1396], [1560, 1140], [1600, 1100], [1702, 1100], [1745, 1142], [1745, 1396]], JOINT_HALF, 0.016),
];

/** 검은 뼈대: 뒤쪽 둥근 판, 위 덮개, 아래 레일 */
const buildFrame = (stretch) => [
  slab([[712, 268], ...arc(90, 180, 290, 560, 18).map(([z, py]) => [712 + z * SCALE, py]), [428, 650], [445, 702], [712, 702]], 0.2, 0.03),
  slab(extend([[1660, 262], [3396, 262], [3400, 400], [3420, 455], [3415, 492], [1660, 492]], stretch), FRAME_HALF, 0.01),
  slab([[700, 860], [1036, 874], [1006, 965], [990, 1030], [1010, 1100], [1016, 1142], [850, 1142], [820, 1000]], 0.12, 0.02),
  slab(smoothOutline([[1435, 872], [1560, 872], [1562, 1070], [1562, 1262], [1480, 1262], [1455, 1238], [1460, 1150], [1490, 1050], [1492, 990], [1450, 930]]), 0.13, 0.03),
  slab(extend([[1745, 1290], [3368, 1290], [3360, 1340], [3315, 1400], [2320, 1400], [2295, 1365], [2205, 1365], [2190, 1400], [2115, 1400], [2095, 1365], [1875, 1365],
    [1862, 1400], [1790, 1400], [1770, 1365], [1745, 1365]], stretch), 0.13, 0.012),
  // 가늠자와 공이치기 뭉치
  box(388, 192, 596, 290, 0.085, 0.01),
  lathe([[380, 0], [380, 128], [392, 138], [470, 138], [470, 0]], Y(598)),
];

/** 여섯 칸이 튀어나온 실린더와 앞쪽 고리 */
function buildDrum() {
  const section = Array.from({ length: 6 }, (_, k) => [
    ...arc(k * 60 - 25.5, k * 60 + 25.5, DRUM_R, DRUM_PX, 9), polar(k * 60 + 27, 226), polar(k * 60 + 33, 226),
  ]).flat();
  return [
    rail(section, 742, 1366, 0.006),
    lathe([[1376, 0], [1376, 266], [1386, 275], [1530, 275], [1554, 262], [1554, 0]], DRUM_Y),
    lathe([[1580, 0], [1580, 270], [1586, 275], [1662, 275], [1662, 0]], DRUM_Y),
    slab([[478, 420], [520, 414], [560, 462], [708, 462], [708, 560], [630, 566], [540, 540], [494, 480]], 0.207, 0.006),
    ...sides((side) => [pill(452, 556, 492, 606, 13, side * 0.196, 0.018)]),
  ];
}

/** 밝은 쇠: 총 위의 긴 띠와 총구 고리 */
const buildSteel = (stretch) => [
  slab(extend([[596, 206], [2150, 206], [2160, 236], [2254, 236], [2262, 208], [2722, 208], [2726, 236], [3320, 236], [3326, 208], [3360, 208], [3394, 234], [3412, 246],
    [3410, 300], [3396, 320], [3390, 260], [596, 260]], stretch), 0.09, 0.008),
];

/** 총열과 둥글게 부푼 총구 */
const buildMuzzle = (stretch) => [
  lathe(extend([[1560, BORE * SCALE], [1560, 138], [3436, 138], [3436, 178], [3452, 177], [3472, 168], [3486, 150], [3490, 128], [3486, 104], [3470, 92],
    [3440, BORE * SCALE], [1560, BORE * SCALE]], stretch), BARREL_Y),
];

/** 옆면에 박힌 세로 기둥. low 는 아래쪽의 짧은 기둥도 넣을지 */
const buildPosts = (stretch, low) => sides((side) => [
  pill(1650, 800, 1650, 952, 28, side * SHELL_HALF, 0.045), pill(1810, 800, 1810, 1012, 28, side * SHELL_HALF, 0.045),
  pill(3314 + stretch, 800, 3314 + stretch, 1012, 26, side * SHELL_HALF, 0.045),
  ...(low ? [2040, 2295, 3045].map((px) => pill(px, 1055, px, 1165, 30, side * SHELL_HALF, 0.055)) : []),
]);

/** 납작하게 부푼 못 머리 */
const stud = (px, py, z, radius) => new THREE.SphereGeometry(radius, 20, 10).scale(1, 1, 0.5).translate(X(px), Y(py), z);

/** 옆면의 못과 길쭉한 단추, 실린더 받침의 핀 */
const buildStuds = (stretch) => [
  ...sides((side) => [
    pill(1962, 936, 2238, 936, 27, side * SHELL_HALF, 0.024),
    stud(1906, 1105, side * SHELL_HALF, 0.04), stud(3185 + stretch, 1105, side * SHELL_HALF, 0.04), stud(730, 870, side * 0.19, 0.04),
    pill(826, 822, 826, 900, 22, side * 0.186, 0.028),
  ]),
  ...patch([[2240, 714], [2336, 714], [2330, 740], [2240, 740]], 0.014), ...patch([[2765, 714], [2884, 714], [2884, 740], [2771, 740]], 0.014),
];

const buildTrigger = () => [
  trigger([[1146, 888, 44], [1146, 930, 40], [1138, 990, 40], [1138, 1050, 36], [1150, 1114, 42]], 0.056),
  slab([[900, 976], [1080, 976], [1118, 950], [1136, 950], [1136, 1052], [1118, 1044], [1080, 1022], [900, 1020]], 0.04, 0.012),
];

/** 짙은 쇠: 뒤판의 테두리와 이음쇠 고리 */
const buildGun = () => [
  slab([...arc(92, 172, 302, 560, 20), ...arc(172, 92, 280, 560, 20)].map(([z, py]) => [712 + z * SCALE, py]), 0.212, 0.008),
  ...sides((side) => [
    ring(1652, 1185, side * JOINT_HALF, 0.056, 0.013), ring(1652, 1185, side * (JOINT_HALF - 0.004), 0.09, 0.01),
    ring(1202, 1650, side * GUARD_HALF, 0.054, 0.013), ring(418, 1712, side * GUARD_HALF, 0.034, 0.012), ring(645, 350, side * 0.2, 0.026, 0.007),
    pill(1445, 1592, 1590, 1450, 30, side * GUARD_HALF, 0.026),
  ]),
];

/** 어두운 홈과 구멍, 가늠쇠 */
const buildDark = (stretch, groove) => [
  slab(extend([[3100, 240], [3100, 206], [3180, 203], [3250, 166], [3280, 200], [3316, 206], [3316, 240]], stretch), 0.036, 0.006),
  slab(smoothOutline([[462, 200], [480, 172], [520, 160], [560, 172], [578, 200]], 30), 0.05, 0.01),
  slab([[352, 342], [402, 290], [500, 290], [470, 372], [418, 440]], 0.075, 0.012),
  lathe([[720, 0], [720, 205], [748, 205], [748, 0]], DRUM_Y),
  lathe([[1360, 0], [1360, 240], [1590, 240], [1590, 0]], DRUM_Y),
  ...[520, 560, 600, 640, 680].map((py) => box(372, py - 9, 400, py + 9, 0.1, 0.004)),
  ...sixTimes(() => rail([...arc(-14, 14, DRUM_R + 4, DRUM_PX, 4), ...arc(14, -14, DRUM_R - 20, DRUM_PX, 4)], 842, 1230, 0.002)),
  ...sixTimes(() => screw(1300, 508, (DRUM_R - 5) / SCALE, 0.02)),
  ...patch([[1684, 500], [1900, 500], [1886, 580], [1684, 580]]),
  ...patch(extend([[groove, 501], [2938, 501], [2944, 530], [groove, 530]], stretch)),
  ...patch(extend([[3104, 500], [3338, 500], [3330, 562], [3304, 580], [3140, 580], [3122, 562]], stretch)),
  ...patch(extend([[1902, 706], [3236, 706], [3166, 784], [1938, 784]], stretch), 0.008),
  ...sides((side) => [
    screw(1652, 1185, side * (JOINT_HALF - 0.006), 0.05), screw(1202, 1650, side * (GUARD_HALF - 0.006), 0.05), screw(645, 350, side * 0.196, 0.022),
    screw(418, 1712, side * (GUARD_HALF - 0.006), 0.03),
  ]),
  box(2830, 1250, 2890, 1290, 0.28, 0.003),
  lathe(extend([[3400, 0], [3400, 70], [3450, 70], [3450, 0]], stretch), Y(990)), // 앞면 아래의 둥근 마개 (상상해서 채운 자리)
];

/** 앞면 아래 마개를 두른 테 (상상해서 채운 자리) */
const buildCap = (stretch) => [pipe(3400 + stretch, 3458 + stretch, 92 / SCALE, 66 / SCALE, Y(990))];

/** 옆면 각인. 비스듬한 면에 붙는다 */
function engrave(sheet, name, width, height, px, py, turn = 0) {
  return hug(() => decalPlane(sheet, name, width / SCALE, height / SCALE, 16).rotateZ(turn).translate(0, Y(py), 0.004))
    .map((g) => g.translate(X(px), 0, 0));
}
/** 옆면에서 튀어나온 부품 둘레의 그늘 */
const shadows = (sheet, stretch, low) => [
  [1650, 876, 112, 270], [1810, 906, 112, 330], [3314 + stretch, 906, 104, 330], [1906, 1103, 106, 106], [3185 + stretch, 1103, 106, 106], [2100, 936, 400, 90],
  ...(low ? [2040, 2295, 3045].map((px) => [px, 1085, 115, 190]) : []),
].flatMap(([px, py, w, h]) => both((side) => decalPlane(sheet, 'shadow', w / SCALE, h / SCALE).rotateY(side < 0 ? Math.PI : 0)
  .translate(X(px), Y(py), side * (SHELL_HALF + 0.002))));

const DEFAULT_DECALS = [['caliber', 310, 62, 2088, 572], ['factory', 230, 46, 2918, 995, Math.PI / 2], ['mark', 250, 39, 1870, 434]];

/**
 * 변형 모델은 바꿀 표면 이름만 넘긴다
 * @param {object} [options]
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.shell] 총열 아래 덮개와 실린더 받침
 * @param {string} [options.body] 총열을 감싼 비스듬한 몸통
 * @param {string | null} [options.cover] 총열 위에 비스듬히 잘린 윗판. null 이면 넣지 않는다
 * @param {string} [options.drum] 실린더와 뒤쪽 밝은 판
 * @param {string} [options.frame] 뒤쪽 둥근 판, 위 덮개, 아래 레일
 * @param {string} [options.guard] 방아쇠울과 이음쇠
 * @param {string} [options.steel] 총 위의 긴 띠
 * @param {string} [options.gun] 고리와 테두리
 * @param {string} [options.muzzle] 총열과 총구
 * @param {string} [options.posts] 옆면의 세로 기둥
 * @param {string} [options.studs] 옆면의 못과 단추
 * @param {string} [options.trigger] 방아쇠
 * @param {string} [options.dark] 홈과 구멍, 가늠쇠
 * @param {number} [options.stretch] 총열을 앞으로 늘일 길이(화소)
 * @param {boolean} [options.lowPosts] 아래쪽의 짧은 기둥을 넣을지
 * @param {number} [options.groove] 몸통 위쪽 긴 홈이 시작하는 자리(화소)
 * @param {Record<string, number[] | number>} [options.sheet] 각인 모음의 자리표
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, 돌린 각도]. 폭과 높이도 화소
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildBuryaParts({
  grip = 'grip', shell = 'shell', body = 'body', cover = 'cover', drum = 'drum', frame = 'frame', guard = frame, steel = 'steel', gun = 'gun', muzzle = gun,
  posts = gun, studs = gun, trigger: lever = gun, dark = 'dark', stretch = 0, lowPosts = true, groove = 2272, sheet = DECALS, decals = DEFAULT_DECALS, extra = [],
} = {}) {
  const parts = [
    ['grip', grip, buildGrip(), 0.6],
    ['shell', shell, buildShell(stretch), 1.1],
    ['body', body, buildBody(stretch), 0.8],
    ...(cover ? [['cover', cover, buildCover(), 0.8]] : []),
    ['drum', drum, buildDrum(), 0.7],
    ['frame', frame, buildFrame(stretch), 0.4],
    ['guard', guard, buildGuard(), 0.6],
    ['steel', steel, buildSteel(stretch), 0.4],
    ['gun', gun, [...buildGun(), ...buildCap(stretch)], 0.4],
    ['muzzle', muzzle, buildMuzzle(stretch), 0.4],
    ['posts', posts, buildPosts(stretch, lowPosts), 0.4],
    ['studs', studs, buildStuds(stretch), 0.4],
    ['trigger', lever, buildTrigger(), 0.4],
    ['dark', dark, buildDark(stretch, groove), 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));
  parts.push({ name: 'void', geometry: finish(plug(2900 + stretch, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries([...decals.flatMap((plate) => engrave(sheet, ...plate)), ...shadows(sheet, stretch, lowPosts)].map((g) => g.toNonIndexed())), material: { surface: 'decal' } });
  return parts;
}

export async function writeBurya(outputPath) {
  const { decal, ...surfaces } = await buildBuryaTextures();
  await writeModel(outputPath, 'burya', buildBuryaParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/burya.glb');
  await writeBurya(output);
  const { size } = await stat(output);
  console.log(`models/burya.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
