// 말로리안 오버추어 모델 만들기: 도형을 조립해 models/overture.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:overture 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { along, GRIP_SHEET, gripZone } from './overture-grip.mjs';
import { buildOvertureTextures, DECALS } from './overture-textures.mjs';
import { clamp, mix } from './texture-tools.mjs';

// 6배로 키운 그림에서 잰 위치를 그대로 쓰고, 542화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 542;
const X = (px) => (px - 1150) / SCALE;
const Y = (py) => (560 - py) / SCALE;
const FRONT = 2106; // 총구 쪽 끝
export const FRAME_HALF = 0.145;
export const SHROUD_HALF = 0.165;
export const BARREL_Y = Y(250);
const BORE = 0.06;
const CYLINDER = { left: 800, right: 1010, y: 330, radius: 0.235, chambers: 6 };

const { tube, slab, screw, box, rail, ring, place, pipe, plug, trigger } = createShapes(X, Y);

/** 덮개의 좌우 두께 절반. 위아래로 갈수록 좁아져 앞에서 보면 모서리가 깎인 모양이 된다 */
const SHROUD_PROFILE = [[150, 0.08], [176, 0.09], [204, 0.158], [216, SHROUD_HALF], [440, SHROUD_HALF], [536, 0.105]];

/** 덮개의 단면 모양에 맞춰 좌우로 좁힌다 */
function contour(solid) {
  const g = new TessellateModifier(0.09, 6).modify(solid.toNonIndexed().deleteAttribute('uv'));
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    p.setZ(i, (p.getZ(i) * along(SHROUD_PROFILE, 560 - p.getY(i) * SCALE)) / SHROUD_HALF);
  }
  return g;
}

/** 옆모습대로 만든 덮개 */
const panel = (outline, half = SHROUD_HALF) => contour(slab(outline, half, 0.008));

/** 가운데로 총열이 지나도록 좌우로 나눈 덮개 */
const sidePanels = (outline, wall = 0.022) => both((side) => contour(slab(outline, wall, 0.008).translate(0, 0, side * (SHROUD_HALF - wall))));

/** 덮개와 같은 단면의 앞마개. holes 는 앞뒤로 뚫을 구멍 */
function cap(top, bottom, holes = []) {
  const profile = [[top, along(SHROUD_PROFILE, top)], ...SHROUD_PROFILE.filter(([py]) => py > top && py < bottom), [bottom, along(SHROUD_PROFILE, bottom)]];
  return rail([...profile.map(([py, half]) => [half, py]), ...profile.toReversed().map(([py, half]) => [-half, py])], 2064, FRONT, 0.008, holes);
}

/** 물결처럼 꺾인 틈의 위쪽 덮개 */
const buildUpperShroud = () => sidePanels([
  [1171, 200], [2068, 200], [2068, 293], [1985, 293], [1945, 331], [1803, 331], [1753, 293], [1591, 293], [1551, 331], [1409, 331],
  [1356, 293], [1171, 293],
]);

/** 글자가 새겨진 아래쪽 덮개. 밑은 군데군데 잘려 속이 보인다 */
const buildLowerShroud = () => [
  panel([[1171, 345], [1352, 345], [1389, 392], [1556, 392], [1596, 345], [1743, 345], [1783, 392], [1950, 392], [1987, 345], [2068, 345],
    [2068, 534], [1830, 534], [1802, 490], [1516, 490], [1500, 532], [1392, 532], [1350, 490], [1302, 442], [1171, 442]]),
  cap(345, 536),
];

/** 아래 덮개가 잘려 나간 곳에 드러난 속 덮개 */
const buildUnder = () => [
  panel([[1171, 436], [1306, 436], [1356, 486], [1290, 486], [1262, 504], [1171, 504]], 0.145),
  slab([[1160, 500], [1258, 506], [1262, 534], [1160, 536]], 0.105, 0.008),
  panel([[1240, 484], [1900, 484], [1900, 521], [1240, 521]], 0.155),
];

