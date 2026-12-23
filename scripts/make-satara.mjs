// 로스토빅 DB-2 사타라 모델 만들기: 도형을 조립해 models/satara.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:satara 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildIglaStock } from './igla-stock.mjs';
import { both, createShapes, finish, roll, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildSataraTextures, DECALS } from './satara-textures.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const AXIS = 72.6;
export const BARREL_Y = Y(AXIS);
/** 두 총열은 가운데에서 이만큼 좌우로 떨어져 있다 */
export const BARREL_Z = 0.054;
const BARREL = 0.054;
const BORE = 0.034;
const FRAME = 0.099; // 기관부 두께의 절반
const COLLAR = 0.112;
const SHROUD = 0.118; // 총열 앞쪽을 감싼 덮개 두께의 절반
const FRONT = 348;
/** 세 전자석 덩어리의 뒤쪽 끝 */
export const COILS = [205, 236, 267];
const STOCK = { dx: -0.4, dy: 3.6 };

const { slab, screw, rail, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
/** 오른쪽 절반의 단면 [z, 화소 y] 을 좌우로 펼친다 */
const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
/** 두 총열에 똑같이 다는 부품 */
const twin = (pieces) => sides((side) => pieces.map((g) => g.clone().translate(0, 0, side * BARREL_Z)));
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
/** 두께가 층마다 달라지는 각진 덩어리. layers 는 [화소 y, 뒤, 앞, 두께 절반, 모서리를 깎은 화소] */
const chunk = (layers) => new ConvexGeometry(layers.flatMap(([py, back, front, half, cut]) => sides((side) => [
  [back + cut, half], [front - cut, half], [front, half - cut / SCALE], [back, half - cut / SCALE],
].map(([px, z]) => new THREE.Vector3(X(px), Y(py), side * z)))));
/** [화소 x, 화소 y, z] 를 지나는 전선 */
const wire = (points, radius, steps = 48) => new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3(points.map(([px, py, z]) => new THREE.Vector3(X(px), Y(py), z)), false, 'centripetal'), steps, radius, 12);

/** 기관부: 등이 둥근 뒤쪽 덩어리와 그 앞으로 뻗은 틀 */
const buildReceiver = () => [
  rail(mirrored([[0.045, 68.8], [0.066, 69.2], [0.083, 70.4], [0.094, 72.4], [FRAME, 75.2], [FRAME, 82.6], [0.094, 84.6], [0.08, 85.8]]), 157.2, 168.4, 0.012),
  rail(mirrored([[FRAME - 0.002, 79.2], [FRAME - 0.002, 82.6], [0.092, 84.6], [0.076, 85.7]]), 167.4, 191, 0.008),
  // 약실 쪽을 둥글게 감싼 앞 모서리
  slab(smoothOutline([[165.4, 71.4], [168.2, 70.8], [169.6, 73], [169.4, 76.6], [170.6, 79.4], [170.4, 81], [165.4, 81]], 50), FRAME + 0.002, 0.006),
];
/** 총열 뒤 끝을 감싼 약실 통. 앞쪽이 한 단 굵다 */
const buildChamber = () => [
  ...twin([
    tube([[167, 0], [167, 0.046], [168, 0.05], [175.4, 0.05], [175.6, 0]], BARREL_Y),
    tube([[175.4, 0], [175.4, 0.054], [176, 0.058], [189, 0.058], [189.6, 0.055], [198.4, 0.055], [198.4, 0]], BARREL_Y),
  ]),
  slab(rect(160, 68, 176, 73), 0.04, 0.006),
];
const buildReceiverDark = () => [
  slab(rect(168, 73, 191, 80), 0.088, 0.004),
  slab(rect(197, 69, 206, 82), 0.07, 0.006),
];
const buildPins = () => sides((side) => [
  screw(172.6, 77.8, side * 0.086, 0.016), screw(163, 82.2, side * (FRAME - 0.004), 0.009), screw(180, 82.6, side * (FRAME - 0.006), 0.009),
]);

/** 총열과 전자석 사이의 두툼한 고리 */
const buildCollar = () => [
  rail(mirrored([[0.1, 71.6], [COLLAR, 73], [COLLAR, 83.4], [0.1, 86.2], [0.075, 87.4]]), 190, 198.2, 0.01),
];
const buildRed = () => [slab(rect(191.6, 66.7, 199, 69), 0.03, 0.004)];

