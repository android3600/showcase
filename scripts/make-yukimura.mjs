// 유키무라 모델 만들기: 도형을 조립해 models/yukimura.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:yukimura 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, onSides, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildYukimuraTextures, DECALS, PAINT_TILE } from './yukimura-textures.mjs';

// 원본 그림(384x192)의 화소 위치를 그대로 쓰고, 80화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 80;
const X = (px) => (px - 190) / SCALE;
const Y = (py) => (95 - py) / SCALE;
const MODULE_HALF = 0.17; // 위에 얹은 조준 장치의 절반 두께
const SLIDE_HALF = 0.165;
const FRAME_HALF = 0.16;
const GRIP_HALF = 0.19;
const BARREL_PX = 67.4;
const BARREL_Y = Y(BARREL_PX);
const BORE = 0.052;
const LAMP_Y = Y(106.4); // 전등 머리의 축
const EMITTER_Y = Y(25); // 조준 장치 앞의 작은 렌즈

const { tube, slab, screw, box, rail, ring, place, pipe, plug, trigger } = createShapes(X, Y);

/** 화소로 적은 반지름을 모델 길이로 바꿔 만든 통 */
const barrel = (points, y) => tube(points.map(([px, r]) => [px, r / SCALE]), y);

/** 위에 얹은 스마트 조준 장치. 뒤쪽 아래에 이빨 모양 홈이 있다 */
const buildModule = () => [
  slab([
    [199, 19], [309, 19], [309, 36], [313.6, 41], [313.6, 51], [285.6, 51], [283, 44.4], [201.4, 44.4], [199.4, 50], [196.4, 50], [196.4, 45], [194, 45], [194, 50],
    [187.2, 50], [187.2, 45], [184.8, 45], [184.8, 50], [182, 50], [180, 45], [171.4, 44], [169, 41], [169, 28], [172, 25], [177, 22.8], [190, 21.6], [197, 20.4],
  ], MODULE_HALF, 0.016),
  // 뒤쪽 경사면의 톱니
  ...Array.from({ length: 9 }, (_, i) => box(173.4 + i * 2.7, 23.6 - i * 0.38, 174.8 + i * 2.7, 26, 0.13, 0.004)),
];

/** 노리쇠: 몸체 뒤로 길게 빠져나와 있다 */
const buildBolt = () => [
  slab([[55.4, 47.4], [56.6, 46.2], [60, 46.2], [61.4, 47], [65, 47], [66.6, 46.2], [121, 46.2], [122.6, 47], [126, 47], [127.6, 46.2], [216, 46.2], [216, 59], [80, 59], [80, 64], [57, 64], [55.4, 62.6]], 0.115, 0.014),
  box(196, 17.2, 200, 21, 0.1, 0.006),
  box(167.6, 27, 170, 40, 0.12, 0.006),
];

/** 조정간 앞쪽을 막는 색 마개 */
const buildCap = () => [
  slab([[215.4, 84.8], [216.6, 83.6], [219.6, 83.6], [220.8, 86], [220.8, 97], [219.6, 99.4], [216.6, 99.4], [215.4, 98.2]], FRAME_HALF + 0.008, 0.008),
];

/** 손잡이 밖으로 나온 탄창 바닥. 손가락 자리가 이어진다 */
const buildMagazine = () => [
  slab([
    [90, 142], [124, 148], [122, 153.4], [120, 156.8], [116, 159.4], [114.4, 162.6], [115.4, 166.6], [114, 171.6], [111.4, 175], [100, 175], [86, 173], [78, 171.4],
    [75.2, 168.6], [75, 158], [80, 150],
  ], GRIP_HALF - 0.022, 0.04),
];

/** 슬라이드 단면을 앞뒤로 뽑은 몸통. 총열이 지나는 구멍이 뚫려 있다 */
const slideRail = (left, right) => rail(
  [[-SLIDE_HALF, 78], [SLIDE_HALF, 78], [SLIDE_HALF, 56], [SLIDE_HALF - 0.03, 53.4], [-SLIDE_HALF + 0.03, 53.4], [-SLIDE_HALF, 56]],
  left, right, 0.004, [[BARREL_PX, 0.097]],
);

