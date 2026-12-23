// 아라사카 센코 LX 모델 만들기: 도형을 조립해 models/senko-lx.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:senko 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bend, stroke } from './make-shigure.mjs';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildSenkoTextures, MONOGRAM_TILE } from './senko-textures.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
export const SCALE = 100;
const X = (px) => (px - 192) / SCALE;
const Y = (py) => (100 - py) / SCALE;
const BORE = 41; // 총열 중심의 높이(화소)
export const REAR_HALF = 0.148; // 가죽을 두른 뒤쪽 몸체와 손잡이
const CORE_HALF = 0.138; // 옻칠한 몸체의 우묵한 곳
export const BAND_HALF = 0.162; // 그 위로 도드라진 ㄱ 자 띠
const HEAD_HALF = 0.145; // 총구 쪽 머리
const FRAME_HALF = 0.092; // 방아쇠 틀
export const FORE_HALF = 0.138; // 앞손잡이
const ROD_HALF = 0.05;
export const CAP_HALF = 0.142; // 손잡이 밑동
export const BARREL_Y = Y(BORE);

export const shapes = createShapes(X, Y);
const { slab, screw, rail, pipe, plug } = shapes;
const sides = (make) => both((side) => make(side)).flat();

/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
export const plate = (outline, z, thickness = 0.02, bevel = 0.004) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);

/** 화소 범위의 네 꼭짓점 */
export const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];

/** 손잡이를 따라 비스듬히 내려가는 선. shift 는 높이 35 에서의 가로 위치 */
const slant = (shift, top, bottom) => [top, bottom].map((py) => [shift - 0.415 * (py - 35), py]);

/** 가죽을 두른 뒤쪽 몸체와 손잡이. 앞쪽은 옻칠한 몸체 밑으로 들어간다 */
const buildRear = () => [
  slab([
    [59, 22], [170, 22], [124, 138.5], [97.5, 128.6], [96, 126], [104.6, 104], [112.4, 86], [118, 72.4], [119.4, 67],
    [118, 62.4], [114.4, 58], [109, 55.6], [103, 55], [59, 55.6],
  ], REAR_HALF, 0.045),
  // 뒤판 쪽으로 벌어지는 아래 턱
  slab([[59, 50], [72, 50], [69, 55.8], [66, 57.4], [63.4, 60], [59, 60]], REAR_HALF - 0.012, 0.014),
];

/** 뒤판 */
const buildButt = () => [slab([[55.8, 26], [57, 23], [60.4, 23], [60.4, 58], [57, 58], [55.8, 55]], REAR_HALF - 0.004, 0.012)];
const buildButtEnds = () => [
  slab([[55, 28.6], [55, 23], [56.4, 21], [60.8, 21], [60.8, 28.6]], REAR_HALF + 0.004, 0.012),
  slab([[55, 51], [60.8, 51], [60.8, 60.6], [56.6, 60.6], [55, 58]], REAR_HALF + 0.004, 0.012),
];

/** 옻칠한 몸체: 긴 윗몸과 비스듬한 다리가 한 덩어리다 */
const buildBody = () => [
  slab([
    [165, 24], [316, 24], [316.6, 59.6], [180, 59.6], [177, 61.6], [163.6, 92.6], [160.4, 96.6], [142.8, 137], [142.6, 140.6],
    [146, 146], [142, 152], [131, 147.4], [118.4, 140],
  ], CORE_HALF, 0.022),
  // 도드라진 띠
  slab([
    [164.6, 23], [304, 23], [317, 36.6], [317, 51.4], [175, 51.4], [171, 52.4], [168.4, 55], [133, 141.6], [118, 136.6],
  ], BAND_HALF, 0.03),
];

/** 띠 안에서 한 겹 더 올라온 넓은 면 */
const buildPanel = () => [
  ...plate([[171.6, 36], [299.6, 36], [311.6, 47.4], [311.6, 50], [174.6, 50], [169.6, 51.4], [166.6, 54], [133.6, 135], [129.8, 134]], BAND_HALF + 0.007, 0.024, 0.006),
];

