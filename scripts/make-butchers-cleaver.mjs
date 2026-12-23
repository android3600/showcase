// 도살자의 클리버 모델 만들기: 핏자국이 남은 네모난 칼날과 고리 구멍이 있는 손잡이를 models/butchers-cleaver.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:butchers-cleaver 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clearShade, columnsBetween, createBlade, lineThrough, refine } from './blade-tools.mjs';
import { buildCleaverTextures } from './butchers-cleaver-textures.mjs';
import { createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 손잡이가 -X, 칼날이 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const { slab } = createShapes(X, Y);
const TILE = 0.5; // 손잡이 질감 한 장이 덮는 길이

/** 칼날 질감 한 장이 덮는 범위 (화소) */
export const REGION = { left: 147, right: 354, top: 39, bottom: 152 };
const { sheet, facets } = createBlade(X, Y, REGION);

const HALF = 1.9; // 칼날 두께의 절반 (화소)
/** 갈기 시작하는 선과 날 끝선 */
export const GRIND = [[149.6, 139.8], [200, 141.2], [250, 141], [300, 138.6], [350.2, 134]];
export const EDGE = [[149.6, 148.2], [165, 149.1], [190, 149.9], [235, 150.1], [270, 149.2], [305, 147.2], [330, 145], [351.4, 142.2]];
const grind = lineThrough(GRIND);
const edge = lineThrough(EDGE);

const circle = (cx, cy, radius, count = 40) => Array.from({ length: count }, (_, i) => {
  const angle = (i / count) * 2 * Math.PI;
  return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
});
/** 칼날과 손잡이에 뚫린 고리 구멍 [화소 x, 화소 y, 반지름] */
export const HOLES = { blade: [275.1, 54.6, 4.8], grip: [46.6, 65.1, 4.6] };

/** 칼날의 윗변: 손잡이 쪽에서 내려갔다가 구멍 둘레에서 솟고, 앞쪽 모서리가 둥글다 */
export const TOP = [[158, 56], [165, 56], [167.6, 59], [171, 61.2], [176, 62.3], [195, 62.4], [225, 62.9], [252, 62.9], [255.6, 62.2], [258.4, 60], [260.4, 56.4], [262.4, 51.4], [264.8, 46.8], [267.8, 43.9], [271.4, 42.5], [276, 42.1], [281, 42.6],
  [300, 46.3], [318, 50], [329, 52.3], [334, 53.8], [338.4, 56.8], [341.8, 61.2], [343.6, 66.6], [344.6, 76], [346, 94], [348.4, 118], [350.2, 134]];

function buildBlade() {
  const lower = columnsBetween(149.6, 350.2, 8, GRIND.map(([px]) => px)).reverse().slice(1).map((px) => [px, grind(px)]);
  const body = sheet(finish(refine(slab([[149.6, 84], ...TOP, ...lower], HALF / SCALE, 0.0045, [circle(...HOLES.blade)])), TILE));
  // 갈아 낸 면. 윗줄은 몸통의 둥근 모서리를 덮는다
  const columns = columnsBetween(149.6, 351.4, 2, [...GRIND, ...EDGE].map(([px]) => px));
  const cap = (px) => (px > 350.2 ? 0.7 : HALF + 0.03);
  return mergeGeometries([body, facets(columns, [
    (px) => [grind(px) - 0.8, cap(px)],
    (px) => [grind(px), cap(px)],
    (px) => [edge(px) - 1.4, 0.55],
    (px) => [edge(px), 0.08],
  ])]);
}

const GRIP = smoothOutline([[33, 64.6], [34, 58.6], [37.4, 54], [42.4, 52.1], [52, 52], [78, 52], [105, 52], [128, 52], [133.2, 52.2], [133.8, 60], [133.8, 70], [133.2, 75], [126, 75.4], [114, 76.9], [100, 77.4], [86, 76.4], [74, 74.6], [66, 72.9], [61, 72.9], [56, 74.8], [51, 77.6],
  [46.4, 78.9], [41.6, 78.2], [37, 75.4], [34, 71]], 150);
const BEVEL = 0.034;
/** 모서리를 둥글리면 구멍이 그만큼 좁아지므로 넓혀서 뚫는다 (화소) */
const wideHole = (extra) => circle(HOLES.grip[0], HOLES.grip[1], HOLES.grip[2] + extra, 32);
const buildGrip = () => finish(slab(GRIP, 0.066, BEVEL, [wideHole(BEVEL * SCALE)]), TILE);

/** 손잡이 옆면에 덧댄 두 판: 구멍을 두르고 뾰족해지는 판과 앞쪽 쐐기 */
const buildInlays = () => mergeGeometries([
  slab(smoothOutline([[36.4, 65], [38, 59.4], [43, 56.2], [50, 56], [58, 58.4], [68, 61.4], [77, 63.4], [68, 66.4], [59, 69.4], [52, 74], [46.4, 75.4], [40.4, 73.4], [37.2, 69.6]], 90), 0.0705, 0.004, [wideHole(1.2)]),
  slab([[105, 62.8], [116, 58.8], [131, 56], [131, 71.4], [116, 68.4]], 0.0705, 0.004),
].map((g) => finish(g, TILE)));

/** 손잡이와 칼날을 잇는 밝은 쇠와, 그 위에 비스듬히 댄 띠 */
const buildFerrule = () => mergeGeometries([
  slab([[134.4, 52.2], [152, 52.2], [146, 76.4], [139, 75.6], [134.4, 75]], 0.056, 0.012),
  slab([[150.2, 57.4], [153.2, 57.4], [147, 74], [143.8, 72.2]], 0.058, 0.004),
].map((g) => finish(g, TILE)));

/** 칼날을 문 검은 받침. 위쪽에 짧은 돌기가 있다 */
const buildBolster = () => finish(slab(
  [[148.8, 52.9], [156.4, 52], [159, 50.4], [161, 48.8], [163.2, 48.4], [164.6, 49.8], [164.8, 54], [163.4, 62], [159, 72], [153.4, 82], [149.6, 89.6], [148.9, 86], [146.6, 81.6], [143, 77.9], [138.2, 75.6], [141.4, 72.6]],
  0.05, 0.012,
), TILE);

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildCleaverParts() {
  const parts = [
    ['blade', 'blade', buildBlade()],
    ['grip', 'grip', buildGrip()],
    ['inlays', 'inlay', buildInlays()],
    ['ferrule', 'steel', buildFerrule()],
    ['bolster', 'black', buildBolster()],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.12, strength: 1.4 });
  clearShade(parts[0].geometry, X(166), X(182));
  return parts;
}

export async function writeCleaver(outputPath) {
  const layout = { region: REGION, top: TOP, hole: HOLES.blade, grind, edge };
  await writeModel(outputPath, 'butchers-cleaver', buildCleaverParts(), await buildCleaverTextures(layout));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/butchers-cleaver.glb');
  await writeCleaver(output);
  const { size } = await stat(output);
  console.log(`models/butchers-cleaver.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
