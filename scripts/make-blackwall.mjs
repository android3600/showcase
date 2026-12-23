// 블랙월 건 모델 만들기: 도형을 조립해 models/blackwall-gun.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:blackwall 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildBlackwallTextures, DECALS } from './blackwall-textures.mjs';
import { both, createShapes, decalPlane, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 그림을 폭 1512 로 키워 잰 화소 위치. 270화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 270;
const X = (px) => (px - 756) / SCALE;
const Y = (py) => (330 - py) / SCALE;
const BODY_HALF = 0.17;
const GRIP_HALF = 0.145;
const PACK_HALF = 0.19; // 배터리
const HANDLE_HALF = 0.125; // 앞손잡이에서 손이 닿는 쪽
const BARREL_PX = 234;
const BARREL_Y = Y(BARREL_PX);
const BORE = 0.045;
const SHROUD = 0.137; // 총열 덮개 반지름
const CELL = { px: 901.5, radius: 0.187 }; // 앞쪽 원통
const PACK_LEAN = 0.36; // 배터리가 앞으로 기운 각도

const { tube, slab, screw, box, rail, place, pipe, plug, trigger } = createShapes(X, Y);

/** 긴 통의 옆선을 잘게 나눈다. 길쭉한 면이 남으면 표면에 줄이 보인다 */
const refine = (profile, step) => profile.flatMap(([a, r], i) => {
  const [b, q] = profile[i + 1] ?? [a, r];
  const count = Math.max(1, Math.ceil(Math.abs(b - a) / step));
  return Array.from({ length: count }, (_, k) => [a + ((b - a) * k) / count, r + ((q - r) * k) / count]);
});

/** 세워 놓은 원통. 아래에서 위로 적은 [화소 y, 반지름] */
const post = (px, profile) =>
  new THREE.LatheGeometry(refine(profile, 20).map(([py, r]) => new THREE.Vector2(r, Y(py))), 56).translate(X(px), 0, 0);

const point = ([px, py, z = 0]) => new THREE.Vector3(X(px), Y(py), z);

/** 두 점을 잇는 축을 따라 돌려 만든 부품. profile 은 [시작에서의 비율, 반지름] */
function spindle(from, to, profile) {
  const [a, b] = [point(from), point(to)];
  const along = b.clone().sub(a);
  const length = along.length();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
  return new THREE.LatheGeometry(profile.map(([t, r]) => new THREE.Vector2(r, t * length)), 28).applyQuaternion(turn).translate(a.x, a.y, a.z);
}

/** 점들을 지나는 전선 */
const wire = (points, radius, steps) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(point), false, 'centripetal'), steps, radius, 14);

/** 전선 끝의 꺾임 방지 주름 */
const boot = (from, to, thin, thick) => spindle(from, to, [
  [0, 0], [0, thin], [0.08, thick], [0.2, thick], [0.26, thin], [0.36, thin], [0.42, thick], [0.54, thick], [0.6, thin], [0.72, thin], [0.8, thick], [1, thick], [1, 0],
]);