/** 띠의 가장자리를 따라 난 골 */
const buildGrooves = () => [
  ...[160.8, 165.2, 169.4].flatMap((shift) => plate(stroke(slant(shift, 28.2, 136), 1.3), BAND_HALF + 0.0015, 0.012, 0.001)),
  ...plate(stroke([[170.6, 33.6], [300.6, 33.6], [314, 46.4], [314, 50.6]], 1.2), BAND_HALF + 0.0015, 0.012, 0.001),
  ...plate(stroke([[302, 29], [316.2, 42.6]], 1.1), BAND_HALF + 0.0015, 0.012, 0.001),
];

/** 윗몸과 앞손잡이 사이의 틈 */
const buildSeam = () => [
  slab(rect(222, 58.6, 316, 62.4), 0.1, 0.004),
];

/** 골 사이로 도드라진 줄 */
const buildRidges = () => [
  ...[163, 167.3].flatMap((shift) => plate(stroke(slant(shift, 28.4, 135.6), 1.6), BAND_HALF + 0.006, 0.02, 0.004)),
  ...plate(stroke([[172, 35.3], [300, 35.3], [312.4, 47], [312.4, 50.2]], 0.7), BAND_HALF + 0.009, 0.02, 0.002),
];

/** 어두운 은빛 모서리 */
const buildEdge = () => [
  ...plate(rect(178.4, 57, 309, 58.4), CORE_HALF + 0.004, 0.02, 0.004),
  ...plate(rect(318.6, 56.8, 327.4, 57.7), HEAD_HALF + 0.002, 0.02, 0.002),
  // 받침대의 홈과 나사
  ...plate(rect(207.4, 162.8, 226, 163.7), ROD_HALF + 0.002, 0.012, 0.002),
];

/** 총구 쪽 머리: 앞뒤로 뚫려 있다 */
function buildHead() {
  const [h, r] = [HEAD_HALF, 6];
  const corner = (z, py, from) => Array.from({ length: 7 }, (_, i) => {
    const angle = from + (i / 6) * (Math.PI / 2);
    return [z + (r / SCALE) * Math.cos(angle), py - r * Math.sin(angle)];
  });
  const section = [
    ...corner(h - r / SCALE, 23.2 + r, 0), ...corner(r / SCALE - h, 23.2 + r, Math.PI / 2),
    ...corner(r / SCALE - h, 59.8 - r, Math.PI), ...corner(h - r / SCALE, 59.8 - r, 1.5 * Math.PI),
  ];
  return [rail(section, 303, 328.6, 0.01, [[BORE, 0.088]])];
}

/** 총구. 안쪽 관이 머리보다 조금 들어가 있다 */
const buildBarrel = () => [pipe(317, 326.6, 0.089, 0.056, BARREL_Y)];

/** 총구 둘레의 틈과 정면의 나사 자리 */
const buildHeadDark = () => [
  ...sides((side) => [[29, 0.1], [54, 0.1]].map(([py, z]) => {
    const g = new THREE.CylinderGeometry(0.011, 0.011, 0.012, 20);
    return g.rotateZ(Math.PI / 2).translate(X(328.4), Y(py), side * z);
  })),
  ...plate(stroke([[326.4, 26], [326.4, 57]], 0.8), HEAD_HALF + 0.0015, 0.012, 0.001),
];

/** 머리 옆의 붉은 띠. 윗몸 끝으로 가늘게 이어진다 */
const buildAccent = () => [
  ...plate(rect(309.6, 27.6, 325.6, 30), HEAD_HALF + 0.003, 0.02, 0.004),
  ...plate([[286, 26.7], [303, 26.2], [304.6, 28], [286, 27.3]], BAND_HALF + 0.002, 0.03, 0.001),
];