/** 목 위에 얹힌 쇠 띠와 총을 꺾어 여는 지렛대 */
const buildLever = () => [
  slab([[149.2, 71.2], [151.6, 69.8], [160.6, 68.6], [160.6, 70.4], [151.6, 72]], 0.024, 0.004),
  slab(smoothOutline([[146.6, 67.2], [147.8, 66.5], [149.6, 66.7], [150.2, 67.9], [152, 68.8], [155.6, 69], [155.6, 70.6], [150.6, 71], [148.6, 70.2], [148.2, 68.4], [147, 68]], 60), 0.014, 0.004),
  slab([[138.8, 75.4], [139.6, 72.4], [141, 71.8], [141.8, 74.6]], 0.016, 0.003),
];

/** 방아쇠울 */
const buildGuard = () => {
  const outer = smoothOutline([[148.4, 85.6], [148.6, 90], [149.6, 94], [151.8, 96.8], [155.4, 97.8], [160, 97.9], [164, 97.5], [167.4, 95.8], [170.2, 92.8], [172.8, 89.6], [175.6, 85.4], [162, 84.2]], 110);
  const inner = smoothOutline([[150, 86.2], [150.2, 90], [151, 93.4], [152.8, 95.6], [155.8, 96.4], [160, 96.5], [163.2, 96.1], [166, 94.4], [167.6, 91.6], [168.4, 88.6], [167.8, 86.2], [159, 86]], 90);
  return [slab(outer, 0.034, 0.004, [inner.reverse()])];
};
const buildTrigger = () => [trigger([[156.2, 85.2, 3.4], [155.2, 87.8, 2.9], [153.9, 90.4, 2.3], [153.2, 93, 1.8], [153.6, 95.2, 1.3]], 0.022)];
/** 방아쇠 앞의 비스듬한 걸쇠 */
const buildCatch = () => [slab([[156.8, 88], [159.2, 85.4], [164, 87.6], [165.2, 90.2], [162.8, 92.8], [161, 92.8]], 0.026, 0.007)];

/** 총열 하나. 질감을 돌려 감은 뒤 좌우로 옮긴다 */
const buildBarrel = () => [
  tube([[198, BARREL], [260, BARREL], [310, BARREL]], BARREL_Y),
  tube([[288, BARREL], [288.4, BARREL + 0.003], [295.4, BARREL + 0.003], [296, BARREL]], BARREL_Y),
  tube([[310, BARREL], [342, BARREL], [343, BARREL - 0.009]], BARREL_Y),
  pipe(330, FRONT, BARREL - 0.009, BORE, BARREL_Y),
];
const buildRib = () => [slab([[198, 67.4], [342, 67.4], [343.4, 69], [343.4, 76], [198, 76]], 0.018, 0.003)];

/** 총열 앞쪽을 아래에서 받쳐 감싼 덮개. 앞 끝이 비스듬히 튀어나온다 */
function buildShroud() {
  const inner = SHROUD - 0.011;
  const section = [[inner, 71.2], [SHROUD, 71.2], [SHROUD, 75.6], [SHROUD, 80.4], [0.104, 81.9], [-0.104, 81.9], [-SHROUD, 80.4], [-SHROUD, 75.6], [-SHROUD, 71.2], [-inner, 71.2], [-inner, 75.6], [-inner, 78.2], [inner, 78.2], [inner, 75.6]];
  const g = rail(section, 296, 347.6, 0.003);
  // 앞 끝을 비스듬한 면으로 만든다. 75.6 아래의 점만 앞으로 민다
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const py = 96 - p.getY(i) * SCALE;
    if (p.getX(i) > X(340)) p.setX(i, p.getX(i) + (Math.max(0, py - 75.6) * 0.7) / SCALE);
  }
  return [
    g,
    slab(rect(304, 71.8, 311.4, 78), SHROUD + 0.0025, 0.002),
  ];
}
const buildShroudDark = () => [
  slab(rect(319.4, 72.2, 327.6, 78), SHROUD + 0.002, 0.001),
  ...sides((side) => [screw(334, 78.4, side * (SHROUD - 0.007), 0.009), screw(301, 75, side * (SHROUD - 0.007), 0.007)]),
  // 총열 속: 빛을 받아 번쩍이지 않게 어둡게 둔다
  ...twin([pipe(331, FRONT - 0.6, BORE + 0.004, BORE - 0.0015, BARREL_Y)]),
];
/** 총열을 덮개에 묶은 띠와 조준쇠 */
const buildStraps = () => [[317.8, 320.4], [325.2, 328]].map(([left, right]) =>
  rail(mirrored([[0.055, 66.5], [0.085, 67.2], [0.108, 69], [SHROUD + 0.005, 71.6], [SHROUD + 0.005, 79.4]]), left, right, 0.004));
