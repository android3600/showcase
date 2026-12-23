// 마체테 모델 만들기: 창이 뚫린 긴 칼날과 톱니 등, 손을 감싸는 각진 보호대를 models/machete.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:machete 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clearShade, columnsBetween, createBlade, lineThrough, refine } from './blade-tools.mjs';
import { buildMacheteTextures } from './machete-textures.mjs';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 손잡이가 -X, 칼끝이 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const { slab, screw, ring } = createShapes(X, Y);
const TILE = 0.5; // 손잡이 질감 한 장이 덮는 길이

/** 칼날 질감 한 장이 덮는 범위 (화소) */
export const REGION = { left: 116, right: 354, top: 71, bottom: 107 };
const { sheet, facets } = createBlade(X, Y, REGION);

const HALF = 1.7; // 칼날 두께의 절반 (화소)
const STEP = 0.75; // 톱니가 있는 등쪽 두께의 절반
/** 갈기 시작하는 선과 날 끝선 */
export const GRIND = [[118, 91], [150, 91.2], [255, 91.4], [290, 90.2], [318, 87], [329, 84], [350.4, 75.6]];
export const EDGE = [[118, 99.4], [160, 100.4], [205, 101.4], [250, 100.7], [280, 99.6], [305, 98], [318, 95.9], [329, 92.8], [352, 75.1]];
/** 칼날 가운데에 뚫린 창 */
const WINDOW = [[194.6, 80], [281.4, 80], [275.4, 85.4], [269, 86.2], [237.4, 86.9], [233.6, 85.2], [200.4, 85.2]];
/** 창 둘레를 비스듬히 깎은 자리 */
const WINDOW_RIM = [[191.6, 79], [285.4, 79], [277, 86.4], [269.6, 87.4], [236.8, 88.1], [232.8, 86.4], [199.4, 86.4]];
/** 톱니의 봉우리 자리 (화소 x) */
export const TEETH = Array.from({ length: 7 }, (_, i) => 138.6 + i * 5.7);

const grind = lineThrough(GRIND);
const edge = lineThrough(EDGE);

/** 두꺼운 칼 몸통. 톱니가 있는 등쪽은 한 단 낮다 */
function buildBlade() {
  const lower = columnsBetween(118, 350.4, 6, GRIND.map(([px]) => px)).reverse().map((px) => [px, grind(px)]);
  const outline = [[118, 81.8], [176, 81.8], [184.6, 75], [350.4, 75], ...lower];
  // 창의 바깥 테두리까지만 두껍고, 그 안쪽 테는 얇다
  const thick = slab(outline, HALF / SCALE, 0.0035, [WINDOW_RIM]);
  const rim = slab([[189, 77.4], [289, 77.4], [279, 88.6], [235, 89.6], [198, 88]], 0.009, 0.002, [WINDOW]);
  const teeth = TEETH.flatMap((at) => [[at - 2.7, 77.3], [at - 1.5, 76.6], [at - 0.9, 74.8], [at + 0.9, 74.8], [at + 1.5, 76.6], [at + 2.7, 77.3]]);
  const back = slab([[124, 73.6], [134.4, 73.6], ...teeth, [176.6, 75], [186.4, 75], [178.4, 83], [124, 83]], STEP / SCALE, 0.002);
  // 가는 면: 갈기 시작한 선에서 날 끝까지 두 번 꺾인다. 윗줄은 몸통의 둥근 모서리를 덮는다
  const micro = (px) => Math.max(grind(px), edge(px) - 1.5);
  const slope = (px) => {
    const far = edge(px) - grind(px);
    return far < 0.4 ? 0.1 : 0.1 + 0.55 * Math.min(1, (edge(px) - micro(px)) / 1.5);
  };
  const bevel = facets(columnsBetween(118, 352, 2, [...GRIND, ...EDGE].map(([px]) => px)), [
    (px) => [grind(px) - 0.6, px > 350 ? 0.2 : HALF + 0.03],
    (px) => [grind(px), px > 350 ? 0.2 : HALF + 0.03],
    (px) => [micro(px), slope(px)],
    (px) => [edge(px), 0.08],
  ]);
  return mergeGeometries([...[thick, rim, back].map((g) => sheet(finish(refine(g), TILE))), bevel]);
}