/** 등을 따라 놓인 얇은 판과 가늠자, 가늠쇠 */
const buildSights = () => [
  slab([[163, 23.4], [164, 21.2], [242, 21.2], [246, 23.4]], 0.05, 0.005),
  slab([[70, 22.6], [70, 19.6], [80, 19.6], [82, 18.8], [86.6, 18.8], [88, 20], [88, 22.6]], 0.042, 0.006),
  slab([[63.6, 22.6], [65, 18.6], [66.6, 17.8], [69.6, 17.8], [71, 20], [71, 22.6]], 0.05, 0.006),
  ...sides((side) => [slab([[66.4, 18.6], [67, 15.8], [69.8, 15.8], [70, 18.6]], 0.012, 0.004).translate(0, 0, side * 0.034)]),
  slab([[297, 23.8], [299, 21], [303, 20.2], [310.6, 20.2], [320, 21.6], [327, 23], [327.6, 23.8]], 0.046, 0.006),
  ...sides((side) => [slab([[311, 21.4], [312.6, 18.6], [314, 17.8], [317.4, 17.8], [319, 19], [320, 22]], 0.012, 0.004).translate(0, 0, side * 0.032)]),
  slab([[314.4, 21.6], [315, 18.4], [316.6, 18.4], [317.4, 21.6]], 0.007, 0.002),
];

/** 방아쇠 틀. 가운데가 옆으로 뚫려 있다 */
const buildFrame = () => [
  slab([[176, 58], [222, 58], [222, 84], [226, 86], [226, 92.4], [162, 92.4]], FRAME_HALF, 0.01, [
    smoothRect(177.4, 63.8, 209, 86.2, 2.2),
  ]),
  // 틀 앞쪽의 기둥
  ...plate([[212.4, 61], [221, 61], [217, 67.6], [215.8, 84], [213.6, 84], [213.4, 66]], FRAME_HALF + 0.006),
];

/** 모서리가 둥근 네모 윤곽 */
export function smoothRect(left, top, right, bottom, r) {
  return [[right - r, top + r, -90], [right - r, bottom - r, 0], [left + r, bottom - r, 90], [left + r, top + r, 180]]
    .flatMap(([cx, cy, from]) => Array.from({ length: 6 }, (_, i) => {
      const angle = ((from + i * 18) * Math.PI) / 180;
      return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
    }));
}

/** 방아쇠 틀과 앞손잡이 사이에 끼운 검은 덩어리 */
const buildCatch = () => [
  slab(rect(220, 59, 235, 91.6), FRAME_HALF - 0.01, 0.006),
  slab([[221.4, 63.6], [230, 63.6], [231, 65], [231, 80], [221.4, 80]], FRAME_HALF + 0.014, 0.01),
];

/** 앞손잡이의 둥글고 비스듬한 구멍 */
export const FORE_HOLE = smoothOutline([
  [270.4, 71.6], [264.6, 74], [260.6, 80], [260.8, 87], [264, 92], [282, 112.4], [288.6, 115.6], [295.4, 113.4], [299.6, 107.4], [299.6, 99.6], [296.4, 94], [277.4, 75],
], 96);

/** 가죽을 두른 앞손잡이 */
const buildFore = () => [
  slab([
    [233.6, 61], [317, 61], [318.8, 65], [318.8, 131.4], [304.6, 132.4], [302.6, 139.6], [297, 147], [289, 152], [225, 152],
    [224.6, 146], [219.4, 142], [219, 97], [221, 92.6], [233.6, 92.6],
  ], FORE_HALF, 0.034, [FORE_HOLE]),
  // 아래를 감아 도는 굵은 테
  slab([
    [225.6, 155.6], [288.6, 155.6], [297.6, 151], [304.4, 143.6], [307, 133], [316.8, 133], [316, 141.4], [312, 151], [305, 159.4], [297, 164.6], [288, 168], [278, 169.6], [225.6, 169.6],
  ], FORE_HALF - 0.004, 0.045),
];

