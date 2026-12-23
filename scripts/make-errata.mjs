// 에라타 모델 만들기: 뼈대만 남은 손잡이와 쇠 등뼈, 그 아래에 매달린 달아오른 칼날을 models/errata.glb 로 내보낸다
// 문서의 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:errata 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { columnsBetween, createBlade, lineThrough } from './blade-tools.mjs';
import { buildErrataTextures } from './errata-textures.mjs';
import { createSword, curveThrough, halves, TILE } from './katana-tools.mjs';
import { both, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 이 그림만 400x200 이라 가운데가 다르다
const sword = createSword(200, 100);
export const { X, Y } = sword;
const { slab } = sword;

const spineTop = curveThrough([[120, 94.04], [200, 93.05], [280, 89.02], [352, 82.36]]);
const spineLow = curveThrough([[120, 100.02], [200, 98.28], [280, 94.3], [352, 87.69]]);
const redTop = curveThrough([[120, 100.94], [200, 100], [280, 95.99], [352, 89.24]]);
const redLow = curveThrough([[120, 103.02], [200, 102.42], [280, 98.29], [352, 91.92]]);
const tipTop = lineThrough([[342, redTop(342)], [346.6, 89.3], [349.4, 87.2], [352.6, 82.9], [359.8, 82]]);
const tipLow = lineThrough([[340, redLow(340)], [344.5, 92.1], [348.5, 90.7], [352.5, 88.6], [356.5, 85.6], [359.8, 82.1]]);

/** 달아오른 칼날의 윤곽 */
export const LINES = {
  left: 155, right: 359.8,
  top: (px) => (px < 342 ? redTop(px) : tipTop(px)),
  edge: (px) => (px < 340 ? redLow(px) : tipLow(px)),
};
/** 칼날 질감 반 장이 덮는 범위 (화소) */
export const REGION = { left: 154, right: 361, top: 81, bottom: 105 };

/** 손잡이에 뚫린 창 (화소) */
export const WINDOWS = [
  [[60, 99], [61.4, 97.8], [65, 97.8], [66, 99.2], [64.8, 100.9], [61.6, 100.8]],
  [[67.8, 99], [68.8, 97.8], [72.6, 98], [73.6, 99.2], [72.6, 100.5], [68.6, 100.7]],
  [[75.6, 98.8], [76.4, 97.8], [83, 97.8], [84.4, 99.4], [83.4, 100.9], [77, 100.4]],
  [[86.8, 99], [88, 97.9], [94.4, 97.9], [95.4, 99], [95, 101.6], [93.6, 102.3], [89.6, 102.3], [87, 100.4]],
  [[97.6, 99], [98.8, 97.9], [105.8, 97.9], [106.8, 99], [106.6, 101.4], [105.4, 102.3], [98.6, 102.3], [97.6, 101.2]],
  [[109.2, 98.8], [110.2, 97.9], [118.4, 97.9], [119, 98.8], [118.6, 101], [116.6, 102.3], [111.6, 102.3], [109.8, 100.8]],
];
const RING = [[43.4, 100.4], [44.8, 98.9], [46, 99.2], [45.4, 100.8], [43.9, 101.8]];
/** 구멍을 둥글게 다듬고 grow(화소)만큼 넓힌다. 판의 모서리를 둥글린 만큼 구멍이 좁아지기 때문이다 */
const rounded = (grow) => (hole) => {
  const [left, right, top, bottom] = [0, 1].flatMap((n) => [Math.min(...hole.map((p) => p[n])), Math.max(...hole.map((p) => p[n]))]);
  const spread = (v, low, high) => v + grow * ((2 * (v - low)) / (high - low) - 1);
  return smoothOutline(hole.map(([px, py]) => [spread(px, left, right), spread(py, top, bottom)]), 36);
};

/** 검은 뼈대: 손잡이 전체의 테두리 */
const buildFrame = () => finish(slab([
  [40.2, 102], [42, 98.4], [44.6, 96.3], [49, 95.8], [55, 95], [122.6, 95], [125, 97], [131, 98.6], [133, 104], [130.4, 108.4], [128.6, 109.6], [126.6, 107.4], [122.6, 105.9], [118, 105.2],
  [88.4, 105.2], [85.6, 103.5], [65, 103.4], [59.6, 105.2], [43.6, 105.2], [41.4, 103.8],
], 0.03, 0.006, [...WINDOWS, RING].map(rounded(0.7))), TILE);
/** 녹슨 주황빛 옆판 */
const buildPlates = () => finish(slab([
  [56, 96.4], [119, 96.4], [124, 98.6], [128, 100], [131, 99.2], [131.6, 103], [129.6, 106.8], [122.6, 104.4], [118, 103.9], [89.2, 103.9], [86.2, 102.2], [66, 102.2], [58, 103.6], [47.6, 103.4], [47.6, 97.4],
], 0.035, 0.004, WINDOWS.map(rounded(0.5))), TILE);

/** 손잡이에서 칼등으로 꺾여 올라가는 주황빛 받침과 검은 옆 부품 */
const buildBrace = () => finish(slab([[121, 98.2], [126.4, 99.4], [130.6, 98.6], [136, 93], [141.8, 92.8], [142, 96.2], [136.4, 99.8], [133, 105.4], [129.4, 106.4], [124.6, 104.6]], 0.049, 0.006), TILE);
const buildWedge = () => finish(slab([[122.6, 95.4], [125, 94.4], [134.6, 94.2], [136, 95], [131, 98.8], [126.4, 98.4]], 0.04, 0.005), TILE);
/** 칼날이 물리는 검은 덩어리. 앞쪽 아래가 비스듬히 파였다 */
const buildBlock = () => finish(slab([[134, 100], [138.4, 95], [142.4, 92.7], [144, 93.8], [158, 94], [160.4, 97.8], [157.2, 100.6], [156.4, 103.7], [145, 104.2], [134.4, 105]], 0.036, 0.006), TILE);
const buildBolts = () => mergeGeometries([[146.4, 101.6], [149.6, 101.6]].flatMap(([px, py]) => both((side) => finish(sword.screw(px, py, side * 0.0285, 0.0085), TILE))));
/** 아래로 뻗은 가시 모양 받침. 앞모서리에 은빛 날이 있다 */
const buildSpike = () => finish(slab([[127.4, 107], [130.6, 104.2], [133.6, 105], [131.6, 109.4], [126.6, 117.2], [126, 116.8], [128.2, 110.4]], 0.02, 0.002), TILE);
const buildSpikeEdge = () => finish(slab([[132.8, 104.8], [134.4, 105], [132, 109.8], [128.4, 114.6], [130.4, 109.8]], 0.0225, 0.002), TILE);

/** 칼날 위를 지나는 쇠 등뼈. 손잡이 가까이는 가늘다 */
function buildSpine() {
  const columns = columnsBetween(150, 349, 5);
  const low = (px) => lineThrough([[158, 97.8], [174, 97.6], [178, spineLow(178)]])(px);
  const under = (px) => (px < 178 ? low(px) : spineLow(px));
  return finish(slab([...columns.map((px) => [px, spineTop(px)]), [349.6, 84.4], [347.6, 88], ...columns.filter((px) => px < 346).reverse().map((px) => [px, under(px)])], 0.0185, 0.005), TILE);
}
/** 등뼈와 칼날을 잇는 마디 */
const buildLinks = () => mergeGeometries([[190.2, 192.4], [194, 196], [260, 262.4], [264.4, 267.2], [343.4, 348.6]].map(([left, right]) => {
  const top = spineLow(left) - 1.6;
  return finish(slab([[left, top], [right, top - 0.2], [right, LINES.top(right) + 1], [left, LINES.top(left) + 1]], 0.0145, 0.003), TILE);
}));

function buildBlade() {
  const columns = [...columnsBetween(LINES.left, 340, 3), ...columnsBetween(340, LINES.right, 0.7).slice(1)];
  const close = (px) => 1 - Math.max(0, (px - 350) / (LINES.right - 350)) ** 2;
  return halves(createBlade(X, Y, REGION).facets(columns, [
    (px) => [LINES.top(px), 0.55 * close(px)],
    (px) => [LINES.top(px) + 0.4 * (LINES.edge(px) - LINES.top(px)), 0.75 * close(px)],
    (px) => [LINES.edge(px), 0.05 * close(px)],
  ]));
}

export function buildErrataParts() {
  const parts = [
    ['blade', 'blade', buildBlade()],
    ['spine', 'spine', buildSpine()],
    ['links', 'black', buildLinks()],
    ['frame', 'black', buildFrame()],
    ['plates', 'rust', buildPlates()],
    ['brace', 'rust', buildBrace()],
    ['wedge', 'black', buildWedge()],
    ['block', 'black', buildBlock()],
    ['bolts', 'silver', buildBolts()],
    ['spike', 'black', buildSpike()],
    ['spike-edge', 'silver', buildSpikeEdge()],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.1, strength: 1.2 });
  parts[0].geometry.getAttribute('color').array.fill(1); // 스스로 빛나는 칼날에는 그림자가 지지 않는다
  return parts;
}

export async function writeErrata(outputPath) {
  await writeModel(outputPath, 'errata', buildErrataParts(), await buildErrataTextures({ lines: LINES, region: REGION }));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/errata.glb');
  await writeErrata(output);
  const { size } = await stat(output);
  console.log(`models/errata.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
