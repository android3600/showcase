// 컷-오-매틱 모델 만들기: 전기톱 몸체에 마체테처럼 긴 톱날을 단 무기를 models/cut-o-matic.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:cut-o-matic 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildCutOMaticTextures, COAT, DECALS, NAME } from './cut-o-matic-textures.mjs';
import { stroke } from './make-shigure.mjs';
import { both, createShapes, decalPlane, finish, shade, writeModel } from './model-tools.mjs';
import { mix } from './texture-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 손잡이가 -X, 톱 끝이 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const { slab, box, tube, screw, ring, place } = createShapes(X, Y);

// 두께의 절반
const HANDLE = 0.08;
const BAR = 0.062; // 손잡이 아래 막대
const BODY = 0.135;
const COLLAR = 0.118; // 몸체와 톱 덮개를 잇는 테
const HOUSING = 0.07; // 톱 덮개
const PANEL = 0.078; // 톱 덮개 옆판
const BLADE = 0.04;

const sides = (make) => both((side) => make(side)).flat();
/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.003) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);

/** 뒤 기둥과 위 손잡이. 한 덩어리로 이어진 D 자 손잡이의 윗부분 */
const buildHandle = () => [
  slab([[42, 88], [44.4, 78.6], [46.4, 76], [50, 74.4], [58, 73.2], [68, 72.8], [76, 73.4], [83, 74.8], [90, 74.8], [98, 73.8], [108, 73], [120, 72.6], [120, 91], [101, 91.6], [94, 93], [87, 92.6], [80, 91.4],
    [72, 90.4], [66, 90.4], [63.6, 92], [62.6, 95], [63.4, 101], [63, 108], [60, 114.4], [61, 120], [60, 127.2], [55, 126.8], [50.4, 121], [46, 113], [43.4, 101]], HANDLE, 0.036),
  // 앞쪽 손잡이를 감싼 덧살
  slab([[95.4, 92.4], [97.4, 88.4], [100.6, 85.8], [104, 85.2], [118, 85.2], [118, 91.6], [104, 92.2]], HANDLE + 0.007, 0.012),
];

/** 손잡이 아래를 막는 비스듬한 막대 */
const buildGuard = () => [
  slab([[58.6, 115], [66, 111.4], [80, 107.8], [95, 103.8], [107, 100.8], [118, 100], [138, 104], [138, 109.8], [125, 112.6], [110, 116.2], [95, 119.9], [75, 124.4], [59.4, 127.4], [56.4, 126]], BAR, 0.014),
];
const FOIL = [[64.2, 116.6], [106.6, 104.8], [108.4, 110.4], [66.6, 122]];
const buildFoil = () => plate(FOIL, BAR + 0.0045, 0.012, 0.002);
/** 은박 띠를 두른 검은 틈 */
const buildFoilFrame = () => plate([[62.8, 116], [107.8, 103.6], [110, 111], [65.8, 123.2]], BAR + 0.0015, 0.01, 0.001);

/** 엔진이 든 몸체 */
const buildBody = () => [
  slab([[112.4, 80], [113.6, 75.4], [117, 72.2], [123, 71], [131, 71.8], [166, 71.8], [167.4, 73], [167.4, 104], [164.4, 105], [164, 109.6], [142, 109.8], [123, 109.6], [118, 107.8], [114.8, 103], [113, 95]], BODY, 0.042),
  // 앞쪽 아래의 창틀. 가장자리만 닳아 밝다
  ...plate([[142.4, 95.4], [144, 94.8], [167, 95.4], [167, 104.2], [146.4, 104.2], [144.4, 108], [142.4, 108]], BODY + 0.009, 0.03, 0.007),
];
const buildVents = () => [150.6, 153.7, 156.8].flatMap((px) => plate([[px - 0.8, 97.8], [px + 0.8, 97.8], [px + 0.8, 103.6], [px - 0.8, 103.6]], BODY + 0.0105, 0.012, 0.001));