/** 앞손잡이의 골 속과 단추 자리 */
const buildForeDark = () => [
  slab([[226.4, 148], [288, 148], [299, 140], [303, 128], [316, 128], [314, 142], [303, 157], [290, 160], [226.4, 160]], FORE_HALF - 0.04, 0.008),
  ...plate(rect(248.4, 150.2, 252, 153.8), FORE_HALF + 0.007, 0.012, 0.001),
];
const buildButton = () => plate([[243.6, 156.6], [245.4, 150], [248, 148], [254, 148], [256.6, 150], [258.2, 156.6]], FORE_HALF + 0.004, 0.04, 0.008);

/** 손잡이 밑동과 앞손잡이를 잇는 받침대 */
const ROD = [[132, 146], [142, 150.4], [154, 155.6], [166, 160.6], [175, 163], [184, 163.4], [204, 163.4], [229, 163.4]];
const buildRod = () => [slab(stroke(bend(ROD, 48), 9), ROD_HALF, 0.02)];

/** 고리가 달린 손잡이 밑동 */
const buildCap = () => [
  slab([
    [96.4, 131], [98.6, 131], [131, 145.6], [134, 148.4], [133.4, 152], [127.6, 163.4], [124.4, 169], [120, 173.4], [114.4, 175.4], [109, 174.6],
    [93.4, 167], [88.4, 162], [86.6, 156], [87.4, 151],
  ], CAP_HALF, 0.018, [
    smoothOutline([[96, 151.8], [101, 152.2], [110, 156], [118, 160], [120.8, 163.6], [119.6, 168], [116, 170.6], [111.4, 170.4], [96.6, 163.4], [92.6, 159.4], [92.4, 154.4]], 80),
  ]),
];

/** 밑동의 옆 모서리와 고리 위쪽 모서리 */
const buildCapEdge = () => [
  ...plate(stroke([[97, 134], [92, 145.4]], 0.8), CAP_HALF + 0.003, 0.02, 0.002),
  ...plate(stroke([[92.4, 146.2], [109.6, 153.4], [126.4, 161]], 1.4), CAP_HALF + 0.004, 0.02, 0.004),
];

/** 밑동과 가죽 사이의 틈 */
const buildCapSeam = () => [slab([[97, 127], [126, 138], [129, 147], [97.4, 133]], CAP_HALF - 0.02, 0.006)];

/** 밑동 위쪽의 은빛 모서리 */
const buildTrim = () => [
  ...plate(stroke([[98.4, 133], [114.4, 140], [130, 147]], 1.8), CAP_HALF + 0.004, 0.02, 0.005),
  ...plate(stroke([[99, 128.6], [115.4, 134.8]], 0.9), REAR_HALF - 0.002, 0.04, 0.003),
];

/** 은빛 모서리와 나사 */
const buildBright = () => [
  // 방아쇠 틀 아래의 밝은 테
  slab(rect(178.8, 86, 210.6, 88.6), FRAME_HALF + 0.005, 0.006),
  ...plate(stroke(bend([[175.8, 78], [175.8, 68], [177.4, 62.8], [181, 61.6], [190, 61.4], [209, 61.4]], 28), 0.7), FRAME_HALF + 0.003, 0.012, 0.002),
  ...plate(rect(218.8, 82, 225.2, 84.8), FRAME_HALF + 0.008),
  ...plate([[226.2, 81.8], [229.6, 81.8], [231, 84.8], [227, 84.8]], FRAME_HALF + 0.004, 0.03),
  // 받침대의 밝은 줄
  ...plate(rect(179, 160.4, 205.6, 162.2), ROD_HALF + 0.003, 0.012, 0.003),
  ...plate(rect(208.4, 160, 226, 162), ROD_HALF + 0.003, 0.012, 0.003),
  ...sides((side) => [screw(206.8, 165.4, side * (ROD_HALF - 0.004), 0.008)]),
];

