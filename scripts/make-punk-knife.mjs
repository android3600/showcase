// 펑크 나이프 모델 만들기: 톱니 등과 약통이 박힌 넓은 칼날, 손가락 홈이 파인 손잡이를 models/punk-knife.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:punk-knife 로 다시 뽑는다.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { columnsBetween, lineThrough } from './blade-tools.mjs';
import { arc, assemble, circle, createKnife, runDirectly } from './knife-tools.mjs';
import { writeModel } from './model-tools.mjs';
import { buildPunkKnifeTextures } from './punk-knife-textures.mjs';
import { mix, smooth } from './texture-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓴다. 손잡이가 -X, 칼끝이 +X, 위가 +Y
/** 칼날 질감 한 장이 덮는 범위 (화소) */
export const REGION = { left: 156, right: 354, top: 64, bottom: 123 };
const { X, Y, plate, steelPlate, sidePlates, barrel, pin, label, facets } = createKnife([192, 96], REGION);
export { X, Y };

/** 딱지 모음에서 각 그림의 자리 [왼쪽, 위, 폭, 높이] */
export const SHEET = { size: 1024, tag: [0, 0, 1024, 380], marks: [0, 400, 300, 300], line: [320, 400, 700, 90], name: [320, 510, 700, 110] };

const HALF = 2.4; // 칼날 두께의 절반 (화소)
/** 등쪽 꺾인 선, 날을 갈기 시작한 선, 날 끝선, 톱니를 뺀 등 [화소 x, 화소 y] */
export const RIDGE = [[217, 68], [222, 75.6], [228, 79], [318, 83], [351.7, 77.5]];
export const GRIND = [[214, 111.6], [227, 100], [265, 98], [285, 96], [300, 91], [312, 85.4], [318, 83], [351.7, 77.6]];
export const EDGE = [[214, 118.4], [217.5, 120.6], [231, 119.3], [245, 117.9], [264.5, 116.7], [278.5, 115.1], [289.5, 113.2], [300.5, 110.4], [310.5, 106.6], [318.5, 103], [326.5, 98.7], [335.5, 92.4], [343, 85.6], [351.7, 77.7]];
export const SPINE = [[300, 72.4], [304.5, 73], [337.5, 75.4], [351.7, 77.5]];
const [ridge, grind, edge, spine] = [RIDGE, GRIND, EDGE, SPINE].map(lineThrough);

/** 칼등의 톱니. 앞으로 기운 이가 일곱 개다 */
const TEETH = Array.from({ length: 7 }, (_, i) => [238.4 + i * 10.05, 67.4 + i * 0.74])
  .flatMap(([px, py]) => [[px + 1, py + 4.6], [px + 3.2, py + 5.2], [px + 4, py + 3.6], [px + 3, py + 0.7], [px + 6.8, py + 0.7]]);

/** 칼날: 네모난 밑동과 이어진 몸통, 한 단 낮은 톱니 등, 갈아 낸 날 */
function buildBlade() {
  const thick = (px) => mix(0.1, HALF, smooth(351.7 - px, 0, 30));
  const lower = columnsBetween(214, 318, 5, GRIND.map(([px]) => px)).reverse().map((px) => [px, grind(px)]);
  const body = steelPlate([[158, 67], [217, 67.4], ...RIDGE.slice(0, 3), [318, 83], ...lower, [211.5, 115.1], [208, 112.6], [203.5, 111.1], [158, 110.8]], HALF, 0.35);
  const saw = steelPlate([[215, 67.4], [235.6, 67.4], ...TEETH, [308, 73.2], [308, 84], [226, 80], [215, 80]], 1.5, 0.3);
  const point = facets(columnsBetween(306, 351.7, 2.5, [318]), [
    (px) => [spine(px), Math.min(1.5, thick(px))],
    (px) => [Math.max(spine(px), ridge(px)), thick(px) + 0.02],
    (px) => [Math.max(spine(px), ridge(px)) + 0.05, thick(px) + 0.02],
  ]);
  const blunt = (px) => mix(HALF, 0.08, smooth(px, 215, 222));
  const ground = facets(columnsBetween(214, 351.7, 2, [...GRIND, ...EDGE].map(([px]) => px)), [
    (px) => [grind(px) - 0.3, thick(px) + 0.03],
    (px) => [grind(px), thick(px) + 0.03],
    (px) => [mix(grind(px), edge(px), 0.92), mix(thick(px), blunt(px), 0.82)],
    (px) => [edge(px), blunt(px)],
  ]);
  return mergeGeometries([body, saw, point, ground]);
}

/** 손가락이 걸리는 둥근 홈 [화소 x, 화소 y, 반지름] */
export const FINGERS = [[96.4, 97.6, 9.2], [118.6, 97.6, 9.2], [141, 97.6, 9.2]];
const scoop = ([px, py, r]) => arc(px, py, r, 36, -216, 22);

/** 손잡이 옆에 덧댄 두꺼운 판. 아래쪽에 손가락 홈과 방아쇠 자리가 파여 있다 */
const GRIP = [[50.5, 74], [54.5, 73.2], [79.5, 73], [86.5, 72], [99.5, 71.8], [109.5, 71], [118.5, 70.4], [153.4, 70.4], [156, 72], [156, 110.6], [154, 110.5], [151.6, 105.2], [148.6, 103.2],
  ...[...FINGERS].reverse().flatMap(scoop), [79.5, 103], [79.5, 86.6], [66, 86.6], [66, 103], [65, 105.4], [63, 108], [58.6, 108], [57.6, 111.4], [52.5, 112.9], [45, 111.6], [44.1, 110.4], [44.6, 99], [49, 88]];