/** 화살촉처럼 꺾인 갈비 한 줄. px 는 가운데 세로 부분의 왼쪽 */
const chevron = (px, wide = 3.8) => [
  [px - 10.6, 54.4], [px - 10.6 + wide * 1.2, 54.4], [px + wide, 59.8], [px + wide, 70.8], [px - 9.4 + wide * 1.2, 77.2], [px - 9.4, 77.2], [px, 70], [px, 60.8],
];
const buildSlide = () => [
  slideRail(216, 281),
  ...[259.4, 267.8, 276].flatMap((px) => onSides((half) => slab(chevron(px), half, 0.007), SLIDE_HALF + 0.01)),
];

/** 슬라이드 앞부분. 갈비 모양을 따라 비스듬히 갈라진다 */
const buildNose = () => [
  slideRail(281, 314),
  ...onSides((half) => slab([[288, 55.8], [313.7, 55.8], [313.7, 77.4], [270.4, 77.4], [282, 71], [282, 62.2], [288, 58.4]], half, 0.006), SLIDE_HALF + 0.008),
];

const GUARD = smoothOutline([
  [156, 82], [160.4, 79.2], [168, 78.8], [180, 78.8], [187.4, 79.4], [191.4, 82.6], [192.6, 88], [192.6, 98], [190, 103.4], [184, 106.4], [172, 106.6], [161, 106.4], [156, 103.4], [153.8, 97], [153.8, 88],
], 80);

/** 검은 몸체. 위쪽과 앞쪽은 옆으로 도톰하고 그 사이가 들어가 있다 */
const buildFrame = () => [
  slab([
    [82, 59.4], [216, 59.4], [216, 79], [314, 79], [314, 119], [183, 119], [180.6, 117.8], [175, 111.6], [157.6, 111.6], [150, 109.4], [140, 108.4], [120, 108], [92, 108], [98, 81],
    [94.6, 76.6], [90, 74.4], [80, 74.4], [79, 72], [79.6, 63],
  ], FRAME_HALF - 0.03, 0.02, [GUARD]),
  slab([
    [83, 59.6], [199, 59.6], [199, 64], [216, 64], [216, 79], [190, 79], [186, 78], [161, 78], [155.6, 80.8], [152.6, 85], [146, 81], [138, 73.4], [131, 71], [80.2, 71], [80, 62.6],
  ], FRAME_HALF, 0.014),
  slab([[199, 80.6], [204, 79.4], [313.8, 79.4], [313.8, 95.4], [220, 95.4], [214, 84], [194.4, 84], [194, 81]], FRAME_HALF, 0.012),
  slab([[194, 101.8], [313.8, 101.8], [313.8, 118.6], [184, 118.6], [180, 114.4], [186, 108.4], [191.6, 105.4]], FRAME_HALF - 0.004, 0.014),
];

/** 몸체 위 모서리와 옆 홈의 턱 */
const buildLedge = () => [
  box(82.4, 57.8, 200, 60, 0.148, 0.004),
  ...onSides((half) => box(198, 77, 216.4, 78.8, half, 0.001), FRAME_HALF + 0.004),
];

/** 노리쇠 앞의 네모난 덩어리 */
const buildBlock = () => [box(199, 55.4, 216.4, 64, 0.157, 0.006)];

/** 조준 장치 윗면을 덮은 밝은 판 */
const buildTrim = () => [
  slab([[199, 16.4], [248, 16.4], [249, 18], [252.6, 18], [253.6, 16.4], [283, 16.4], [284, 18], [287.6, 18], [288.6, 16.4], [308.4, 16.4], [308.8, 20], [199, 20]], MODULE_HALF - 0.03, 0.008),
];

