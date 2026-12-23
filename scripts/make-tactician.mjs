// 컨스티튜셔널 암즈 M2038 택티션 모델 만들기: 도형을 조립해 models/tactician.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:tactician 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, roll, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildTacticianTextures, DECALS } from './tactician-textures.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const AXIS = 68.4; // 총열
const TUBE_AXIS = 83.2; // 총열 밑 탄창 통
export const BARREL_Y = Y(AXIS);
const BORE = 0.04;
export const BODY = 0.082; // 몸체 두께의 절반
const LOWER = 0.068; // 방아쇠울이 달린 아래 몸체
const SHROUD = 0.073; // 총열 밑 덮개
const PUMP = 0.09; // 앞손잡이
const TUBE = 0.052;

const { slab, screw, box, rail, ring, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
export const plate = (outline, z, thickness = 0.02, bevel = 0.003) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);
/** 통을 두른 고리 */
const band = (left, right, radius, py) =>
  tube([[left, radius - 0.012], [left, radius - 0.003], [left + 0.4, radius], [right - 0.4, radius], [right, radius - 0.003], [right, radius - 0.012]], Y(py));
const between = (table, px) => {
  const next = table.findIndex(([at]) => at >= px);
  if (next <= 0) return table.at(next)[1];
  const [[a, from], [b, to]] = [table[next - 1], table[next]];
  return from + ((to - from) * (px - a)) / (b - a);
};

/** 몸체 윗면의 능선 [화소 x, 화소 y] */
export const RIDGE = [[53, 65.4], [56, 64.2], [61, 62.9], [67, 62.1], [90, 61.9], [94, 61.2], [97.4, 59.8], [100, 59.4], [121.6, 59.4], [123, 60], [146, 60]];
/** 총열 덮개의 반지름 [화소 x, 반지름] */
export const SLEEVE = [[139, 0.084], [190, 0.082], [226, 0.079], [228, 0.077], [290, 0.071], [328, 0.066]];

/** 둥근 윗면의 한 점. angle 은 0 이 옆, 90도가 꼭대기. lift 만큼 바깥으로 띄운다 */
export function crown(px, angle, lift = 0) {
  const [wide, high] = px < 139 ? [BODY, (AXIS - between(RIDGE, px)) / SCALE] : [between(SLEEVE, px), between(SLEEVE, px)];
  return [BARREL_Y + (high + lift) * Math.sin(angle), (wide + lift) * Math.cos(angle)];
}

/** 몸체의 둥근 윗면 */
function buildVault() {
  const steps = 20;
  const loops = RIDGE.map(([px]) => Array.from({ length: steps + 1 }, (_, i) => {
    const [y, z] = crown(Math.min(px, 138.9), (i / steps) * Math.PI);
    return new THREE.Vector3(X(px), y, z);
  }));
  const triangles = [];
  const quad = (a, b, c, d) => triangles.push(a, b, c, a, c, d);
  for (let i = 1; i < loops.length; i += 1) {
    const [back, front] = [loops[i - 1], loops[i]];
    for (let k = 0; k < steps; k += 1) quad(back[k], front[k], front[k + 1], back[k + 1]);
    quad(front[0], back[0], back[steps], front[steps]);
  }
  for (let k = 1; k < steps; k += 1) {
    triangles.push(loops[0][0], loops[0][k], loops[0][k + 1]);
    triangles.push(loops.at(-1)[0], loops.at(-1)[k + 1], loops.at(-1)[k]);
  }
  return [new THREE.BufferGeometry().setFromPoints(triangles)];
}