/** 옆으로 뚫린 구멍이 줄지어 난 총열 덮개. 구멍 하나가 든 네모 칸을 둥글게 이어 붙인다 */
function buildShroud() {
  const [wall, radius, step, sides] = [0.026, 0.036, 42, 6];
  const row = (Math.PI * SHROUD) / 4; // 한 줄이 차지하는 둘레. 여덟 줄이다
  const position = [];
  /** 펼친 판의 [길이 방향, 둘레] 위치를 통 위로 옮긴다 */
  const bend = ([x, v], r) => [x, BARREL_Y + r * Math.cos(v / SHROUD), -r * Math.sin(v / SHROUD)];
  const quad = (a, b, c, d) => position.push(...a, ...b, ...c, ...a, ...c, ...d);
  const inside = SHROUD - wall;
  /** 바깥 면과 안쪽 면을 함께 붙인다 */
  const skin = (a, b, c, d) => {
    quad(...[a, b, c, d].map((q) => bend(q, SHROUD)));
    quad(...[d, c, b, a].map((q) => bend(q, inside)));
  };
  for (let k = 0; k < 8; k += 1) {
    const middle = (k + 0.5) * row;
    // 좌우가 같아지도록 엇갈린 줄을 거울처럼 짝짓는다
    const shifted = Math.min(k, 7 - k) % 2 === 0;
    const start = shifted ? 1123 : 1102;
    for (let i = 0; i < 3; i += 1) {
      const center = X(start + (i + 0.5) * step);
      const [w, h] = [step / SCALE / 2, row / 2];
      const edge = Array.from({ length: sides * 4 }, (_, n) => {
        const t = ((n % sides) / sides) * 2 - 1;
        return [[t * w, -h], [w, t * h], [-t * w, h], [-w, -t * h]][Math.floor(n / sides)];
      });
      const rim = edge.map(([a, b]) => [center + (a / Math.hypot(a, b)) * radius, middle + (b / Math.hypot(a, b)) * radius]);
      const outer = edge.map(([a, b]) => [center + a, middle + b]);
      edge.forEach((_, n) => {
        const m = (n + 1) % edge.length;
        skin(outer[n], outer[m], rim[m], rim[n]);
        quad(bend(rim[n], SHROUD), bend(rim[m], SHROUD), bend(rim[m], inside), bend(rim[n], inside)); // 구멍의 벽
      });
    }
    const [from, to] = (shifted ? [1102, 1123] : [1228, 1249]).map(X);
    for (let n = 0; n < sides; n += 1) {
      const [low, high] = [n, n + 1].map((v) => k * row + (v / sides) * row);
      skin([from, low], [to, low], [to, high], [from, high]);
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
}

/** 초록 몸체: 뒤쪽 받침, 손잡이, 앞쪽 원통, 둘을 잇는 아래 팔 */
const buildPaint = () => [
  slab([
    [345, 246], [571, 246], [593, 232], [677, 232], [679, 212], [866, 211], [882, 203], [1000, 203], [1007, 210], [1007, 306], [996, 320],
    [700, 321], [640, 299], [586, 298], [576, 316], [352, 316], [342, 306], [342, 250],
  ], BODY_HALF, 0.032),
  // 위쪽의 작은 덮개와 몸체 앞의 두꺼운 테
  slab([[678, 190], [684, 184], [728, 183], [752, 196], [764, 214], [678, 214]], 0.115, 0.02),
  slab([[978, 206], [1002, 206], [1008, 212], [1008, 304], [998, 317], [978, 317]], BODY_HALF + 0.01, 0.012),
  slab([
    ...smoothOutline([
      [636, 292], [648, 316], [632, 350], [606, 398], [582, 438], [567, 464], [566, 476], [596, 490], [628, 500], [646, 484], [656, 462], [674, 428], [692, 397], [706, 382],
      [714, 362], [716, 340], [736, 314], [740, 296], [690, 288],
    ], 64),
  ], GRIP_HALF, 0.055),
  slab([[640, 462], [660, 468], [790, 517], [806, 520], [872, 520], [872, 567], [848, 568], [838, 573], [792, 573], [660, 518], [636, 504], [626, 484]], 0.1, 0.034),
  post(CELL.px, [[557, 0], [557, CELL.radius - 0.012], [554, CELL.radius], [351, CELL.radius], [345, CELL.radius - 0.014], [338, 0.15], [328, 0.137], [314, 0.137], [300, 0.137]]),
  // 원통 바닥의 돌림 마개
  post(CELL.px, [[604, 0], [604, 0.14], [601, 0.158], [574, 0.17], [567, 0.17], [564, 0.16], [564, 0]]),
  ...Array.from({ length: 14 }, (_, i) => {
    const angle = ((i + 0.5) / 14) * 2 * Math.PI;
    return box(CELL.px - 5, 575, CELL.px + 5, 602, 0.012, 0.006).translate(-X(CELL.px), 0, 0.162).rotateY(angle).translate(X(CELL.px), 0, 0);
  }),
  // 전선 단자가 달린 자리
  post(516, [[326, 0], [326, 0.105], [318, 0.125], [306, 0.13]]),
];

/** 뒤쪽 위에 얹힌 구리 통 */
const buildCopper = () => [
  tube(refine([[331, 0], [331, 0.086], [335, 0.098], [380, 0.098], [382, 0.094], [680, 0.094]], 20), Y(221)),
  rail([[-0.05, 200], [0.05, 200], [0.05, 191.5], [0.035, 190], [-0.035, 190], [-0.05, 191.5]], 562, 678, 0.005),
];

/** 총열 덮개와 총열 */
const buildMuzzle = () => [
  buildShroud(),
  pipe(1249, 1262, SHROUD, 0.09, BARREL_Y),
  pipe(1040, 1246, 0.07, BORE, BARREL_Y),
  tube([[1000, 0], [1000, 0.112], [1062, 0.112], [1062, 0.13], [1066, SHROUD], [1080, SHROUD], [1083, 0.127], [1088, 0.127], [1091, SHROUD], [1102, SHROUD], [1102, 0.07]], BARREL_Y),
];

/** 총열 아래의 톱니 레일 */
const buildRail = () => [
  rail([[-0.075, 280], [0.075, 280], [0.095, 270], [0.08, 260], [-0.08, 260], [-0.095, 270]], 1004, 1247, 0.006),
  rail([[-0.05, 296], [0.05, 296], [0.05, 276], [-0.05, 276]], 1004, 1240, 0.004),
  ...Array.from({ length: 7 }, (_, i) => 1012 + i * 34).map((px) =>
    rail([[-0.075, 299], [0.075, 299], [0.1, 290], [0.08, 278], [-0.08, 278], [-0.1, 290]], px, px + 22, 0.005)),
];

const HANDLE_HOLE = smoothOutline([
  [1127, 306], [1154, 306], [1181, 306], [1192, 317], [1192, 360], [1192, 405], [1192, 450], [1192, 490], [1179, 503], [1154, 503], [1129, 503], [1115, 489],
  [1115, 450], [1115, 405], [1115, 360], [1115, 318],
], 64);

/** 네모난 앞손잡이 */
const buildHandle = () => [
  slab([[1062, 297], [1234, 297], [1234, 530], [1228, 543], [1212, 550], [1116, 550], [1104, 545], [1062, 545]], 0.085, 0.02, [HANDLE_HOLE]),
  slab([
    ...smoothOutline([
      [1050, 300], [1055, 318], [1047, 350], [1044, 390], [1045, 440], [1047, 490], [1051, 528], [1064, 544], [1100, 545], [1111, 536], [1111, 480], [1111, 400], [1111, 330], [1108, 302], [1080, 299],
    ], 52),
  ], HANDLE_HALF, 0.036),
];

/** 손잡이 밑의 배터리 */
const buildPack = () => [
  slab([[508, 544], [531, 518], [560, 494], [618, 508], [620, 541], [700, 580], [705, 597], [688, 668], [493, 597]], PACK_HALF, 0.03),
  slab([[528, 527], [540, 516], [612, 545], [606, 558]], PACK_HALF + 0.008, 0.006),
  ...[[560, 470, 625, 494, 0.128], [557, 479, 622, 503, 0.138]].map(([ax, ay, bx, by, half]) =>
    slab([[ax, ay], [bx, by], [bx - 3, by + 8], [ax - 3, ay + 8]], half, 0.012)),
];

/** 배터리 바닥 테와 앞쪽 걸쇠 */
const buildPackTrim = () => [
  slab([[492, 596], [690, 666], [685, 680], [488, 609]], PACK_HALF + 0.012, 0.01),
  slab([[684, 574], [704, 582], [703, 594], [680, 585]], PACK_HALF - 0.05, 0.006),
  slab([[634, 545], [652, 551], [650, 560], [631, 552]], 0.07, 0.006),
];

/** 뒤에서 배터리로 이어지는 굵은 전선의 길 */
const LOOP = [[416, 368], [380, 367], [335, 369], [290, 384], [260, 412], [257, 442], [278, 470], [325, 484], [375, 491], [420, 508], [432, 513]];

/** 전선과 단자 */
const buildCables = () => [
  post(515, [[346, 0], [346, 0.1], [341, 0.112], [334, 0.112], [332, 0.1], [329, 0.1], [327, 0.112], [318, 0.112], [318, 0]]),
  post(511, [[385, 0], [385, 0.07], [376, 0.09], [344, 0.09]]),
  spindle([514, 367], [440, 370], [[0, 0], [0, 0.066], [0.5, 0.062], [0.9, 0.04], [1, 0.036], [1, 0]]),
  boot([444, 369], [408, 368], 0.026, 0.045),
  wire(LOOP, 0.031, 80),
  boot([420, 507], [462, 528], 0.03, 0.05),
  spindle([458, 526], [522, 556], [[0, 0], [0, 0.036], [0.15, 0.055], [0.5, 0.068], [1, 0.07], [1, 0]]),
  // 조준 장치에서 나와 몸체 위를 지나 반대편으로 넘어간다
  wire([[900, 164, 0.13], [868, 165, 0.13], [832, 180, 0.12], [800, 194, 0.115], [776, 197, 0.11], [748, 184, 0.09], [726, 165, 0.03], [716, 166, -0.04], [718, 186, -0.07], [720, 200, -0.07]], 0.026, 70),
  // 전선을 묶은 끈
  box(775, 208, 784, 324, BODY_HALF + 0.012, 0.008),
  new THREE.TorusGeometry(0.036, 0.011, 8, 24).rotateY(Math.PI / 2).translate(X(779.5), Y(196.5), 0.111),
];

/** 위로 갈수록 좁아지게 한다 */
function taper(geometry) {
  const p = geometry.getAttribute('position');
  const [low, high] = [Y(140), Y(76)];
  for (let i = 0; i < p.count; i += 1) {
    const t = THREE.MathUtils.clamp((p.getY(i) - low) / (high - low), 0, 1);
    p.setZ(i, p.getZ(i) * (1 - 0.26 * t));
  }
  return geometry;
}

const SCOPE_HALF = 0.16;

/** 냉각판 한 장. 수가 많아 모서리를 한 번만 깎는다 */
function fin(outline) {
  const bevel = 0.004;
  const depth = 2 * (SCOPE_HALF - bevel);
  return new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([px, py]) => new THREE.Vector2(X(px), Y(py)))), {
    depth, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 1,
  }).translate(0, 0, -depth / 2);
}