/** 밝은 강철: 옆면 손잡이 줄, 갈비 사이로 비치는 총열, 총구와 렌즈 테 */
const buildEdge = () => [
  ...[60.6, 63, 65.4, 67.8].flatMap((py, i) => onSides((half) => box(109.4 + i * 0.5, py, 127 - i * 0.5, py + 1.4, half, 0.003), FRAME_HALF + 0.014)),
  ...[255.6, 263.8, 272.2].flatMap((px) => onSides((half) => box(px, 59.8, px + 3.6, 67.4, half, 0.002), SLIDE_HALF + 0.006)),
  ...onSides((half) => slab([[263, 54.4], [286.4, 54.4], [285.4, 56.6], [265, 56.6]], half, 0.004), SLIDE_HALF + 0.006),
  pipe(311, 317, 0.086, BORE + 0.014, BARREL_Y),
  pipe(306, 312, 0.056, 0.036, EMITTER_Y),
];

/** 손잡이 나사와 비스듬한 단추의 줄 */
const buildScrews = () => [
  ...[0, 1, 2, 3].flatMap((i) => onSides((half) => {
    const [x, y] = [142.6 - i * 0.2, 68.8 + i * 2.4];
    return slab([[x, y], [x + 9.4, y + 3.6], [x + 9.2, y + 5], [x - 0.2, y + 1.4]], half, 0.003);
  }, FRAME_HALF + 0.026)),
  ...[[99, 118.6, 0.056], [105.6, 138.6, 0.053]].flatMap(([px, py, r]) => both((side) => ring(px, py, side * (GRIP_HALF + 0.006), r, 0.009))),
  ...onSides((half) => slab([[94.8, 119], [103, 117], [103.2, 118.4], [95, 120.4]], half, 0.003), GRIP_HALF + 0.018),
  ...onSides((half) => slab([[101.6, 137.2], [109.6, 138.8], [109.4, 140.2], [101.4, 138.6]], half, 0.003), GRIP_HALF + 0.018),
];

/** 전등: 울퉁불퉁한 몸통과 은빛 머리 */
const buildLamp = () => [
  barrel([[313.4, 0], [313.4, 14.8], [314, 15.5], [321.4, 15.5], [323.4, 15.1], [325.4, 13.9], [326.8, 12.2], [327.2, 11], [326.6, 10.2], [323, 10.2], [323, 0]], LAMP_Y),
];
const buildLampBody = () => [
  barrel([[264, 0], [264.4, 2.6], [267, 5.4], [272, 8.6], [279, 11.2], [286, 12.4], [300, 12.6], [308, 11.8], [313.8, 10.6], [313.8, 0]], Y(110.8)).scale(1, 1, 1.32),
];

/** 고무 손잡이: 손가락 자리가 파이고 등쪽에 비스듬한 마디가 있다 */
const buildGrip = () => [
  slab(smoothOutline([
    [97, 99.8], [112, 99.6], [127, 99.8], [135, 102.6], [141, 108], [141, 113], [138, 118.4], [133, 121.6], [130.2, 126], [129.8, 130], [130.8, 134], [129.4, 138], [125, 141],
    [123, 144.6], [123.4, 149], [121.6, 152.6], [112, 151.2], [101, 148.6], [92.4, 146.8], [88.4, 152.6], [82.4, 157.6], [76, 159.2], [71.8, 151.6], [68.6, 144], [70.4, 137], [76, 122], [82.4, 109], [89, 102],
  ], 130), GRIP_HALF, 0.055),
  // 옆판과 등판 사이가 갈라져 보이게 조금 도톰한 판을 덧댄다
  slab([[93.4, 107.6], [127, 107.6], [131, 111], [124, 118], [119.6, 128], [116, 140], [114, 148.4], [96.4, 144.6], [94.6, 130], [92.6, 115]], GRIP_HALF + 0.008, 0.02),
  ...[[84.6, 108.6], [81.4, 115], [78.4, 121.6], [75.6, 128.4], [73, 135]].map(([px, py]) =>
    slab([[px - 5.4, py + 3.6], [px - 3, py - 1.6], [px + 5.4, py - 1.6], [px + 3, py + 3.6]], GRIP_HALF - 0.03, 0.018)),
];