/** 몸체 옆벽 */
const buildBody = () => [slab([[55, 66.4], [150, 66.4], [150, 73], [146.4, 87.4], [144.6, 89.9], [59, 89.9], [57, 78]], BODY, 0.007)];
/** 방아쇠울까지 이어지는 아래 몸체 */
const HOLE = smoothOutline([[66, 97], [67.6, 94], [71, 92], [76, 91], [84, 91], [88, 93.2], [89.8, 97.6], [88.8, 102], [85, 104.7], [77.6, 105.3], [70.4, 104.6], [66.6, 101.6]], 60);
const buildLower = () => [
  slab([[56, 84], [143, 84], [144.6, 88], [143, 90.1], [118, 90.1], [111, 91.4], [105, 94.2], [100.4, 97.8], [97.2, 102], [94.4, 105.2], [91, 107], [69.6, 107], [65.4, 105], [62, 103.8], [56, 104]],
    LOWER, 0.012, [HOLE.reverse()]),
];
const buildBolt = () => plate([[105, 68.6], [105.8, 67], [108, 64.9], [134.4, 64.9], [137.4, 67], [138.2, 68.6]], BODY + 0.001, 0.02, 0.004);
const buildPortTrim = () => [
  ...plate(rect(105, 72, 137.4, 73.2), BODY + 0.0035, 0.014, 0.002),
  ...plate(rect(104.4, 75.2, 138.8, 76.2), BODY + 0.0055, 0.016, 0.002),
];
/** 배출구 아래의 덮개 판 */
const buildPanel = () => [
  ...plate([[105, 76.4], [138.6, 76.4], [138.6, 87], [106, 87], [105, 86]], BODY + 0.004, 0.018, 0.003),
];
const buildPanelTrim = () => sides((side) => [screw(106.8, 79.2, side * (BODY - 0.002), 0.009), screw(136.8, 81.9, side * (BODY - 0.002), 0.011)]);

/** 양 끝이 둥근 길쭉한 윤곽 */
function pill(left, top, right, bottom) {
  const r = (bottom - top) / 2;
  const end = (cx, from) => Array.from({ length: 9 }, (_, i) => {
    const angle = from + (i / 8) * Math.PI;
    return [cx + r * Math.cos(angle), top + r + r * Math.sin(angle)];
  });
  return [...end(right - r, -Math.PI / 2), ...end(left + r, Math.PI / 2)];
}
/** 옆면 뒤쪽의 긴 홈과 그 안의 걸쇠 */
const buildSlotTrim = () => [
  ...plate(pill(51.2, 76.2, 85.2, 83.4), BODY + 0.0025, 0.03, 0.003),
  ...plate([[71.8, 85.4], [80, 85.4], [80, 86.6], [71.8, 86.6]], BODY + 0.004, 0.02, 0.002),
  ...plate([[80, 85.2], [90, 85.2], [94.4, 87.2], [97, 87.4], [97, 88.2], [94, 88.2], [89.6, 86.2], [80, 86.2]], BODY + 0.002, 0.016, 0.002),
  ...plate(rect(90, 91.9, 99, 92.8), LOWER + 0.003, 0.014, 0.002),
  ...sides((side) => [screw(64.8, 79.1, side * (BODY + 0.002), 0.012), screw(98.4, 94.6, side * (LOWER - 0.002), 0.008), screw(98.2, 97, side * (LOWER - 0.002), 0.01)]),
];
const buildSlotDark = () => [
  ...plate(pill(52, 75.2, 85.6, 82), BODY + 0.0045, 0.03, 0.002),
  ...plate([[80, 87], [90, 87], [94, 89], [97, 89], [97, 91.4], [90, 91.4], [84, 89.6], [80, 89.6]], BODY + 0.0015, 0.016, 0.002),
  ...plate(rect(105, 68.4, 138, 72), BODY + 0.001, 0.014, 0.001),
  ...plate(rect(105, 73.2, 138, 75.2), BODY + 0.0015, 0.014, 0.001),
];
const buildLatch = () => plate(pill(67.6, 76.4, 83.6, 80.8), BODY + 0.007, 0.03, 0.003);

