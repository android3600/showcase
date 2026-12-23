// 로스토빅 DB-4 이글라 모델 만들기: 도형을 조립해 models/igla.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:igla 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildIglaStock } from './igla-stock.mjs';
import { buildIglaTextures, DECALS } from './igla-textures.mjs';
import { loft } from './make-shigure.mjs';
import { both, createShapes, finish, roll, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const AXIS = 69;
export const BARREL_Y = Y(AXIS);
/** 두 총열은 가운데에서 이만큼 좌우로 떨어져 있다 */
export const BARREL_Z = 0.054;
const BARREL = 0.055;
const BORE = 0.042;
const FRAME = 0.099; // 기관부 두께의 절반
const FRONT = 351.7;

const { slab, screw, rail, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
/** 오른쪽 절반의 단면 [z, 화소 y] 을 좌우로 펼친다 */
const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
/** 두 총열에 똑같이 다는 부품 */
const twin = (pieces) => sides((side) => pieces.map((g) => g.clone().translate(0, 0, side * BARREL_Z)));

/** 기관부: 등이 둥근 뒤쪽 덩어리 */
const buildReceiver = () => [
  rail(mirrored([[0.045, 65], [0.066, 65.5], [0.083, 66.8], [0.094, 68.8], [FRAME, 71.6], [FRAME, 79], [0.094, 81], [0.08, 82.2]]), 157.6, 170.6, 0.012),
  // 약실을 덮는 위쪽 판
  slab([[161, 65.6], [162, 64.4], [170.4, 64.4], [170.4, 67], [161, 67]], 0.052, 0.006),
];
/** 총열 밑으로 뻗은 틀. 가운데 핀에서 총이 꺾인다 */
const buildFrame = () => [
  rail(mirrored([[FRAME - 0.002, 75.4], [FRAME - 0.002, 79], [0.092, 81], [0.076, 82.1]]), 169.6, 198.4, 0.008),
  slab([[177, 81.4], [198, 81.4], [196.6, 82.8], [193.4, 83.9], [181.4, 83.9], [178.6, 83]], 0.055, 0.008),
];
/** 총열 뒤 끝을 감싼 약실 통 */
const buildBreech = () => [
  ...twin([tube([[170.8, 0], [170.8, 0.052], [171.6, 0.057], [177, 0.057], [177.8, 0.053], [177.8, 0]], BARREL_Y)]),
  slab([[171, 66.2], [177.4, 66.2], [177.4, 75.8], [171, 75.8]], 0.088, 0.008),
];
const buildFrameDark = () => [
  // 약실과 틀 사이의 틈
  slab([[170.2, 66], [171.2, 66], [171.2, 76], [170.2, 76]], 0.09, 0.003),
  slab([[171.4, 74.4], [177, 74.4], [177, 76.4], [171.4, 76.4]], 0.093, 0.004),
  slab([[198.2, 75], [199.2, 75], [199.2, 81.6], [198.2, 81.6]], 0.09, 0.003),
  ...sides((side) => [screw(185.9, 78.8, side * (FRAME - 0.004), 0.019)]),
];
const buildPins = () => sides((side) => [screw(185.9, 78.8, side * FRAME, 0.0115), screw(163.4, 78.6, side * (FRAME - 0.004), 0.009), screw(195.4, 79.6, side * (FRAME - 0.005), 0.007)]);

/** 목 위에 얹힌 쇠 띠와 총을 꺾어 여는 지렛대 */
const buildLever = () => [
  slab([[149.6, 67.6], [152, 66.2], [162, 65], [162, 66.8], [152, 68.4]], 0.024, 0.004),
  slab(smoothOutline([[147.4, 63.4], [148.6, 62.8], [150.2, 63], [150.8, 64.2], [152.6, 65.2], [156, 65.4], [156, 67], [151, 67.4], [149.2, 66.6], [148.8, 64.8], [147.6, 64.4]], 60), 0.014, 0.004),
];

/** 방아쇠울 */
const buildGuard = () => {
  const outer = smoothOutline([[149.4, 82], [149.6, 86.4], [150.6, 90.4], [152.6, 93.2], [156, 94.3], [160.4, 94.4], [164.6, 94.1], [168, 92.4], [171, 89.2], [174, 85.4], [177.4, 81.6], [163, 80.6]], 110);
  const inner = smoothOutline([[151, 82.6], [151.2, 86.4], [152, 89.8], [153.6, 92], [156.4, 92.9], [160.4, 93], [163.8, 92.6], [166.6, 90.8], [168.4, 88], [169.4, 85], [168.8, 82.6], [160, 82.4]], 90);
  return [slab(outer, 0.034, 0.004, [inner.reverse()])];
};
const buildTrigger = () => [trigger([[156.8, 81.6, 3.4], [156, 84, 2.9], [155, 86.8, 2.3], [154.5, 89.4, 1.8], [154.7, 91.6, 1.3]], 0.022)];

/** 총열 밑 나무(또는 합성수지) 덮개. 앞으로 갈수록 얕아지고 끝이 둥글다 */
const buildFore = () => [
  loft([
    [199, 0.098, 73.4, 81.8, 0.006, 0.05], [218, 0.1, 73.4, 81.2, 0.006, 0.05], [245, 0.099, 73.4, 80.1, 0.006, 0.046], [272, 0.095, 73.4, 78.9, 0.006, 0.04],
    [291, 0.09, 73.4, 78, 0.006, 0.034], [296, 0.087, 73.4, 77.7, 0.006, 0.032], [298.4, 0.08, 73.4, 76.9, 0.006, 0.026], [299.6, 0.07, 73.4, 75.6, 0.005, 0.015], [300, 0.062, 73.4, 74.8, 0.004, 0.008],
  ], [X, Y]),
];

/** 총열 하나. 질감을 돌려 감은 뒤 좌우로 옮긴다 */
const buildBarrel = () => [
  tube([[177.6, BARREL + 0.003], [200, BARREL + 0.002], [240, BARREL], [312, BARREL]], BARREL_Y),
  pipe(312, FRONT, BARREL, BORE, BARREL_Y),
];
/** 두 총열 사이를 메우는 살과 조준선. 살이 총열 벽보다 두꺼우면 총구 안으로 삐져나온다 */
const buildRib = () => [
  slab([[177.4, 63.4], [350.6, 63.6], [350.6, 65.4], [177.4, 65.4]], 0.021, 0.003),
  slab([[177.4, 65], [350.6, 65], [350.6, 72.6], [177.4, 72.6]], 0.0105, 0.003),
];
const buildBead = () => [new THREE.SphereGeometry(0.0095, 20, 14).translate(X(345.4), Y(63), 0)];
const buildBarrelDark = () => [
  // 총열 속: 빛을 받아 번쩍이지 않게 어둡게 둔다
  ...twin([pipe(312, FRONT - 0.6, BORE + 0.004, BORE - 0.0015, BARREL_Y)]),
  // 조준선에 새긴 잔 홈
  ...Array.from({ length: 14 }, (_, i) => slab([[184 + i * 11.4, 63.2], [184.8 + i * 11.4, 63.2], [184.8 + i * 11.4, 64], [184 + i * 11.4, 64]], 0.0216, 0.001)),
];

const DEFAULT_DECALS = [['maker', 0.088, 0.0138, 164.2, 73.4, FRAME + 0.0012], ['name', 0.17, 0.0221, 215, 77.2, 0.1012]];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {Record<string, string>} [options.surfaces] 부품 표면 { 부품 이름: 표면 }
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildIglaParts({ surfaces = {}, decals = DEFAULT_DECALS, sheet = DECALS, extra = [] } = {}) {
  const stock = buildIglaStock({ X, Y });
  const parts = [
    ['stock', 'stock', stock.body, 0.7],
    ['stock-cap', 'cap', stock.cap, 0.5],
    ['stock-band', 'cap', stock.band, 0.5],
    ['grip-panel', 'panel', stock.panel, 0.5],
    ['pocket', 'pocket', stock.pocket, 0.3],
    ['receiver', 'steel', buildReceiver(), 0.5],
    ['frame', 'frame', buildFrame(), 0.5],
    ['breech', 'steel', buildBreech(), 0.5],
    ['pins', 'silver', buildPins(), 0.3],
    ['lever', 'steel', buildLever(), 0.4],
    ['guard', 'steel', buildGuard(), 0.4],
    ['trigger', 'dark', buildTrigger(), 0.2],
    ['fore', 'fore', buildFore(), 0.7],
    ['rib', 'barrel', buildRib(), 0.6],
    ['bead', 'silver', buildBead(), 0.2],
    ['dark', 'dark', [...buildFrameDark(), ...buildBarrelDark()], 0.3],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface: surfaces[name] ?? surface },
  }));
  const barrels = twin(buildBarrel().map((g) => roll(finish(g, 0.7), 0.7, BARREL_Y)));
  parts.push({ name: 'barrels', geometry: mergeGeometries(barrels), material: { surface: surfaces.barrels ?? 'barrel' } });
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.14, strength: 1.5 });

  const plugs = twin([plug(326, BORE + 0.001, BARREL_Y)]).map((g) => finish(g, 1));
  parts.push({ name: 'void', geometry: mergeGeometries(plugs), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => place(sheet, ...item))).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeIgla(outputPath) {
  const { decal, ...surfaces } = await buildIglaTextures();
  await writeModel(outputPath, 'igla', buildIglaParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/igla.glb');
  await writeIgla(output);
  const { size } = await stat(output);
  console.log(`models/igla.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