/** 옆면에 줄지어 난 작은 은빛 점 */
const dots = (count, left, gap, top, size, half) => Array.from({ length: count }, (_, i) =>
  new THREE.BoxGeometry(size / SCALE, 5.5 / SCALE, 2 * half).translate(X(left + i * gap), Y(top), 0));

/** 조준 장치의 은빛 냉각판과 앞뒤 덮개 */
const buildScopeSilver = () => [
  ...Array.from({ length: 24 }, (_, i) => 847 + i * 10.4).map((px) => {
    // 뒤쪽 아래에는 검은 상자가 있어 냉각판이 짧다
    const [top, bottom] = [px > 1000 ? 76 : 83, px < 908 ? 113 : 166];
    const lean = (py) => px + (py - 80) * 0.23;
    return fin([[lean(top), top], [lean(top) + 5.4, top], [lean(bottom) + 5.4, bottom], [lean(bottom), bottom]]);
  }),
  slab([[812, 88], [818, 84], [842, 84], [848, 112], [820, 112], [812, 104]], SCOPE_HALF + 0.004, 0.008),
  slab([[970, 81], [998, 81], [1001, 97], [973, 97]], SCOPE_HALF + 0.004, 0.005),
  slab([[1092, 77], [1108, 77], [1114, 84], [1134, 136], [1134, 148], [1108, 148]], SCOPE_HALF + 0.002, 0.01),
].map(taper).concat([
  // 전선 단자
  spindle([936, 162, 0.13], [896, 164, 0.13], [[0, 0], [0, 0.04], [0.5, 0.04], [0.55, 0.03], [0.62, 0.03], [0.66, 0.037], [1, 0.034], [1, 0]]),
  ...dots(12, 945, 13.4, 170, 6, SCOPE_HALF + 0.006),
  ...dots(8, 848, 9.6, 124.5, 4.6, SCOPE_HALF + 0.004),
]);