/** 덮개 틈으로 보이는 검은 속몸체와 총열 */
const buildCore = () => [
  rail([[0.128, 190], [0.128, 500], [-0.128, 500], [-0.128, 190]], 1160, 2070, 0.006, [[250, 0.09]]),
  rail([[0.08, 176], [0.15, 202], [-0.15, 202], [-0.08, 176]], 1160, 2032, 0.004),
  pipe(1900, FRONT + 8, 0.1, BORE, BARREL_Y),
  ...[[1338, 1374], [1664, 1700], [1964, 2000]].map(([left, right]) => box(left, 147, right, 162, 0.062, 0.003)),
  // 앞마개 옆의 가는 홈
  ...both((side) => box(2072, 206, 2082, 262, 0.012, 0.003).translate(0, 0, side * (SHROUD_HALF - 0.009))),
  box(1068, 362, 1166, 440, FRAME_HALF + 0.004, 0.005),
  slab(smoothOutline([[662, 456], [722, 456], [728, 462], [722, 468], [662, 468], [656, 462]], 30), FRAME_HALF + 0.004, 0.003),
  // 실린더 창의 안쪽
  tube([[766, 0], [766, 0.2], [774, 0.2], [774, 0]], Y(CYLINDER.y)),
  tube([[1050, 0], [1050, 0.12], [1068, 0.12], [1068, 0]], Y(CYLINDER.y)),
];

/** 윗면을 따라 이어지는 은빛 레일 */
const buildRib = () => [
  rail([[0.075, 150], [0.075, 178], [-0.075, 178], [-0.075, 150]], 1140, FRONT - 10, 0.008),
  slab([[1003, 150], [1150, 150], [1150, 172], [1122, 176], [1100, 164], [1003, 164]], 0.078, 0.006),
  box(782, 162, 1006, 178, 0.075, 0.005),
  box(680, 150, 784, 162, 0.07, 0.005),
];

/** 은빛 부품: 틈 속의 막대와 실린더 받침대 */
const buildSteel = () => [
  ...[[1415, 1532], [1803, 1922]].map(([left, right]) =>
    slab([[left, 348], [right - 14, 348], [right, 367], [left, 367]], 0.142, 0.006)),
  ...[[1445, 1503], [1840, 1900]].map(([left, right]) => slab([[left, 197], [right, 197], [right - 8, 207], [left + 8, 207]], 0.16, 0.004)),
  box(1066, 374, 1164, 392, FRAME_HALF + 0.012, 0.012),
  box(1066, 410, 1160, 428, FRAME_HALF + 0.012, 0.012),
  tube([[FRONT - 4, 0], [FRONT - 4, 0.042], [FRONT + 1, 0.042], [FRONT + 4, 0.036], [FRONT + 4, 0]], Y(420)),
];

/** 실린더 창이 뚫린 몸체와 앞에서 뒤로 감기는 방아쇠울 */
function buildFrame() {
  const window = [[768, 197], [1066, 197], [1066, 462], [768, 462]];
  const guard = [
    [960, 540], [1168, 540], [1168, 560], [1126, 596], [1110, 616], [1110, 658], [1088, 658], [1076, 676], [1011, 676], [1017, 636],
    [1009, 602], [990, 574], [960, 556],
  ];
  return [
    slab([
      [440, 372], [483, 370], [534, 352], [584, 324], [625, 292], [646, 262], [657, 241], [685, 241], [702, 230], [746, 180], [786, 174],
      [1079, 176], [1115, 198], [1170, 198], [1170, 500], [640, 520], [560, 550], [470, 520],
    ], FRAME_HALF, 0.018, [window]),
    slab([
      [640, 474], [768, 474], [768, 460], [1104, 460], [1125, 442], [1170, 442], [1170, 542], [860, 542], [826, 506], [668, 506], [645, 530],
      [660, 566], [700, 580], [680, 612], [640, 600], [556, 546],
    ], FRAME_HALF + 0.012, 0.014),
    slab(guard, 0.082, 0.02),
    // 실린더 뒤를 감싼 볼록한 덮개
    tube([[694, 0], [694, 0.132], [700, 0.142], [752, 0.212], [760, 0.222], [767, 0.222], [767, 0]], Y(CYLINDER.y)),
    // 손잡이 앞을 받치는 턱
    slab([[630, 584], [668, 590], [674, 604], [672, 646], [658, 668], [636, 660]], 0.125, 0.016),
  ];
}

/** 앞에서 뒤로 감기는 방아쇠울의 끝 */
const buildGuardTip = () => [slab([
  [1009, 672], [1074, 672], [1086, 654], [1110, 654], [1110, 686], [1103, 702], [1008, 762], [953, 789], [894, 790], [884, 778], [890, 748],
  [948, 742], [988, 718],
], 0.082, 0.02)];