/** 톱 덮개를 무는 둥근 테. 세로로 두 줄 볼록하다 */
const buildCollar = () => [
  slab([[164.6, 76], [167, 73.2], [176, 72.8], [180, 75], [180.4, 92], [177.6, 94.6], [165.4, 95]], COLLAR, 0.036),
  slab([[163.8, 76], [166, 73.4], [169.8, 73.4], [170.4, 76], [170.4, 92.6], [169.4, 94.8], [165, 94.8], [163.8, 93]], COLLAR + 0.014, 0.024),
];

/** 톱 덮개의 아래 선 (화소 y) */
const under = (px) => 95.4 - ((px - 165) / 165) * 4;
/** 위로 갈수록 살짝 벌어지는 긴 톱 덮개와 비스듬히 잘린 끝 */
const buildHousing = () => [
  slab([[156, 70], [158, 69.2], [230, 67.8], [280, 66.4], [325, 64.6], [349, 64], [351.2, 65], [351.8, 67.6], [351.4, 70.4], [347.6, 82], [343, 95], [340.4, 101], [337.6, 103.8], [333.8, 104.4], [333, under(330)], [165, under(165)]], HOUSING, 0.012),
  // 옆판: 뒤쪽은 비스듬히 꺾여 내려온다
  ...plate([[182, 75.4], [334, 72], [337, 74.4], [335, 80], [332.4, under(332) - 0.6], [188, under(188) - 0.8], [186.4, 88.6], [181.4, 83.4], [180.6, 78]], PANEL, 0.024, 0.005),
  // 윗변을 따라 두른 테
  ...plate([[182, 69.4], [230, 68.4], [280, 67], [325, 65.2], [330, 65.2], [330, 70], [282, 71.4], [182, 73.6]], HOUSING + 0.005, 0.02, 0.004),
];

/** 톱날 판의 아래 선과 톱니가 걸리는 사슬 */
const chainAt = (px) => 105.2 - ((px - 165) / 165) * 1.8;
const buildBlade = () => [
  slab([[158, 92], [333.4, 89], [333.4, 103.4], [326, chainAt(326)], [158, chainAt(158)]], BLADE - 0.012, 0.003),
  // 옆에 덧댄 긴 판. 위쪽 판과 아래쪽 판 사이에 골이 있다
  ...plate([[164, 95.6], [332.6, 91.4], [332.6, 95.2], [164, 98.8]], BLADE + 0.006, 0.02, 0.004),
  ...plate([[164, 99.8], [332.6, 96.4], [332.6, 102.2], [326, 103], [164, 104.8]], BLADE, 0.02, 0.004),
];

export const TEETH = Array.from({ length: 27 }, (_, i) => mix(162.4, 323.2, i / 26));
/** 톱니 하나: 앞쪽으로 휜 갈고리. 끝으로 갈수록 얇고, 번갈아 좌우로 벌어진다 */
function buildTooth(px, i) {
  const top = chainAt(px) + (i ? 0 : 2);
  const outline = [[-0.6, -2], [-0.4, 3.6], [0, 5.4], [0.9, 6.7], [2.2, 6.8], [3.3, 5.8], [3.6, 3.8], [4, 1.6], [5.2, 0.2], [5.2, -2]];
  const g = slab(outline.map(([dx, dy]) => [px + dx, top + dy * (1 - 0.15 * (i / 26))]), 0.022, 0.004);
  const p = g.getAttribute('position');
  for (let k = 0; k < p.count; k += 1) {
    const down = THREE.MathUtils.clamp((Y(top) - p.getY(k)) / 0.068, 0, 1);
    p.setZ(k, p.getZ(k) * (1 - 0.6 * down) + (i % 2 ? 1 : -1) * 0.012 * down);
  }
  return g;
}
/** 톱니를 잇는 사슬 마디 */
const buildLinks = () => TEETH.flatMap((px) => plate([[px + 0.2, chainAt(px) - 1.6], [px + 4.6, chainAt(px) - 1.6], [px + 5, chainAt(px) + 0.9], [px - 0.2, chainAt(px) + 0.9]], 0.033, 0.008, 0.002));