/** 조준 장치의 검은 속과 받침 */
const buildScopeDark = () => [
  taper(slab([[816, 90], [1096, 86], [1128, 140], [1128, 176], [934, 176], [926, 156], [822, 156], [810, 146], [810, 116], [816, 110]], SCOPE_HALF - 0.022, 0.01)),
  slab([[812, 114], [926, 114], [932, 134], [932, 156], [824, 156], [812, 146]], SCOPE_HALF, 0.008),
  slab([[930, 160], [1134, 160], [1146, 170], [1148, 184], [1138, 189], [930, 189]], SCOPE_HALF + 0.002, 0.01),
  slab([[846, 206], [856, 188], [872, 180], [940, 180], [996, 186], [1002, 206]], 0.1, 0.01),
  // 앞을 보는 감지기
  pipe(1120, 1160, 0.082, 0.058, Y(157)),
  pipe(1120, 1147, 0.06, 0.034, Y(157)),
];

const SCREWS = [
  [988, 217, 0.026, BODY_HALF + 0.01], [988, 293, 0.026, BODY_HALF + 0.01], [610, 262, 0.031, BODY_HALF], [370, 298, 0.022, BODY_HALF], [562, 300, 0.022, BODY_HALF],
  [663, 388, 0.031, GRIP_HALF], [614, 423, 0.033, GRIP_HALF], [684, 513, 0.031, 0.1], [823, 541, 0.031, 0.1],
  [1090, 373, 0.028, HANDLE_HALF], [1067, 488, 0.028, HANDLE_HALF], [1209, 522, 0.028, 0.085],
];