const buildTrigger = () => [
  shapes.trigger([[183.6, 62, 9.6], [184.2, 68, 8.4], [183.8, 75, 7.8], [184, 81, 8.2], [185, 85.6, 8.6]], 0.056),
];

/**
 * 변형 모델은 바꿀 표면 이름과 덧붙일 부품만 넘긴다
 * @param {object} [options]
 * @param {string} [options.rear] 뒤쪽 몸체와 손잡이
 * @param {string} [options.fore] 앞손잡이 (생략하면 rear)
 * @param {string} [options.body] 윗몸과 다리, 받침대
 * @param {string} [options.head] 총구 쪽 머리 (생략하면 body)
 * @param {string} [options.cap] 손잡이 밑동 (생략하면 body)
 * @param {string} [options.frame] 방아쇠 틀
 * @param {string} [options.accent] 머리 옆의 색 띠
 * @param {string} [options.butt] 뒤판의 위아래 끝
 * @param {string} [options.edge] 어두운 은빛 모서리
 * @param {string} [options.barrel] 총구 안쪽 관 (생략하면 edge)
 * @param {string} [options.trigger] 방아쇠 (생략하면 edge)
 * @param {string} [options.bright] 밝은 은빛 모서리
 * @param {string} [options.dark] 검은 부품
 * @param {string[]} [options.omit] 빼고 만들 부품 이름. 다른 모양으로 갈아 끼울 때 쓴다
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildSenkoParts({
  rear = 'leather', fore = rear, body = 'lacquer', head = body, cap = body, frame = 'frame', accent = 'red', butt = 'edge',
  edge = 'edge', trigger = edge, barrel = edge, bright = 'bright', dark = 'dark', omit = [], extra = [],
} = {}) {
  const leatherTile = MONOGRAM_TILE / SCALE; // 무늬가 그림과 같은 크기로 찍힌다
  const parts = [
    ['rear', rear, buildRear(), leatherTile],
    ['fore', fore, buildFore(), leatherTile],
    ['butt', dark, buildButt(), 0.6],
    ['butt-ends', butt, buildButtEnds(), 0.6],
    ['body', body, buildBody(), 1],
    ['panel', body, buildPanel(), 1],
    ['grooves', dark, buildGrooves(), 0.6],
    ['ridges', edge, buildRidges(), 0.6],
    ['seam', dark, buildSeam(), 0.6],
    ['edge', edge, buildEdge(), 0.6],
    ['head', head, buildHead(), 1],
    ['head-dark', dark, buildHeadDark(), 0.6],
    ['barrel', barrel, buildBarrel(), 0.6],
    ['accent', accent, buildAccent(), 0.6],
    ['sights', frame, buildSights(), 0.6],
    ['frame', frame, buildFrame(), 1],
    ['catch', dark, buildCatch(), 0.6],
    ['fore-dark', dark, buildForeDark(), 0.6],
    ['button', frame, buildButton(), 0.6],
    ['rod', body, buildRod(), 1],
    ['cap', cap, buildCap(), 1],
    ['cap-edge', edge, buildCapEdge(), 0.6],
    ['cap-seam', dark, buildCapSeam(), 0.6],
    ['trim', bright, buildTrim(), 0.4],
    ['bright', bright, buildBright(), 0.4],
    ['trigger', trigger, buildTrigger(), 0.4],
    ...extra,
  ].filter(([name]) => !omit.includes(name)).map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.2, strength: 1.7 });
  parts.push({ name: 'void', geometry: finish(plug(318, 0.057, BARREL_Y), 1), material: { surface: 'void' } });
  return parts;
}

export async function writeSenko(outputPath) {
  await writeModel(outputPath, 'senko-lx', buildSenkoParts(), await buildSenkoTextures());
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/senko-lx.glb');
  await writeSenko(output);
  const { size } = await stat(output);
  console.log(`models/senko-lx.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