/** 방아쇠가 들어가는 어두운 자리, 뒷가늠자, 가늠쇠 */
const buildFittings = () => [
  slab([[650, 496], [832, 496], [868, 536], [980, 536], [980, 556], [702, 562], [676, 606], [650, 590]], 0.125, 0.01),
  box(656, 152, 682, 226, 0.09, 0.006),
  ...both((side) => box(658, 126, 680, 160, 0.032, 0.005).translate(0, 0, side * 0.055)),
  slab([[2008, 152], [2010, 130], [2030, 121], [2084, 121], [2088, 152]], 0.026, 0.006),
  slab([[198, 1008], [493, 1008], [490, 1030], [482, 1036], [208, 1036], [200, 1028]], 0.128, 0.01),
];

/** 뒷가늠자를 받치는 토막 */
const buildSightBase = () => [slab([[676, 158], [786, 158], [786, 174], [748, 184], [706, 230], [668, 230]], 0.09, 0.008)];

/** 공이치기와 그 아래의 받침 */
const buildHammer = () => [
  slab([
    [433, 236], [450, 226], [493, 236], [539, 259], [569, 259], [590, 246], [610, 234], [668, 234], [668, 330], [566, 336], [558, 312],
    [534, 292], [493, 275], [440, 262],
  ], 0.048, 0.012),
  slab([[452, 372], [478, 344], [529, 322], [566, 324], [580, 350], [520, 372]], 0.05, 0.01),
];

const buildTrigger = () => [
  slab([[676, 552], [826, 552], [814, 576], [792, 592], [784, 612], [738, 626], [694, 616], [676, 606]], 0.05, 0.01),
  trigger([[738, 566, 96], [754, 612, 58], [768, 654, 38], [788, 690, 28], [810, 712, 18]], 0.056),
];

/** 몸체의 나사와 손잡이 밑의 테 */
const buildPins = () => [
  ...both((side) => ring(620, 381, side * FRAME_HALF, 0.024, 0.005)),
  ...both((side) => screw(620, 381, side * (FRAME_HALF - 0.004), 0.018)),
  slab([[200, 1000], [494, 1000], [494, 1010], [200, 1010]], 0.132, 0.004),
];

/**
 * 홈이 파인 실린더. 홈은 양옆에서 시작해 같은 간격으로 돌아가고, 약실은 그 사이에 있다
 * @param {{ left: number, right: number, y: number, radius: number, chambers: number }} size 화소 위치와 반지름
 */
export function buildCylinder({ left, right, y, radius, chambers }) {
  const sides = chambers * 20;
  const [half, depth] = [0.066, 0.042]; // 홈의 폭 절반과 깊이
  const start = X(left + 42);
  const pitch = (2 * Math.PI) / chambers;
  const surface = (x, angle) => {
    const reach = clamp((x - start) / half);
    const width = half * Math.sqrt(1 - (1 - reach) ** 2); // 뒤쪽 끝은 둥글다
    const away = Math.abs(angle - Math.round(angle / pitch) * pitch) * radius;
    const edge = 0.012 * clamp(1 - (x - X(left)) / 0.012); // 뒤쪽 모서리를 깎는다
    return radius - edge - (away < width ? depth * (1 - (away / width) ** 2) ** 0.8 : 0);
  };
  // 홈이 둥글게 시작하는 곳은 촘촘하게 나눈다
  const stops = [
    ...[0, 0.004, 0.012, 0.04].map((offset) => X(left) + offset),
    ...Array.from({ length: 15 }, (_, i) => start + half * (1 - Math.cos((i / 14) * (Math.PI / 2)))),
    ...[0.35, 0.7, 1].map((t) => mix(start + half, X(right), t)),
  ];
  const steps = stops.length - 1;
  const rings = stops.map((x) => {
    return Array.from({ length: sides }, (_unused, k) => {
      const angle = (k / sides) * 2 * Math.PI;
      const r = surface(x, angle);
      return new THREE.Vector3(x, Y(y) + r * Math.sin(angle), r * Math.cos(angle));
    });
  });
  const triangles = [];
  for (let i = 0; i < steps; i += 1) {
    for (let k = 0; k < sides; k += 1) {
      const next = (k + 1) % sides;
      const [a, b, c, d] = [rings[i][k], rings[i][next], rings[i + 1][k], rings[i + 1][next]];
      triangles.push(a, c, b, b, c, d);
    }
  }
  for (const [list, order] of [[rings[0], 1], [rings[steps], -1]]) {
    const center = new THREE.Vector3(list[0].x, Y(y), 0);
    list.forEach((point, k) => triangles.push(...(order > 0 ? [center, point, list[(k + 1) % sides]] : [center, list[(k + 1) % sides], point])));
  }
  return new THREE.BufferGeometry().setFromPoints(triangles);
}