const buildSilver = () => [
  ...SCREWS.flatMap(([px, py, r, z]) => both((side) => screw(px, py, side * (z - 0.0055), r * 0.42))),
  slab([[794, 238], [812, 235], [970, 235], [972, 238], [972, 242], [794, 242]], BODY_HALF + 0.005, 0.001),
  // 원통의 눈금 창
  slab(smoothOutline([[900, 397], [909, 396], [918, 397], [919, 420], [919, 450], [919, 480], [918, 501], [909, 502], [900, 501], [899, 480], [899, 450], [899, 420]], 40), CELL.radius + 0.004, 0.004),
];

/** 방아쇠, 나사 자리, 홈, 통 뒤쪽 마개 */
const buildDark = () => [
  ...SCREWS.flatMap(([px, py, r, z]) => both((side) => screw(px, py, side * (z - 0.007), r))),
  ...SCREWS.flatMap(([px, py, r, z]) => both((side) => new THREE.TorusGeometry(r, 0.006, 6, 20).translate(X(px), Y(py), side * z))),
  slab(smoothOutline([[897, 393], [909, 391], [921, 393], [923, 420], [923, 450], [923, 480], [921, 505], [909, 507], [897, 505], [895, 480], [895, 450], [895, 420]], 40), CELL.radius + 0.001, 0.004),
  box(790, 245.5, 974, 249.5, BODY_HALF + 0.002, 0.001),
  slab([[691, 192], [726, 191], [736, 204], [691, 205]], 0.119, 0.004),
  tube([[326, 0.05], [326, 0.088], [328, 0.094], [334, 0.094], [334, 0.05], [326, 0.05]], Y(221)),
  slab([[328, 236], [334, 228], [570, 228], [570, 250], [334, 266], [328, 260]], 0.1, 0.01),
  post(CELL.px, [[568, 0.15], [568, 0.176], [555, 0.176], [555, 0.15]]),
  slab([[696, 362], [722, 366], [742, 370], [742, 378], [724, 383], [698, 390]], 0.062, 0.014),
  trigger([[726, 314, 26], [730, 332, 24], [737, 348, 17], [742, 364, 11]], 0.056),
];