const buildSight = () => [
  slab([[316, 67.6], [317.4, 65.4], [319, 65.2], [320, 67.6]], 0.014, 0.003),
  slab([[321.4, 67.8], [322, 66], [324, 66], [324.6, 67.8]], 0.03, 0.003),
];
/** 전자석 밑을 지나 덮개까지 이어지는 가는 쇠 띠 */
const buildStrip = () => [
  slab(rect(203, 79, 296, 80.6), COLLAR, 0.003), slab(rect(296, 78.6, 303.6, 79.6), SHROUD + 0.0025, 0.002), slab(rect(289.4, 80.6, 296.6, 81.8), 0.09, 0.003),
];

/** 전자석 한 덩어리의 은빛 부분: 비스듬한 뚜껑, 가는 테, 옆판, 아래로 벌어진 판 */
const buildCoilMetal = (at) => [
  chunk([[60, at + 2.6, at + 20.4, 0.095, 2.4], [63.6, at + 0.4, at + 21.8, 0.143, 3.4], [66, at + 0.6, at + 21.6, 0.17, 4], [66.5, at + 1, at + 21.2, 0.165, 4]]),
  chunk([[69, at + 1.2, at + 21.4, 0.164, 2], [69.4, at + 0.8, at + 21.8, 0.17, 2], [70, at + 0.8, at + 21.8, 0.17, 2]]),
  chunk([[73, at + 0.8, at + 21.8, 0.166, 1.4], [73.4, at + 0.6, at + 22, 0.172, 1.4], [76.2, at + 0.6, at + 22, 0.172, 1.4], [76.6, at + 1.4, at + 21.2, 0.166, 2]]),
  chunk([[77, at + 2.4, at + 20.2, 0.168, 3], [79.4, at + 0.8, at + 21.6, 0.188, 4], [79.9, at + 0.8, at + 21.6, 0.186, 4]]),
  // 뒤쪽을 세로로 감싼 테
  ...sides((side) => [wire([[at + 1.4, 62.6, side * 0.098], [at + 0.2, 65, side * 0.124], [at + 0.5, 67.6, side * 0.142], [at + 1.8, 69.4, side * 0.154]], 0.008, 20)]),
];
const buildCoilCore = (at) => [chunk([[65, at + 1.6, at + 20.8, 0.15, 3], [74, at + 1.2, at + 21.2, 0.156, 3], [80, at + 1.6, at + 20.8, 0.15, 3]])];
const buildCoilBase = (at) => [chunk([[79.6, at + 0.2, at + 21.8, 0.18, 4], [82.2, at, at + 22, 0.178, 4], [84.6, at + 1.6, at + 20.4, 0.152, 4], [86, at + 3.6, at + 18.6, 0.12, 4]])];
/** 뒤쪽 덩어리와 이어지는 단자. 첫 덩어리에는 없다 */
const buildLinks = () => [
  chunk([[62.2, 233.6, 238, 0.06, 1], [63.4, 232.6, 238, 0.075, 1], [69, 232.6, 238, 0.08, 1]]),
  chunk([[62, 262, 269, 0.06, 1], [63.2, 260.8, 269, 0.075, 1], [66.8, 261.4, 269, 0.08, 1]]),
];
const buildLinkDark = () => [chunk([[79.8, 260.8, 270, 0.12, 2], [83.6, 260.8, 270, 0.12, 2], [85.8, 262.8, 270, 0.095, 2]])];

/** 총열 밑에 매단 전지 상자 */
const buildBox = () => [
  slab(rect(210.4, 79.6, 226.3, 101.6), 0.108, 0.006), slab(rect(226.7, 79.6, 256, 101.6), 0.108, 0.006), slab(rect(256.4, 79.6, 259.8, 101.6), 0.102, 0.005),
];
const buildBoxDark = () => [slab(rect(211, 80, 259, 101), 0.096, 0.003), slab(rect(210.2, 101.2, 260, 102.4), 0.106, 0.004)];
const buildFerrule = () => [tube([[206.8, 0], [206.8, 0.009], [207.4, 0.013], [210.6, 0.013], [210.6, 0]], Y(99))];

/** 기관부 옆에서 나와 밑으로 늘어졌다가 방아쇠울 앞으로 들어가는 전선 다발 */
const loop = (shift, z) => [[190.4, 76 + shift, 0.094], [188.6 + shift * 0.4, 78.4, 0.104 + z], [186.8 + shift * 0.5, 83, 0.112 + z], [186 + shift * 0.6, 89, 0.098 + z], [183.4 + shift * 0.4, 94.6, 0.072 + z],
  [179.6, 96.6 + shift * 0.5, 0.056 + z], [175.6 - shift * 0.4, 93.6, 0.05 + z], [172.6 - shift * 0.4, 88.6, 0.046 + z], [171.4 - shift * 0.4, 84.4, 0.046]];