/** 실린더 앞뒤의 은빛 톱니와 테 */
function buildCylinderTrim() {
  const { y, radius, chambers } = CYLINDER;
  const teeth = Array.from({ length: chambers * 2 }, (_, i) => {
    const g = slab([[1012, 0], [1040, 0], [1040, 34], [1012, 34]], 0.043, 0.006);
    g.translate(0, radius - 0.002 - Y(0), 0);
    g.rotateX(((i + 0.5) * Math.PI) / chambers);
    return g.translate(0, Y(y), 0);
  });
  return [
    ...teeth,
    tube([[776, 0], [776, 0.205], [780, 0.215], [794, 0.215], [796, 0.205], [802, 0.205], [802, 0]], Y(y)),
    tube([[1008, 0], [1008, 0.19], [1044, 0.19], [1046, 0.186], [1046, 0]], Y(y)),
  ];
}

// 손잡이의 앞뒤 윤곽 [화소 y, 화소 x]
const GRIP_BACK = [[408, 362], [414, 350], [433, 338], [474, 332], [524, 322], [615, 291], [716, 243], [797, 212], [878, 194], [948, 192], [1004, 200]];
const GRIP_FRONT = [
  [408, 438], [414, 452], [433, 482], [499, 499], [544, 539], [590, 632], [600, 648], [650, 646], [666, 638], [772, 556], [797, 564],
  [819, 554], [880, 508], [903, 516], [933, 514], [1004, 488],
];
/** 손에 감기는 둥근 손잡이: 높이마다 단면을 이어 만들고 손가락 자리를 판다 */
function buildGrip() {
  const [rows, sides] = [132, 68];
  const soften = (v, power) => Math.sign(v) * Math.abs(v) ** power;
  const rings = Array.from({ length: rows + 1 }, (_, i) => {
    const py = mix(408, 1004, i / rows);
    const [back, front] = [along(GRIP_BACK, py), along(GRIP_FRONT, py)];
    const half = along([[408, 0.118], [430, 0.146], [560, 0.152], [760, 0.138], [1004, 0.135]], py);
    return Array.from({ length: sides }, (_unused, k) => {
      const angle = (k / sides) * 2 * Math.PI;
      const px = mix(back, front, 0.5 + 0.5 * soften(Math.cos(angle), 0.8));
      const z = half * soften(Math.sin(angle), 0.62);
      return new THREE.Vector3(X(px), Y(py), z * (1 - 0.24 * gripZone(px, py).depth));
    });
  });
  const triangles = [];
  for (let i = 0; i < rows; i += 1) {
    for (let k = 0; k < sides; k += 1) {
      const next = (k + 1) % sides;
      const [a, b, c, d] = [rings[i][k], rings[i][next], rings[i + 1][k], rings[i + 1][next]];
      triangles.push(a, b, c, b, d, c);
    }
  }
  const top = rings[0].reduce((sum, v) => sum.add(v), new THREE.Vector3()).divideScalar(sides);
  rings[0].forEach((point, k) => triangles.push(top, rings[0][(k + 1) % sides], point));
  return [
    new THREE.BufferGeometry().setFromPoints(triangles),
    ...both((side) => ring(428, 565, side * 0.149, 0.047, 0.006)),
    ...both((side) => screw(428, 565, side * 0.143, 0.04)),
  ];
}

/** 옆에서 본 그림을 그대로 펴 바르도록 질감 좌표를 다시 넣는다. sheet 는 그림이 덮는 화소 범위 */
function flatten(geometry, { left, top, width, height }) {
  const [p, uv] = [geometry.getAttribute('position'), geometry.getAttribute('uv')];
  for (let i = 0; i < p.count; i += 1) {
    uv.setXY(i, (p.getX(i) * SCALE + 1150 - left) / width, (560 - p.getY(i) * SCALE - top) / height);
  }
  return geometry;
}

