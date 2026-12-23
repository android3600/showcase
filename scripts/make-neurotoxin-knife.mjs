// 뉴로톡신 나이프 모델 만들기: 뼈대만 남긴 손잡이와 독 약통이 박힌 양날을 models/neurotoxin-knife.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:neurotoxin-knife 로 다시 뽑는다.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { columnsBetween, lineThrough } from './blade-tools.mjs';
import { arc, assemble, circle, createKnife, runDirectly } from './knife-tools.mjs';
import { writeModel } from './model-tools.mjs';
import { buildNeurotoxinTextures } from './neurotoxin-textures.mjs';
import { mix, smooth } from './texture-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓴다. 손잡이가 -X, 칼끝이 +X, 위가 +Y
/** 칼날 질감 한 장이 덮는 범위 (화소) */
export const REGION = { left: 178, right: 354, top: 64, bottom: 123 };
const { X, Y, plate, sidePlates, barrel, pin, rings, label, facets } = createKnife([192, 96], REGION);
export { X, Y };

/** 딱지 모음에서 각 그림의 자리 [왼쪽, 위, 폭, 높이] */
export const SHEET = { size: 1024, tag: [0, 0, 1024, 460], gauge: [0, 480, 240, 480] };

const HALF = 2.5; // 칼날과 뼈대 두께의 절반 (화소)
const TIP = 351.8;
/** 윗날 끝선, 윗날을 갈기 시작한 선, 아랫날을 갈기 시작한 선, 아랫날 끝선 [화소 x, 화소 y] */
export const TOP_EDGE = [[198.6, 66.1], [220, 66.5], [240, 67.5], [260, 69], [277.5, 71.3], [292, 74], [306.5, 77.2], [321.5, 81.5], [334, 85.6], [343, 89], [TIP, 92.6]];
export const TOP_GRIND = [[198.6, 81.2], [240, 83], [262, 85.3], [285, 87.4], [298, 89.8], [308, 92.7], [TIP, 92.7]];
export const LOW_GRIND = [[182, 104.4], [230, 103.8], [255, 102.4], [275, 100.2], [291, 97.4], [308, 92.8], [TIP, 92.8]];
export const LOW_EDGE = [[182, 121], [218, 119.7], [241, 118.1], [262.5, 116.3], [282.5, 113.6], [306.5, 108.6], [329.5, 101.8], [341, 97.4], [TIP, 92.9]];
const [topEdge, topGrind, lowGrind, lowEdge] = [TOP_EDGE, TOP_GRIND, LOW_GRIND, LOW_EDGE].map(lineThrough);

/** 양쪽으로 갈아 낸 날. 가운데 판은 뼈대가 채운다 */
function buildBlade() {
  const thick = (px) => mix(0.1, HALF + 0.03, smooth(TIP - px, 0, 40));
  const wing = (from, grind, edge, flip) => {
    const rows = [
      (px) => [grind(px), thick(px)],
      (px) => [mix(grind(px), edge(px), 0.93), Math.min(thick(px), 0.5)],
      (px) => [edge(px), 0.08],
    ];
    return facets(columnsBetween(from, TIP, 2, [...TOP_EDGE, ...TOP_GRIND, ...LOW_GRIND, ...LOW_EDGE].map(([px]) => px)), flip ? rows.reverse() : rows);
  };
  return mergeGeometries([wing(198.6, topGrind, topEdge, true), wing(182, lowGrind, lowEdge, false)]);
}

/** 손잡이에서 칼날 가운데까지 한 장으로 이어지는 뼈대 */
const FRAME = [
  ...arc(43.6, 94.6, 11.5, 95, 262, 16), [60, 81.6], [81.5, 79.7], [98, 78.2], [109.5, 77.3], [120.5, 76.8], [122.5, 75.2], [125.5, 74], [159.6, 74], [160.4, 73.4], [160.6, 67.8], [161.5, 67.1], [189, 67.3], [190.2, 69], [191.6, 70.9], [194.5, 72], [197, 71], [197.4, 81.2],
  ...columnsBetween(198.6, 306, 8).map((px) => [px, topGrind(px)]), [308, 92.75], ...columnsBetween(182, 306, 8).reverse().map((px) => [px, lowGrind(px)]),
  [180.8, 105], [180.8, 118.4], [179.6, 116.4], [177.5, 115.2], [175.5, 115.2], [173.4, 116.3], [172.2, 118.6], [171.8, 127.4], [170.6, 128], [164.4, 128], [163, 126.4], [161.9, 118.5], [160.4, 116], [157.5, 113.3], [152.6, 111.3], [147, 110.9], [142.4, 112], [135.4, 116], [133.6, 116],
  [128, 112], [123.5, 109.2], [119.5, 107.4], [115.5, 106.3], [111, 105.9], [106.5, 106.2], [102.4, 107.6], [98.8, 110], [95.5, 110.4], [83.5, 109.2], [64, 107.6],
];
/** 손잡이에 뚫린 세모와 네모 */
const WINDOWS = [
  [[109.8, 85.1], [97, 86.6], [85.6, 87.1], [85, 88.4], [97.4, 100.2], [98.8, 99.6], [110.9, 86.6]],
  [[73.6, 88], [58.4, 89.4], [57.4, 90.4], [57.4, 98.8], [70, 100.2], [86, 101.9], [86.9, 100.7]],
  [[119.6, 88.9], [111.8, 97], [112, 97.6], [120.4, 99.1], [125.4, 101.3], [126.1, 100.4], [126, 90.6]],
];