/** 손잡이 뒤쪽 덮개. 몸체 끝을 감싼다 */
const buildCap = () => [
  slab([[38.9, 69.6], [46, 66.8], [54, 65], [55.8, 69.4], [58, 75], [59.6, 83], [61, 91], [46, 93], [44.6, 90.8], [41.4, 86.2], [38.9, 82]], BODY + 0.002, 0.024),
];
const buildGrip = () => [
  slab(smoothOutline([[45.2, 86], [60, 87], [61.4, 94], [61.6, 101.6], [59, 104], [56.8, 106.6], [55.8, 110], [57, 113], [55.4, 116.6], [52.8, 120.4], [52, 124], [53.4, 127.6], [52.8, 130.6], [51, 131.8],
    [48, 130.4], [40, 125], [32.6, 119.9], [32.2, 117.8], [36, 111.4], [41, 103.8], [44.4, 98.2], [45.4, 94], [44.6, 90]], 110), 0.066, 0.028),
];
const buildGripBase = () => [slab([[32.4, 118.6], [52.4, 131], [51, 132.6], [49.6, 132.2], [32, 120.6], [31.6, 119.4]], 0.06, 0.007)];
/** 방아쇠울 뒤쪽을 받치는 밝은 살 */
const buildWeb = () => plate([[58.6, 95.4], [66, 99.4], [65.6, 101.4], [64, 101.4], [58.6, 97.8]], LOWER + 0.003, 0.016, 0.004);
const buildTrigger = () => [
  trigger([[70.4, 91, 5], [71.8, 94, 4.4], [73, 97, 3.6], [74, 99.6, 3], [75.4, 101.6, 2.6], [76.4, 102.8, 1.8]], 0.03),
];

/** 총열 밑을 감싼 덮개. 앞손잡이 속으로 들어간다 */
const buildShroud = () => [
  slab([[144, 70], [229, 70], [229, 76], [206, 76], [206, 92.9], [150, 92.9], [147.4, 91.8], [144.6, 88.8]], SHROUD, 0.014),
];
const buildShroudTrim = () => [
  ...plate(rect(149, 72.3, 229, 73.3), SHROUD + 0.0035, 0.014, 0.002),
  ...plate(rect(149, 74.9, 156, 75.6), SHROUD + 0.0025, 0.014, 0.002),
];
const buildShroudDark = () => [
  ...plate(rect(158, 77.8, 200, 79), SHROUD + 0.001, 0.012, 0.001),
  ...sides((side) => [screw(169.8, 74, side * (SHROUD - 0.004), 0.013)]),
];

/** 총열을 감싼 둥근 덮개와 그 앞의 총구 */
const buildSleeve = () => [tube([[139, 0.05], ...SLEEVE, [328.6, 0.05]], BARREL_Y)];
/** 덮개 옆에 뚫린 긴 구멍. 둥근 면을 따라 휜다 */
const buildSlots = () => [[147, 161.4], [168.8, 183.4], [190.6, 205.4], [212.4, 227.2], [234, 248.8]].flatMap(([left, right]) => sides((side) => {
  const radius = between(SLEEVE, (left + right) / 2);
  const g = slab(pill(left, AXIS - 1.1, right, AXIS + 1.1), 0.004, 0.001);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const angle = 0.27 + (p.getY(i) - BARREL_Y) / radius;
    const reach = between(SLEEVE, 192 + p.getX(i) * SCALE) + side * p.getZ(i) - 0.002;
    p.setXYZ(i, p.getX(i), BARREL_Y + reach * Math.sin(angle), side * reach * Math.cos(angle));
  }
  return [g];
}));
const buildCollar = () => [band(327.6, 331, 0.069, AXIS)];
const buildMuzzle = () => [
  pipe(318, 343.4, 0.056, BORE, BARREL_Y),
  band(331.6, 333, 0.0575, AXIS),
];
const buildSight = () => [
  slab([[332.8, 64], [334.4, 60.6], [336, 59.2], [339.6, 59.2], [340.8, 60.4], [341, 64]], 0.022, 0.006),
];