/** 총열 위쪽과 아래쪽 덮개에 그림을 입힐 때의 화소 범위 */
export const UPPER_SHEET = { left: 1150, top: 150, width: 1000, height: 250 };
export const LOWER_SHEET = { left: 1150, top: 320, width: 1000, height: 250 };

const DEFAULT_DECALS = [
  ['maker', 0.59, 0.0738, 1684, 430, SHROUD_HALF + 0.002],
  ['model', 0.27, 0.0253, 926, 520, FRAME_HALF + 0.014],
];

/** 부품마다 칠할 표면 이름. 변형 모델은 다른 것만 바꾼다 */
const SURFACES = {
  frame: 'frame', upper: 'frame', cap: 'frame', lower: 'shroud', under: 'shroud', core: 'dark', rib: 'steel', steel: 'steel', cylinder: 'cylinder',
  teeth: 'steel', fittings: 'shroud', 'guard-tip': 'frame', 'sight-base': 'shroud', hammer: 'shroud', trigger: 'shroud', pins: 'steel', grip: 'grip',
};

/**
 * @param {object} [options]
 * @param {Partial<typeof SURFACES>} [options.surfaces] 기본과 다르게 칠할 부품
 * @param {Record<string, { left: number, top: number, width: number, height: number }>} [options.sheets] 그림을 펴 바를 부품과 그 화소 범위
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildOvertureParts({ surfaces = {}, sheets = {}, decals = DEFAULT_DECALS, sheet = DECALS, extra = [] } = {}) {
  const paint = { ...SURFACES, ...surfaces };
  const flat = { grip: GRIP_SHEET, ...sheets };
  const parts = [
    ['frame', buildFrame(), 0.5],
    ['upper', buildUpperShroud(), 0.5],
    ['cap', [cap(150, 343, [[250, 0.104]])], 0.5],
    ['lower', buildLowerShroud(), 0.5],
    ['under', buildUnder(), 0.5],
    ['core', buildCore(), 0.5],
    ['rib', buildRib(), 1],
    ['steel', buildSteel(), 1],
    ['cylinder', [buildCylinder(CYLINDER)], 0.5],
    ['teeth', buildCylinderTrim(), 1],
    ['fittings', buildFittings(), 0.5],
    ['guard-tip', buildGuardTip(), 0.5],
    ['sight-base', buildSightBase(), 0.5],
    ['hammer', buildHammer(), 0.5],
    ['trigger', buildTrigger(), 0.5],
    ['pins', buildPins(), 1],
    ['grip', buildGrip(), 0.5],
  ].map(([name, pieces, tile]) => [name, paint[name], pieces, tile]).concat(extra).map(([name, surface, pieces, tile]) => {
    const geometry = mergeGeometries(pieces.map((g) => finish(g, tile)));
    return { name, geometry: flat[name] ? flatten(geometry, flat[name]) : geometry, material: { surface } };
  });
  shade(parts.map((part) => part.geometry));

  // 약실은 실린더 앞면에, 가장 위의 것이 총열과 나란하게 놓인다
  const chambers = Array.from({ length: CYLINDER.chambers }, (_, i) => {
    const angle = Math.PI / 2 + (i * 2 * Math.PI) / CYLINDER.chambers;
    const reach = BARREL_Y - Y(CYLINDER.y);
    return tube([[1047, 0.05], [1047, 0]], Y(CYLINDER.y) + reach * Math.sin(angle), reach * Math.cos(angle));
  });
  parts.push({
    name: 'void',
    geometry: mergeGeometries([plug(1910, BORE + 0.001, BARREL_Y), ...chambers].map((g) => finish(g, 1))),
    material: { surface: 'void' },
  });
  parts.push({
    name: 'decals',
    geometry: mergeGeometries(decals.flatMap((plate) => place(sheet, ...plate))).toNonIndexed(),
    material: { surface: 'decal' },
  });
  return parts;
}

export async function writeOverture(outputPath) {
  const { decal, ...surfaces } = await buildOvertureTextures();
  await writeModel(outputPath, 'overture', buildOvertureParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/overture.glb');
  await writeOverture(output);
  const { size } = await stat(output);
  console.log(`models/overture.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