/** 약통의 축, 세로 반지름, 눌린 정도 */
const VIAL = { py: 93.4, r: 8.7, squash: 0.62 };
/** 뼈대를 조인 작은 나사 */
const BOLTS = [[133.2, 82.2], [133.6, 104.8], [160.4, 107], [170.4, 107], [187, 75.6]];

/** 뉴로톡신 나이프와 블루 팽이 함께 쓰는 몸체 */
export function buildNeurotoxinParts() {
  const { py, r, squash } = VIAL;
  const onVial = { py, high: r, wide: r * squash };
  return assemble([
    ['blade', 'blade', buildBlade()],
    ['frame', 'frame', plate(FRAME, HALF, 0.7, [circle(43.5, 94.3, 2.1), ...WINDOWS])],
    // 손잡이 앞쪽을 두껍게 덧댄 판과 약통을 문 띠
    ['collar', 'frame', mergeGeometries([
      sidePlates([[128, 79.6], [134, 77.6], [158, 77.6], [158, 81.6], [138, 81.6], [131, 86], [131, 101], [138, 105.8], [176, 105.8], [176, 109.6], [160, 110], [152, 108.6], [142, 109.2], [134.6, 112.6], [128, 107]], HALF - 0.2, 3.9, 0.5),
      barrel([[144, 0], [144, 9.2], [156.4, 9.2], [156.4, 0]], py, squash),
      barrel([[170, 0], [170, 9.3], [179.8, 9.3], [179.8, 0]], py, squash),
    ])],
    ['cap', 'black', mergeGeometries([
      barrel([[133.6, 0], [134, 3.4], [135.6, 6], [138, 7.8], [141, 8.7], [144, 8.9], [144, 0]], py, squash),
      barrel([[156, 0], [156, 8.8], [170.4, 8.8], [170.4, 0]], py, squash),
      // 위쪽 걸쇠의 가로 통
      barrel([[166.8, 0], [166.8, 5.6], [182.6, 5.6], [182.6, 0]], 71.6, 0.8),
    ])],
    ['bands', 'steel', mergeGeometries([
      ...[[143.6, 9.5], [155.6, 9.5]].map(([px, radius]) => barrel([[px, 0], [px, radius], [px + 1, radius], [px + 1, 0]], py, squash)),
      ...[168.6, 178.2, 181.4].map((px) => barrel([[px, 0], [px, 6.1], [px + 1, 6.1], [px + 1, 0]], 71.6, 0.8)),
      rings(125.4, 79.2, 4.3, 0.8, HALF + 0.6), pin(125.4, 79.2, 2.4, HALF + 1.3), rings(43.5, 94.3, 2.7, 0.5, HALF - 0.1),
      ...BOLTS.map(([px, cy]) => pin(px, cy, 1.4, 4.4, 6)),
    ])],
    ['vial', 'vial', barrel([[179.6, 0], [179.6, r], [218.6, r], [221.4, 7.8], [223, 6], [223, 0]], py, squash)],
    ['nozzle', 'nozzle', mergeGeometries([
      barrel([[222.6, 0], [222.6, 6.8], [224, 7.8], [226, 7.8], [227, 6.8], [228.2, 6.8], [229.2, 8.4], [231.6, 8.4], [234, 7], [235.4, 4.6], [235.4, 0]], py, squash),
      barrel([[235, 0], [235, 4.3], [241, 3.2], [246.4, 1.9], [248.8, 1], [249.4, 0]], py - 0.2, 0.9),
    ])],
    ['decals', 'decal', mergeGeometries([...label(SHEET, 'tag', [181, 85.2, 218, 101.6], onVial), ...label(SHEET, 'gauge', [160.6, 85.6, 168.4, 101.2], { py, high: 8.8, wide: 8.8 * squash })])],
  ], [X(190), X(204)]);
}

/** 질감이 따라야 하는 선들 */
export const LAYOUT = { region: REGION, topEdge, topGrind, lowGrind, lowEdge, sheet: SHEET };

export async function writeNeurotoxin(outputPath) {
  const { decals, ...surfaces } = await buildNeurotoxinTextures(LAYOUT);
  await writeModel(outputPath, 'neurotoxin-knife', buildNeurotoxinParts(), surfaces, decals);
}

await runDirectly(import.meta.url, 'neurotoxin-knife', writeNeurotoxin);