/** 몸체와 손잡이를 잇는 목. 앞뒤 두 판으로 나뉜다 */
const buildNeck = () => [
  slab([[97.6, 82.6], [127, 82.6], [134, 90], [136, 104], [92.4, 104]], FRAME_HALF - 0.024, 0.01),
  slab([[97, 82], [104.6, 82], [101, 102], [91.6, 102]], FRAME_HALF - 0.012, 0.02),
  slab([[106.4, 82], [127, 82], [131, 84.4], [135, 90], [137, 104], [102.6, 104]], FRAME_HALF - 0.012, 0.02),
];

/** 조정간: 홈 속의 회색 막대와 세로 줄 */
const buildSelector = () => [
  slab([[188.6, 85.4], [215, 85.4], [215, 97.6], [188.6, 97.6]], FRAME_HALF + 0.012, 0.01),
  ...[200, 203.2, 206.4, 209.6].map((px) => box(px, 86.2, px + 1.7, 96.8, FRAME_HALF + 0.018, 0.003)),
];

/** 어두운 틈: 조준 장치 받침, 다이얼, 노리쇠 홈, 갈비 바탕, 나사 속, 방아쇠, 총열 */
const buildDark = () => [
  box(214, 43.4, 286, 50, 0.1, 0.01),
  box(221, 46.6, 250.4, 53.8, 0.135, 0.014),
  ...Array.from({ length: 7 }, (_, i) => box(223.4 + i * 3.8, 47.4, 225.2 + i * 3.8, 53, 0.145, 0.003)),
  ...[[30, 35], [37, 42]].map(([top, bottom]) => box(166, top, 170, bottom, 0.09, 0.01)),
  box(58.6, 51.8, 73.4, 57.6, 0.119, 0.008),
  ...onSides((half) => slab([[245.6, 54.8], [284, 54.8], [288, 56], [282, 62], [282, 71], [270, 76.8], [245.6, 76.8], [255.6, 70.4], [255.6, 60.4]], half, 0.002), SLIDE_HALF + 0.002),
  ...onSides((half) => box(198, 74, 216, 76, half, 0.001), FRAME_HALF + 0.002),
  ...onSides((half) => box(108.8, 60, 127.6, 69.8, half, 0.003), FRAME_HALF + 0.003),
  ...onSides((half) => box(187.6, 83.6, 221, 99.6, half, 0.003), FRAME_HALF + 0.003),
  slab([[143.4, 68.2], [150.6, 70], [153.2, 73], [151.4, 82.4], [149, 83.4], [140.8, 78.6], [140.6, 74]], FRAME_HALF + 0.018, 0.02),
  ...both((side) => screw(188, 63.8, side * (FRAME_HALF - 0.003), 0.056)),
  ...both((side) => screw(163, 71.4, side * (FRAME_HALF - 0.004), 0.029)),
  ...both((side) => screw(99, 118.6, side * (GRIP_HALF + 0.002), 0.054)), ...both((side) => screw(105.6, 138.6, side * (GRIP_HALF + 0.002), 0.051)),
  pipe(290, 315, 0.09, BORE, BARREL_Y),
  trigger([[163.4, 75, 17.6], [161.6, 84, 15], [161.4, 92, 14.4], [163, 99, 14], [165.6, 105, 13]], 0.056, [32, 20]),
];

const buildLens = () => [
  barrel([[322, 0], [322, 10.2], [323.6, 10], [325, 6], [325.4, 0]], LAMP_Y),
  barrel([[308, 0], [308, 3], [310.4, 2.8], [311, 0]], EMITTER_Y),
];

const buildDecals = (sheet, print) => [
  ...(print ? [['print', 0.35, 0.072, 241, 85.4, FRAME_HALF + 0.002]] : []),
  ['maker', 0.4, 0.061, 210, 107.6, FRAME_HALF - 0.002],
  ['model', 0.26, 0.0355, 225.4, 113.6, FRAME_HALF - 0.002],
  ['circuit', 0.5, 0.305, 223, 32.2, MODULE_HALF + 0.002],
  ['model', 0.17, 0.0232, 300, 47.6, MODULE_HALF + 0.002],
  ['select', 0.055, 0.06, 192.6, 91.4, FRAME_HALF + 0.014],
].flatMap((plate) => place(sheet, ...plate)).map((g) => g.toNonIndexed());