/** 뒤쪽 시동 손잡이 */
const knob = (profile) => tube(profile.map(([px, r]) => [px, r / SCALE]), Y(84.2));
const buildKnob = () => [
  knob([[32, 0], [32, 3.2], [32.8, 4], [37.4, 4.1], [37.8, 3.4], [38.2, 5], [39, 5.4], [40.2, 5.4], [40.6, 4.6], [41.2, 4.6], [41.6, 5.4], [42.6, 5.4], [43, 4.6], [47, 4.4], [47, 0]]),
];
/** 손잡이 안쪽의 방아쇠와 몸체 위의 부속 */
const buildFittings = () => [
  slab([[97.6, 90], [112.6, 90], [112.6, 93.6], [110, 94.4], [108, 93.2], [104, 93.6], [98.4, 93.2]], 0.03, 0.008),
  slab([[109.6, 73.4], [111.6, 69.8], [114, 69], [118, 69.2], [118, 74], [110, 74]], 0.06, 0.008),
  box(127.6, 70, 132.8, 73, 0.05, 0.006), box(135, 70.4, 147.6, 73, 0.07, 0.006), box(156, 69.4, 165, 73, 0.075, 0.008),
];
const buildBolts = () => [
  (() => { const g = new THREE.CylinderGeometry(0.024, 0.028, 0.03, 20); return g.translate(X(119.8), Y(69.9), 0); })(),
    ...[[60.6, 79.4], [74.4, 79.4]].flatMap(([px, py]) => sides((side) => [screw(px, py, side * (HANDLE + 0.001), 0.011)])),
];

/** 옆면에 파인 나사 구멍 [화소 x, 화소 y, 옆면의 z, 반지름] */
const SCREWS = [[52, 79.8, HANDLE, 0.024], [97, 79.6, HANDLE, 0.024], [57.4, 96.4, HANDLE, 0.024]];
const buildScrewRims = () => SCREWS.flatMap(([px, py, z, r]) => sides((side) => [ring(px, py, side * (z - 0.001), r + 0.003, 0.006)]));
const hole = (px, py, z, r) => sides((side) => [screw(px, py, side * (z - 0.0085), r)]);
const buildDark = () => [
  ...SCREWS.flatMap(([px, py, z, r]) => hole(px, py, z, r)),
  // 톱날 판의 고정 구멍
  ...[186.5, 209.2, 232, 254.6, 277.4, 300].flatMap((px) => hole(px, chainAt(px) - 3.2, BLADE, 0.011)),
  // 윗변의 못 구멍과 옆판의 긴 홈
  ...[[228.4, 69.8], [292, 68.2], [333.4, 67.4]].flatMap(([px, py]) => hole(px, py, HOUSING + (px < 330 ? 0.005 : 0), 0.01)),
  ...hole(342, 67.6, HOUSING, 0.018),
  ...[[234.4, 78], [279.2, 77]].flatMap(([px, py]) => plate([[px - 0.6, py - 2.4], [px + 0.8, py - 2.4], [px + 0.6, py + 2.4], [px - 0.8, py + 2.4]], PANEL + 0.0012, 0.01, 0.001)),
  ...plate([[59, 76.6], [76, 76.6], [76, 82.4], [59, 82.4]], HANDLE + 0.0012, 0.01, 0.001),
];
/** 옆판의 나사와 닳은 못 머리 */
const buildRivets = () => [[239.8, 77.6, PANEL], [284.4, 76.6, PANEL], [342.6, 74.4, HOUSING], [222, 70, HOUSING + 0.005], [267, 68.8, HOUSING + 0.005]]
  .flatMap(([px, py, z], i) => sides((side) => [screw(px, py, side * (z - 0.004), i < 3 ? 0.017 : 0.01)]));