/** 탄창 통과 앞마개 */
const buildTube = () => [tube([[200, TUBE], [316, TUBE]], Y(TUBE_AXIS))];
const buildClamp = () => [
  slab([[313.4, 72], [329.6, 72], [330, 76], [330, 90], [314.6, 90], [312.6, 89.2], [312.6, 76]], 0.036, 0.008),
  tube([[314.4, 0.03], [314.4, 0.062], [315.4, 0.067], [328.4, 0.067], [329.6, 0.062], [329.6, 0.03]], Y(TUBE_AXIS)),
  // 멜빵 고리
  slab(smoothOutline([[319, 89], [330, 89], [328.4, 93], [326.4, 96.4], [322.4, 96.7], [320.6, 94]], 40), 0.026, 0.008, [smoothOutline([[321.8, 91.6], [324.2, 91.6], [323.6, 94.4], [322.6, 94.6]], 24).reverse()]),
];
const buildCollars = () => [band(315.6, 318, 0.071, TUBE_AXIS), band(327.6, 331.4, 0.071, TUBE_AXIS)];
const buildClampTrim = () => sides((side) => [screw(324.8, 82.4, side * 0.064, 0.018), screw(321, 75, side * 0.034, 0.014)]);
const buildEnd = () => [tube([[331, 0.03], [331, 0.0675], [343.4, 0.0675], [346, 0.062], [346, 0]], Y(TUBE_AXIS))];
/** 앞마개 끝의 톱니: 길게 파인 홈 사이의 살 */
const buildTeeth = () => Array.from({ length: 10 }, (_, i) => {
  const g = slab([[341, TUBE_AXIS - 6.6], [346.6, TUBE_AXIS - 6.6], [349.8, TUBE_AXIS - 5.4], [351.6, TUBE_AXIS - 3.2], [351.6, TUBE_AXIS - 2], [341, TUBE_AXIS - 2]], 0.0115, 0.003);
  return g.translate(0, -Y(TUBE_AXIS), 0).rotateX((i * 2 * Math.PI) / 10).translate(0, Y(TUBE_AXIS), 0);
});
const buildEndDark = () => [tube([[345, 0.045], [349.4, 0.036], [350, 0.03], [350, 0]], Y(TUBE_AXIS))];

/** 앞손잡이: 위쪽 틀과 불룩한 아래쪽 */
const buildPump = () => [
  slab([[199.6, 75.4], [286.4, 75.4], [286.8, 88.6], [190.4, 88.6], [188, 91.2], [184.8, 91.8]], PUMP - 0.006, 0.008),
  slab([[190, 86], [286.8, 86], [286.8, 93.4], [288.6, 96.2], [290, 98.8], [289.8, 100.8], [288, 101.9], [285.8, 101.4], [282.8, 99], [280.6, 97.1], [270.4, 97.1], [264, 100.2], [256, 104.2],
    [252.6, 104.9], [191, 104.9], [186, 103], [182.4, 100], [181, 97], [181, 93], [185, 91.4]], PUMP - 0.012, 0.03),
  // 손이 닿는 불룩한 옆면
  slab([[198, 89], [284, 89], [284, 92], [270, 94], [255, 100.6], [250, 102.4], [193, 102.4], [191, 99.6], [193, 95]], PUMP + 0.002, 0.018),
];
const arc = Array.from({ length: 7 }, (_, i) => {
  const angle = (i / 6) * (Math.PI / 2);
  return [PUMP - 0.036 + 0.041 * Math.cos(angle), 101.6 + 4.2 * Math.sin(angle)];
});
const buildRibs = () => [201.6, 211, 220.2, 229.6, 239].map((px) => {
  const half = [[PUMP - 0.02, 95.4], [PUMP + 0.005, 95.4], ...arc];
  return rail([...half, ...half.map(([z, py]) => [-z, py]).reverse()], px - 1.2, px + 1.2, 0.004);
});
const buildPumpTrim = () => [
  ...plate([[199.8, 75.6], [229, 75.6], [229, 77.6], [198.4, 77.6]], PUMP - 0.003, 0.02, 0.003),
  ...plate([[198.2, 77.2], [199.6, 77.6], [186.2, 92.4], [185, 91.6]], PUMP - 0.003, 0.02, 0.003),
  ...plate(rect(230, 80, 285, 80.9), PUMP - 0.0035, 0.014, 0.002),
  ...plate(rect(229.4, 75.4, 286, 76.2), PUMP - 0.003, 0.014, 0.002),
  ...[201.8, 211.2, 220.6, 230.2, 239.4].flatMap((px) => plate(rect(px - 0.7, 94.8, px + 0.9, 96), PUMP + 0.0062, 0.014, 0.002)),
];
const buildPumpDark = () => [
  ...plate([[198, 86.4], [285.6, 86.4], [285.6, 88.4], [196, 88.4]], PUMP - 0.0045, 0.014, 0.001),
  ...plate([[207, 81.8], [213.6, 81.8], [213, 83.4], [212, 84], [208.6, 84], [207.6, 83.4]], PUMP - 0.003, 0.014, 0.001),
  ...sides((side) => [screw(210.2, 85.8, side * (PUMP - 0.008), 0.02)]),
];
const buildPumpKnob = () => sides((side) => [ring(210.2, 85.8, side * (PUMP + 0.002), 0.015, 0.004)]);