/**
 * 변형 모델은 바꿀 표면 이름만 넘긴다
 * @param {object} [options]
 * @param {string} [options.module] 위에 얹은 조준 장치
 * @param {string} [options.trim] 조준 장치 윗면
 * @param {string} [options.slide] 슬라이드 뒤쪽과 갈비
 * @param {string} [options.nose] 슬라이드 앞쪽
 * @param {string} [options.frame] 몸체
 * @param {string} [options.ledge] 몸체 위 모서리
 * @param {string} [options.block] 노리쇠 앞 덩어리
 * @param {string} [options.bolt] 뒤로 빠져나온 노리쇠
 * @param {string} [options.magazine] 탄창 바닥
 * @param {string} [options.selector] 조정간
 * @param {string} [options.cap] 조정간 앞 마개
 * @param {string} [options.screws] 손잡이 나사와 단추
 * @param {string} [options.lamp] 전등 머리
 * @param {string} [options.lampBody] 전등 몸통
 * @param {boolean} [options.print] 몸체에 흰 제조사 이름을 찍을지
 * @param {number} [options.paint] 칠한 부품(조준 장치, 슬라이드 앞쪽, 몸체, 탄창, 전등 몸통)의 질감 크기
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildYukimuraParts({
  module = 'module', trim = 'edge', slide = 'slide', nose = slide, frame = 'frame', ledge = 'edge', block = 'edge', bolt = 'red', magazine = 'red',
  selector = 'module', cap = 'red', screws = 'edge', lamp = 'slide', lampBody = 'frame', print = true, paint = 1, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['module', module, buildModule(), paint],
    ['trim', trim, buildTrim(), 1],
    ['slide', slide, buildSlide(), 1],
    ['nose', nose, buildNose(), paint],
    ['frame', frame, buildFrame(), paint],
    ['ledge', ledge, buildLedge(), 1],
    ['block', block, buildBlock(), 1],
    ['bolt', bolt, buildBolt(), 1],
    ['magazine', magazine, buildMagazine(), paint],
    ['selector', selector, buildSelector(), 0.5],
    ['cap', cap, buildCap(), 0.5],
    ['edge', 'edge', buildEdge(), 0.5],
    ['screws', screws, buildScrews(), 0.5],
    ['lamp', lamp, buildLamp(), 0.5],
    ['lamp-body', lampBody, buildLampBody(), paint],
    ['grip', 'grip', buildGrip(), 0.24],
    ['neck', 'neck', buildNeck(), 0.24],
    ['dark', 'dark', buildDark(), 0.5],
    ['lens', 'lens', buildLens(), 0.5],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));

  parts.push({ name: 'void', geometry: finish(plug(293, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(buildDecals(sheet, print)), material: { surface: 'decal' } });
  return parts;
}

/** 스키피: 노란 조준 장치와 흰 몸체. 칠이 벗겨진 자리를 원본 위치에 맞추려고 질감 한 장으로 총 전체를 덮는다 */
export const buildSkippyParts = () => buildYukimuraParts({
  module: 'yellow', slide: 'black', nose: 'yellow', frame: 'white', ledge: 'white', magazine: 'white', selector: 'black', cap: 'steel',
  lamp: 'black', lampBody: 'white', print: false, paint: PAINT_TILE,
});

/** 겐지로: 금빛 조준 장치와 슬라이드, 빗금이 든 흰 몸체 */
export const buildGenjirohParts = () => buildYukimuraParts({
  module: 'gold', trim: 'brass', slide: 'gold', frame: 'white', ledge: 'white', block: 'black', magazine: 'bronze', selector: 'black', cap: 'brass',
  screws: 'brass', lamp: 'steel', lampBody: 'white', print: false,
});

export async function writeYukimura(outputPath) {
  const { decal, ...surfaces } = await buildYukimuraTextures();
  await writeModel(outputPath, 'yukimura', buildYukimuraParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/yukimura.glb');
  await writeYukimura(output);
  const { size } = await stat(output);
  console.log(`models/yukimura.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