/**
 * 옆모습 칠 그림을 입힌다. 윗면과 앞뒤 면은 옆면에 이어 붙이듯 접어 펴서, 무늬가 길게 늘어지지 않는다
 * @param {number} half 부품 두께의 절반
 */
function wrap(g, half) {
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  const triangle = new THREE.Triangle();
  const face = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    triangle.setFromAttributeAndIndices(p, i, i + 1, i + 2);
    triangle.getNormal(face);
    const upright = Math.abs(face.y) >= Math.abs(face.x);
    for (let k = i; k < i + 3; k += 1) {
      const fold = Math.max(0, half - Math.abs(p.getZ(k)));
      const [x, y] = upright ? [p.getX(k), p.getY(k) + Math.sign(face.y) * fold] : [p.getX(k) + Math.sign(face.x) * fold, p.getY(k)];
      uv.setXY(k, (x * SCALE + 192 - COAT.left) / COAT.width, (96 - y * SCALE - COAT.top) / COAT.height);
    }
  }
  return g;
}

/** 옆면의 각인. 이름은 앞뒤가 다른 그림을 쓴다 */
function buildDecals() {
  const name = both((side) => {
    const g = decalPlane(DECALS, side > 0 ? 'name' : 'nameBack', NAME.width / SCALE, NAME.height / SCALE);
    if (side < 0) g.rotateY(Math.PI);
    return g.rotateZ(NAME.lean).translate(X(NAME.x), Y(NAME.y), side * (PANEL + 0.0012));
  });
  return mergeGeometries([
    ...name,
    ...place(DECALS, 'ruler', 0.45, 0.0395, 209.4, 89, PANEL + 0.0012, -0.012),
    ...place(DECALS, 'caution', 0.4, 0.0234, 208.6, 85.4, PANEL + 0.0012, -0.012),
    ...place(DECALS, 'plate', 0.125, 0.0268, 67.5, 79.5, HANDLE + 0.0025),
    ...place(DECALS, 'foil', 0.36, 0.0457, 86.6, 113.4, BAR + 0.0057, -0.268),
  ]).toNonIndexed();
}

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildCutOMaticParts() {
  const parts = [
    ['handle', 'coat', buildHandle()],
    ['guard', 'coat', buildGuard()],
    ['foil', 'foil', buildFoil()],
    ['foil-frame', 'dark', buildFoilFrame()],
    ['body', 'coat', buildBody()],
    ['collar', 'coat', buildCollar()],
    ['housing', 'coat', buildHousing()],
    ['screw-rims', 'coat', buildScrewRims()],
    ['blade', 'bar', buildBlade()],
    ['links', 'bar', buildLinks()],
    ['teeth', 'teeth', TEETH.map(buildTooth)],
    ['knob', 'black', buildKnob()],
    ['fittings', 'black', buildFittings()],
    ['bolts', 'chrome', buildBolts()],
    ['rivets', 'bar', buildRivets()],
    ['dark', 'dark', [...buildDark(), ...buildVents()]],
  ].map(([name, surface, pieces]) => {
    const finished = pieces.map((piece) => {
      const g = finish(piece, 0.4);
      if (surface !== 'coat') return g;
      g.computeBoundingBox();
      return wrap(g, Math.max(g.boundingBox.max.z, -g.boundingBox.min.z));
    });
    return { name, geometry: mergeGeometries(finished), material: { surface } };
  });
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.14, strength: 1.5 });
  parts.push({ name: 'decals', geometry: buildDecals(), material: { surface: 'decal' } });
  return parts;
}

export async function writeCutOMatic(outputPath) {
  const { decal, ...surfaces } = await buildCutOMaticTextures();
  await writeModel(outputPath, 'cut-o-matic', buildCutOMaticParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/cut-o-matic.glb');
  await writeCutOMatic(output);
  const { size } = await stat(output);
  console.log(`models/cut-o-matic.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