/** 고리에서 첫 전자석으로 건너가는 전선 */
const jumper = (from, to, bow, z) => [[197.4, from, 0.08], [199.6, from - bow, z], [202.6, (from + to) / 2, z + 0.012], [206.8, to, 0.13]];
const mirroredWires = (list) => sides((side) => list.map(([points, radius]) => wire(points.map(([px, py, z]) => [px, py, side * z]), radius)));
const buildWiresBlue = () => mirroredWires([[loop(0, 0.004), 0.0135], [loop(2.2, -0.012), 0.012], [jumper(73, 71.4, 1.6, 0.1), 0.012], [jumper(76, 75, 2, 0.108), 0.01]]);
const buildWiresDark = () => [
  ...mirroredWires([[loop(3.8, 0.002), 0.0135], [loop(1.2, -0.026), 0.013], [jumper(80, 78.4, 0.6, 0.094), 0.012]]),
  // 전지 상자로 들어가는 전선
  wire([[199, 77, 0], [199.6, 82, 0], [200.6, 89, 0], [202.4, 94.4, 0], [205, 97.8, 0], [207.4, 99, 0]], 0.0115),
];
const buildWiresWarm = () => mirroredWires([[jumper(78.4, 73.4, -0.2, 0.112), 0.009], [loop(-1, -0.016), 0.008]]);

const DEFAULT_DECALS = [
  ['maker', 0.062, 0.0097, 162, 78.4, FRAME + 0.0012], ['name', 0.12, 0.0156, 337, 75, SHROUD + 0.0012],
  ...COILS.map((at) => ['coil', 0.075, 0.021, at + 11.4, 74.8, 0.1732]),
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {Record<string, string>} [options.surfaces] 부품 표면 { 부품 이름: 표면 }
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildSataraParts({ surfaces = {}, decals = DEFAULT_DECALS, sheet = DECALS, extra = [] } = {}) {
  const stock = buildIglaStock({ X, Y }, STOCK);
  const parts = [
    ['stock', 'stock', stock.body, 0.7],
    ['stock-cap', 'cap', stock.cap, 0.5],
    ['stock-band', 'cap', stock.band, 0.5],
    ['grip-panel', 'panel', stock.panel, 0.5],
    ['pocket', 'pocket', stock.pocket, 0.3],
    ['receiver', 'receiver', buildReceiver(), 0.5],
    ['chamber', 'barrel', buildChamber(), 0.5],
    ['pins', 'silver', buildPins(), 0.3],
    ['collar', 'collar', buildCollar(), 0.4],
    ['red', 'red', buildRed(), 0.2],
    ['lever', 'steel', buildLever(), 0.4],
    ['guard', 'steel', buildGuard(), 0.4],
    ['trigger', 'dark', buildTrigger(), 0.2],
    ['catch', 'steel', buildCatch(), 0.2],
    ['rib', 'barrel', buildRib(), 0.6],
    ['shroud', 'shroud', buildShroud(), 0.6],
    ['straps', 'silver', buildStraps(), 0.3],
    ['sight', 'dark', buildSight(), 0.2],
    ['strip', 'silver', buildStrip(), 0.4],
    ['coils', 'coil', [...COILS.flatMap(buildCoilMetal), ...buildLinks()], 0.4],
    ['coil-core', 'base', [...COILS.flatMap(buildCoilCore), ...buildLinkDark()], 0.4],
    ['coil-base', 'base', COILS.flatMap(buildCoilBase), 0.4],
    ['box', 'box', buildBox(), 0.5],
    ['ferrule', 'silver', buildFerrule(), 0.2],
    ['wires-blue', 'wire-blue', buildWiresBlue(), 0.6],
    ['wires-dark', 'wire-dark', buildWiresDark(), 0.6],
    ['wires-warm', 'wire-warm', buildWiresWarm(), 0.6],
    ['dark', 'dark', [...buildReceiverDark(), ...buildShroudDark(), ...buildBoxDark()], 0.3],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface: surfaces[name] ?? surface },
  }));
  const barrels = twin(buildBarrel().map((g) => roll(finish(g, 0.7), 0.7, BARREL_Y)));
  parts.push({ name: 'barrels', geometry: mergeGeometries(barrels), material: { surface: surfaces.barrels ?? 'barrel' } });
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.14, strength: 1.5 });

  const plugs = twin([plug(333, BORE + 0.001, BARREL_Y)]).map((g) => finish(g, 1));
  parts.push({ name: 'void', geometry: mergeGeometries(plugs), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => place(sheet, ...item))).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeSatara(outputPath) {
  const { decal, ...surfaces } = await buildSataraTextures();
  await writeModel(outputPath, 'satara', buildSataraParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/satara.glb');
  await writeSatara(output);
  const { size } = await stat(output);
  console.log(`models/satara.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