const buildDecals = () => [
  ['caution', 0.235, 0.106, 547, 590, PACK_HALF + 0.002, PACK_LEAN],
  ['hazard', 0.095, 0.11, CELL.px + 8, 533, CELL.radius + 0.003],
  ['gauge', 0.066, 0.36, 909, 449, CELL.radius + 0.006],
  ['panel', 0.335, 0.133, 927, 274, BODY_HALF + 0.002],
  ['maker', 0.165, 0.038, 1160, 537, 0.087],
  ['serial', 0.15, 0.028, 376, 262, BODY_HALF + 0.002],
  ['arrow', 0.03, 0.03, 1218, 372, 0.087],
].flatMap((plate) => place(DECALS, ...plate)).map((g) => g.toNonIndexed());

/**
 * 변형 모델은 바꿀 표면 이름과 덧붙일 부품만 넘긴다
 * @param {object} [options]
 * @param {[string, number]} [options.body] 몸체의 [표면, 질감 크기]
 * @param {string} [options.stock] 뒤쪽 위에 얹힌 통
 * @param {string} [options.muzzle] 총열과 덮개
 * @param {[string, number]} [options.rail] 총열 아래 레일의 [표면, 질감 크기]
 * @param {[string, number]} [options.handle] 앞손잡이의 [표면, 질감 크기]
 * @param {() => THREE.BufferGeometry[]} [options.muzzleShape] 총열과 덮개의 모양
 * @param {() => THREE.BufferGeometry[]} [options.marks] 더 붙일 각인
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildBlackwallParts({
  body = ['paint', 0.8], stock = 'copper', muzzle = 'burnt', rail: rails = ['dark', 0.5], handle = ['polymer', 0.3],
  muzzleShape = buildMuzzle, marks = () => [], extra = [],
} = {}) {
  const parts = [
    ['body', body[0], buildPaint(), body[1]],
    ['copper', stock, buildCopper(), 0.9],
    ['muzzle', muzzle, muzzleShape(), 0.6],
    ['rail', rails[0], buildRail(), rails[1]],
    ['handle', handle[0], buildHandle(), handle[1]],
    ['pack', 'polymer', buildPack(), 0.3],
    ['pack-trim', 'dark', buildPackTrim(), 0.5],
    ['cables', 'cable', buildCables(), 0.3],
    ['scope', 'silver', buildScopeSilver(), 0.5],
    ['scope-core', 'dark', buildScopeDark(), 0.5],
    ['silver', 'silver', buildSilver(), 0.5],
    ['dark', 'dark', buildDark(), 0.5],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));

  const holes = [plug(1185, BORE + 0.001, BARREL_Y), plug(1140, 0.035, Y(157))];
  parts.push({ name: 'void', geometry: mergeGeometries(holes.map((g) => finish(g, 1))), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries([...buildDecals(), ...marks()]), material: { surface: 'decal' } });
  return parts;
}

/** 얼룩무늬 칠 한 장이 덮는 길이. 총 전체를 한 번에 덮어 얼룩 자리가 원본 그림과 맞는다 */
export const CAMO_TILE = 4;

/** 블랙월 건에서는 검지만 변형에서는 몸체와 같은 색인 곳: 총열 뿌리, 몸체 위의 단추와 받침, 손잡이 밑 고리, 배터리 바닥의 줄 */
const buildPaintedTrim = () => [
  tube([[1001, 0.1], [1001, 0.115], [1060, 0.115], [1062, 0.112], [1062, 0.1]], BARREL_Y),
  slab([[846, 205], [856, 187], [872, 179], [928, 179], [928, 205]], 0.103, 0.01),
  slab([[691, 191], [726, 190], [736, 203], [691, 204]], 0.121, 0.004),
  ...[[560, 469, 625, 493, 0.132], [557, 478, 622, 502, 0.142]].map(([ax, ay, bx, by, half]) =>
    slab([[ax - 1, ay], [bx + 1, by], [bx - 2, by + 8], [ax - 4, ay + 8]], half, 0.012)),
  slab([[491, 599], [688, 669], [686, 675], [489, 605]], PACK_HALF + 0.014, 0.004),
];