/** 덧댄 판 사이로 보이는 속판 */
const CORE = [[50.5, 75], [79.5, 74], [118, 71.4], [120.5, 68], [122.5, 67.4], [155.8, 67.4], [155.8, 109], [151, 103.6], [143.5, 101.3], [138.5, 101.3], [135.5, 103], [124.5, 103], [121.5, 101.3], [115.5, 101.3], [113.5, 103], [101.5, 103], [99.5, 101.3], [93.5, 101.3], [90.5, 103], [78, 103], [76, 100.8], [71, 100.8], [69, 103], [62, 103], [50, 100]];

/** 가장자리를 따라 박은 작은 못 */
const STITCHES = [
  ...Array.from({ length: 9 }, (_, i) => [51.6 - i * 0.55, 76 + i * 3.9]), ...Array.from({ length: 8 }, (_, i) => [81.6, 75.5 + i * 3.7]),
  ...Array.from({ length: 9 }, (_, i) => [86 + i * 4.1, 74.4 - i * 0.18]), ...Array.from({ length: 7 }, (_, i) => [122 + i * 4.4, 72.6]), ...Array.from({ length: 6 }, (_, i) => [152.6, 76 + i * 4]),
];

/** 약통의 축, 세로 반지름, 눌린 정도. 칼날 옆면에서 도톰하게 솟는다 */
const VIAL = { py: 88.7, r: 8.2, squash: 0.62 };

/** 펑크 나이프와 헤드헌터가 함께 쓰는 몸체 */
export function buildPunkKnifeParts() {
  const { py, r, squash } = VIAL;
  const onVial = { py, high: r, wide: r * squash };
  return assemble([
    ['blade', 'blade', buildBlade()],
    ['grip', 'grip', plate(GRIP, 6.8, 1.1)],
    ['core', 'core', mergeGeometries([
      plate(CORE, 5, 0.6),
      plate([[32.2, 77], [34, 74.4], [60, 74], [60, 99], [34.6, 98.4], [32.8, 96.6]], 3, 0.6, [circle(40, 83.4, 1.9)]),
      ...FINGERS.map(([px, cy]) => pin(px + 3, cy - 0.4, 1.5, 5.5)),
    ])],
    ['guard', 'grip', plate([[156, 67], [157, 66], [159, 66], [160, 67], [160, 126], [159, 127], [157, 127], [156, 126]], 8, 0.7)],
    ['knob', 'steel', mergeGeometries([pin(60.6, 104.2, 3.5, 7.4), plate([[66.4, 88], [69.4, 88.4], [70.4, 92], [70.2, 98], [68.6, 103], [65.8, 103]], 5.7, 0.5), sidePlates([[146.4, 68.4], [153, 68.4], [153, 71.8], [146.4, 71.8]], 4.8, 6.4, 0.4)])],
    ['screws', 'steel', mergeGeometries([...STITCHES.map(([px, cy]) => pin(px, cy, 0.42, 7.05, 6)), pin(105.6, 80, 1.7, 7.2), pin(129.6, 80, 1.7, 7.2)])],
    // 약통을 문 검은 받침과 위쪽의 가는 통
    ['housing', 'core', mergeGeometries([
      barrel([[160, 0], [160, 9.6], [183, 9.6], [183.6, 9], [183.6, 0]], py, squash),
      barrel([[162, 0], [162, 3.6], [173, 3.6], [173, 3], [174.4, 3], [174.4, 3.6], [185, 3.6], [185, 3], [186.4, 3], [186.4, 3.6], [196.6, 3.6], [197.2, 3], [197.2, 0]], 72.4, 0.95),
      sidePlates([[180.6, 78.4], [228.2, 78.4], [228.2, 99], [180.6, 99]], 2, 3, 0.4, [[[183.4, 81.4], [225.4, 81.4], [225.4, 96], [183.4, 96]]]),
    ])],
    ['vial', 'glass', barrel([[183, 0], [183, r], [219, r], [220.4, 6.8], [221.4, 6], [221.4, 0]], py, squash)],
    ['cap', 'steel', barrel([[221, 0], [221, 5], [222.4, 7.2], [224, 7.4], [225.8, 6.6], [226.4, 4.4], [226.4, 0]], py, squash)],
    ['decals', 'decal', mergeGeometries([
      ...label(SHEET, 'tag', [184, 81.4, 219, 96], onVial), ...label(SHEET, 'marks', [228.6, 84, 244.6, 94], HALF),
      ...label(SHEET, 'line', [162, 106.4, 187, 109.8], HALF), ...label(SHEET, 'name', [84, 78.2, 102.6, 81.4], 6.8), ...label(SHEET, 'name', [198, 73.6, 211, 76.4], HALF),
    ])],
  ], [X(168), X(182)]);
}

/** 질감이 따라야 하는 선들 */
export const LAYOUT = { region: REGION, ridge, grind, edge, sheet: SHEET };

export async function writePunkKnife(outputPath) {
  const { decals, ...surfaces } = await buildPunkKnifeTextures(LAYOUT);
  await writeModel(outputPath, 'punk-knife', buildPunkKnifeParts(), surfaces, decals);
}

await runDirectly(import.meta.url, 'punk-knife', writePunkKnife);