const DEFAULT_DECALS = [
  ['emblem', 0.075, 0.075, 96, 76, BODY + 0.0012],
  ['maker', 0.25, 0.0269, 121.8, 80, BODY + 0.0052],
  ['model', 0.13, 0.0217, 116, 84.4, BODY + 0.0052],
  ['name', 0.23, 0.0307, 171, 84.6, SHROUD + 0.0012],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {Record<string, string>} [options.surfaces] 부품 표면 { 부품 이름: 표면 }
 * @param {string[]} [options.omit] 뺄 부품 이름
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {THREE.BufferGeometry[]} [options.art] 각인 모음을 쓰는 휜 그림
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildTacticianParts({ surfaces = {}, omit = [], decals = DEFAULT_DECALS, sheet = DECALS, art = [], extra = [] } = {}) {
  /** 질감을 돌려 감을 둥근 통의 축 */
  const rounds = { sleeve: AXIS, muzzle: AXIS, collar: AXIS, tube: TUBE_AXIS, end: TUBE_AXIS, collars: TUBE_AXIS };
  const parts = [
    ['vault', 'steel', buildVault(), 0.6],
    ['body', 'body', buildBody(), 0.35],
    ['lower', 'body', buildLower(), 0.35],
    ['bolt', 'silver', buildBolt(), 0.4],
    ['panel', 'panel', buildPanel(), 0.35],
    ['panel-trim', 'silver', buildPanelTrim(), 0.3],
    ['latch', 'body', buildLatch(), 0.2],
    ['cap', 'cap', buildCap(), 0.3],
    ['grip', 'grip', buildGrip(), 0.22],
    ['grip-base', 'polymer', buildGripBase(), 0.2],
    ['web', 'cap', buildWeb(), 0.2],
    ['trigger', 'cap', buildTrigger(), 0.3],
    ['shroud', 'shroud', buildShroud(), 0.35],
    ['sleeve', 'steel', buildSleeve(), 0.6],
    ['collar', 'silver', buildCollar(), 0.4],
    ['muzzle', 'barrel', buildMuzzle(), 0.5],
    ['sight', 'dark', buildSight(), 0.2],
    ['tube', 'barrel', buildTube(), 0.5],
    ['clamp', 'polymer', buildClamp(), 0.25],
    ['collars', 'silver', buildCollars(), 0.4],
    ['end', 'barrel', buildEnd(), 0.4],
    ['teeth', 'barrel', buildTeeth(), 0.3],
    ['pump', 'polymer', buildPump(), 0.3],
    ['ribs', 'dark', buildRibs(), 0.2],
    ['trim', 'trim', [...buildPortTrim(), ...buildSlotTrim(), ...buildShroudTrim(), ...buildPumpTrim(), ...buildPumpKnob(), ...buildClampTrim()], 0.3],
    ['dark', 'dark', [...buildSlotDark(), ...buildShroudDark(), ...buildSlots(), ...buildPumpDark(), ...buildEndDark(), box(313, 72.8, 329, 76.4, 0.034, 0.004)], 0.3],
    ...extra,
  ].filter(([name]) => !omit.includes(name)).map(([name, surface, pieces, tile]) => ({
    name,
    geometry: mergeGeometries(pieces.map((g) => (name in rounds ? roll(finish(g, tile), tile, Y(rounds[name])) : finish(g, tile)))),
    material: { surface: surfaces[name] ?? surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.016, distance: 0.16, strength: 1.5 });

  parts.push({ name: 'void', geometry: finish(plug(322, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  const flat = [...decals.flatMap((item) => place(sheet, ...item)), ...art];
  parts.push({ name: 'decals', geometry: mergeGeometries(flat).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeTactician(outputPath) {
  const { decal, ...surfaces } = await buildTacticianTextures();
  await writeModel(outputPath, 'tactician', buildTacticianParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/tactician.glb');
  await writeTactician(output);
  const { size } = await stat(output);
  console.log(`models/tactician.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