const CAMO = { body: ['camo', CAMO_TILE], rail: ['camo', CAMO_TILE], handle: ['camo', CAMO_TILE], stock: 'gunmetal' };

/** 체서피크: 붉은 바탕에 잿빛 얼룩. 조준 장치 아래도 붉고 총열은 열에 물들었다 */
export const buildChesapeakeParts = () => buildBlackwallParts({
  ...CAMO,
  muzzle: 'blued',
  extra: [
    ['trim', 'camo', [
      ...buildPaintedTrim(),
      slab([[930, 153], [1128, 153], [1136, 160], [1138, 180], [1132, 190], [930, 190]], SCOPE_HALF + 0.0035, 0.005),
      slab([[807, 114], [820, 114], [823, 134], [823, 152], [815, 152], [807, 146]], SCOPE_HALF - 0.01, 0.006),
    ], CAMO_TILE],
    ['collar', 'violet', [tube([[1066, 0.12], [1066, SHROUD + 0.002], [1080, SHROUD + 0.003], [1100, SHROUD + 0.002], [1100, 0.12]], BARREL_Y)], 0.5],
    ['loop', 'cord', [wire(LOOP, 0.0325, 80)], 0.3],
  ],
});

const CAN = 0.15; // 피즈데츠의 막힌 총열 덮개 반지름

/** 구멍 없이 매끈한 총열 덮개. 앞쪽 끝에는 세로 홈이 난 테가 있다 */
const buildCan = () => [
  tube(refine([[1000, 0], [1000, 0.112], [1066, 0.112], [1067, 0.127], [1069, 0.133], [1124, 0.133], [1126, 0.127], [1129, 0.127],
    [1131, CAN - 0.003], [1133, CAN], [1221, CAN], [1224, CAN - 0.004], [1224, 0.139], [1258, 0.139], [1263, 0.132], [1263, 0.086], [1261, 0.082], [1240, 0.08]], 20), BARREL_Y),
  pipe(1040, 1254, 0.081, BORE, BARREL_Y),
  ...Array.from({ length: 14 }, (_, i) =>
    box(1227, 328, 1261, 332, 0.018, 0.005).translate(0, 0.14, 0).rotateX(((i + 0.5) / 14) * 2 * Math.PI).translate(0, BARREL_Y, 0)),
];

/** 둥근 덮개의 위쪽 옆면을 따라 휘어 붙인 글자 */
const buildStamp = () => both((side) => {
  const g = decalPlane(DECALS, 'stamp', 0.29, 0.087, 10);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const angle = 0.56 + p.getY(i) / CAN;
    const r = CAN + 0.0015;
    p.setXYZ(i, X(1181) + side * p.getX(i), BARREL_Y + r * Math.sin(angle), side * r * Math.cos(angle));
  }
  g.computeVertexNormals();
  return g.toNonIndexed();
});

/** 피즈데츠: 두 톤의 주황색 몸체에 소브오일 글자, 노란 끈, 막힌 총열 덮개 */
export const buildPizdetsParts = () => buildBlackwallParts({
  ...CAMO,
  muzzle: 'gunmetal',
  muzzleShape: buildCan,
  marks: () => [...place(DECALS, 'logo', 0.5, 0.115, 692, 254, BODY_HALF + 0.002).map((g) => g.toNonIndexed()), ...buildStamp()],
  extra: [
    ['trim', 'camo', buildPaintedTrim(), CAMO_TILE],
    ['strap', 'strap', [
      box(774, 207, 785, 325, BODY_HALF + 0.015, 0.008),
      new THREE.TorusGeometry(0.038, 0.014, 10, 28).rotateY(Math.PI / 2).translate(X(779.5), Y(195.5), 0.111),
    ], 0.3],
  ],
});

export async function writeBlackwall(outputPath) {
  const { decal, ...surfaces } = await buildBlackwallTextures();
  await writeModel(outputPath, 'blackwall-gun', buildBlackwallParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/blackwall-gun.glb');
  await writeBlackwall(output);
  const { size } = await stat(output);
  console.log(`models/blackwall-gun.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