/** 손잡이 끝에서 칼날 밑까지 이어지는 각진 보호대 */
const buildFrame = () => finish(slab(
  [[35.6, 72.2], [122, 72.8], [134, 82], [134, 93.6], [146.5, 93.2], [140, 98.4], [125.4, 105], [122.4, 107.6], [122.4, 114.6], [114, 121], [54.4, 108.2], [50, 105], [32.4, 78.4], [32.6, 75.2]],
  0.024, 0.005,
  [[[43.2, 88], [52.6, 102.8], [55, 103.8], [110.6, 114.8], [116.4, 109.8], [116.4, 97.6], [113.6, 93.4], [109.4, 90.6], [100, 87.4]],
    [[37.2, 74], [39.8, 74], [38.2, 79.6], [36.8, 80], [35, 77.4]]],
), TILE);

/** 손에 쥐는 판. 아래쪽에 손가락이 걸리는 홈이 있다 */
const buildGrip = () => finish(slab(
  [[42.2, 72.4], [119, 72.8], [128.6, 81.6], [117.4, 97], [115.4, 95], [113, 92.6], [109.4, 90.8], [104.6, 90], [103, 88.4], [103, 81.4], [89.6, 81.4], [89.6, 88.6], [87.4, 90.2], [66, 89.6], [44.4, 90.2], [38.8, 81]],
  0.062, 0.016,
), TILE);
const buildNotch = () => finish(slab([[88, 80], [104.6, 80], [104.6, 88.8], [88, 88.4]], 0.046, 0.006), TILE);

/** 손잡이와 칼날이 만나는 꺾쇠 모양 테두리 */
const buildCollar = () => finish(slab(
  [[118.6, 72.6], [122.2, 72.9], [132.6, 82.2], [118.4, 98.8], [116.6, 97.2], [128.2, 82]],
  0.054, 0.006,
), TILE);

/** 판에 세로로 낸 홈과 그 옆의 작은 나사 */
const buildDetails = () => mergeGeometries([58.4, 78.6].flatMap((px) => both((side) => [
  finish(slab([[px - 1.5, 73.6], [px - 0.3, 73.6], [px - 0.3, 80.4], [px - 1.5, 80.4]], 0.004, 0.0015).translate(0, 0, side * 0.0625), TILE),
  finish(screw(px + 2.4, 78.6, side * 0.056, 0.014), TILE),
]).flat()));

/** 칼날을 고정한 육각 나사: 테와 어두운 구멍 */
const buildScrews = () => mergeGeometries(both((side) => finish(ring(120.2, 83.6, side * 0.062, 0.024, 0.007), TILE)));
const buildSockets = () => mergeGeometries(both((side) => finish(screw(120.2, 83.6, side * 0.0535, 0.021), TILE)));

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildMacheteParts() {
  const parts = [
    ['blade', 'blade', buildBlade()],
    ['frame', 'frame', buildFrame()],
    ['grip', 'grip', buildGrip()],
    ['notch', 'grip', buildNotch()],
    ['collar', 'frame', buildCollar()],
    ['details', 'steel', buildDetails()],
    ['screws', 'frame', buildScrews()],
    ['sockets', 'black', buildSockets()],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.12, strength: 1.4 });
  clearShade(parts[0].geometry, X(146), X(160));
  return parts;
}

export async function writeMachete(outputPath) {
  await writeModel(outputPath, 'machete', buildMacheteParts(), await buildMacheteTextures({ region: REGION, grind, edge }));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/machete.glb');
  await writeMachete(output);
  const { size } = await stat(output);
  console.log(`models/machete.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
