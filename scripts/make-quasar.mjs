// DR-12 퀘이사 모델 만들기: 도형을 조립해 models/quasar.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:quasar 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, onSides, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildQuasarTextures, DECALS } from './quasar-textures.mjs';

// 원본 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 90화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
export const SCALE = 90;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (90 - py) / SCALE;
const BARREL_PX = 40; // 총열 축의 높이
export const BARREL_Y = Y(BARREL_PX);
const BORE = 0.118;
export const SLIDE_HALF = 0.165;
const RAIL_HALF = 0.128;
const FRAME_HALF = 0.122;
const COVER_HALF = 0.2;
const HOOD_HALF = 0.305;
const GRIP_HALF = 0.185;
export const MAG_HALF = 0.17;

const { slab, screw, box, rail, ring, place, pipe, plug, tube, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const mirrored = (half) => [...half, ...half.toReversed().map(([z, py]) => [-z, py])];

/** 찍은 점을 지나는 매끄러운 선. 끝과 끝은 잇지 않는다 */
const flow = (points, count = 30) => new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  .getSpacedPoints(count).map(({ x, y }) => [x, y]);

/** 총구가 열린 긴 총열 덮개. 위쪽 모서리를 비스듬히 깎았다 */
const buildSlide = () => [
  rail(mirrored([[0.07, 21.5], [0.105, 22.6], [0.156, 29.6], [SLIDE_HALF, 31], [SLIDE_HALF, 50.4], [RAIL_HALF, 52.6]]), 59, 334, 0.008, [[BARREL_PX, BORE]]),
];

/** 덮개 아래로 이어진 어두운 레일과 덮개를 문 죔쇠 네 쌍, 옆으로 난 틈 */
const buildDark = () => [
  box(59, 51, 333.4, 60, RAIL_HALF, 0.006),
  ...[[216, 227], [302, 313]].flatMap(([left, right]) => [
    ...[[23.2, 25.1], [25.7, 27.4], [28, 29.8]].map(([top, bottom]) => {
      const at = (py) => 0.105 + ((py - 22.6) / 7) * 0.051 + 0.007;
      return rail(mirrored([[at(top), top], [at(bottom), bottom]]), left + (bottom - 25) * 0.3, right - (bottom - 25) * 0.3, 0.002);
    }),
    slab([[left, 59.5], [left, 54], [left + 3, 51.4], [right - 3, 51.4], [right, 54], [right, 59.5]], SLIDE_HALF - 0.004, 0.006),
  ]),
  box(60, 49, 75, 59, 0.186, 0.008),
  // 몸체 옆면의 움푹한 칸
  ...[[242.5, 280.5], [286.5, 310.5], [316.5, 327.5]].map(([left, right]) => box(left, 60.5, right, 69.5, FRAME_HALF + 0.002, 0.002)),
  box(274, 73, 311, 80, FRAME_HALF + 0.005, 0.004),
  box(317, 74, 330, 75.6, FRAME_HALF + 0.003, 0.002),
  slab([[168.5, 147], [193.5, 153.6], [191.8, 163], [167, 157.6]], 0.142, 0.004),
  // 손잡이를 잇는 다리와 탄창을 무는 집게
  slab([[119, 94], [120, 90], [124, 88], [134, 93.5], [139, 92.5], [139.5, 97], [124, 110], [118, 107]], 0.2, 0.014),
  // 윗면의 가늠자와 가늠쇠
  box(63, 19.8, 108, 22.5, 0.05, 0.004),
  ...sides((side) => [slab([[73, 23], [73, 18], [76, 16], [84, 16], [94, 19.5], [99, 23]], 0.022, 0.005).translate(0, 0, side * 0.045)]),
  box(305, 19.8, 333, 22.5, 0.04, 0.004),
  slab([[322, 22], [326, 18], [332, 18], [332, 22]], 0.016, 0.004),
  ...sides((side) => [screw(133, 40.5, side * COVER_HALF, 0.05), screw(266, 77, side * FRAME_HALF, 0.034)]),
];

/** 손가락이 들어가는 방아쇠울 안쪽 */
const GUARD = smoothOutline([[251, 100], [251.2, 93], [255, 87], [262, 83.4], [275, 83], [286, 83.3], [291, 86], [296, 90], [302, 91.3], [308, 89.5], [313, 86.6],
  [318, 86.4], [321.3, 90], [321.3, 99], [317, 105], [311, 110], [300, 112], [290, 113], [281, 111.6], [274, 110.6], [262, 110.4], [255, 107.4]], 56);

/** 덮개 아래 긴 몸체와 방아쇠울 */
const buildFrame = () => [
  slab([[126, 54.5], [131.5, 54.5], [131.5, 59], [154, 59], [154, 54.5], [159.5, 54.5], [159.5, 59], [333.5, 59], [334, 103], [320, 117], [305, 117],
    ...flow([[298, 119], [290, 119.5], [282, 118], [276, 116.6], [262, 116.6], [253, 113], [247.5, 106], [246, 96], [243, 86], [238, 77.5], [231, 70], [222, 65.6], [212, 64]], 22),
    [129, 64], [126, 61]], FRAME_HALF, 0.012, [GUARD]),
  // 옆면의 가로 띠와 세로 살
  box(237, 69.4, 332, 72.2, FRAME_HALF + 0.016, 0.006),
  ...[[237, 242], [281, 286], [311, 316], [328, 333]].map(([left, right]) => box(left, 59.6, right, 71, FRAME_HALF + 0.016, 0.006)),
  slab(smoothOutline([[243, 65], [245.5, 61], [255, 60], [264, 61], [266.5, 65], [264, 69.6], [255, 70.6], [245.5, 69.6]]), FRAME_HALF + 0.032, 0.01),
  // 총 뒤판. 나사 머리가 들어갈 자리가 패어 있다
  slab([[60, 21.6], [55, 24.4], [51.6, 30], [51, 37.4], [57, 37.4], [57, 46], [51, 46], [51, 65], [57, 65], [57, 72], [60, 79]], 0.15, 0.012),
];

/** 원반 탄창 위를 덮는 각진 덮개. 위에서 보면 원반을 따라 옆으로 불거져 있다 */
function buildHood() {
  const plan = mirrored([[0.19, 59], [HOOD_HALF, 70], [HOOD_HALF, 116], [COVER_HALF - 0.004, 126]]);
  const bevel = 0.014;
  const shape = new THREE.Shape(plan.map(([z, px]) => new THREE.Vector2(X(px), z)));
  const hood = new THREE.ExtrudeGeometry(shape, { depth: Y(33) - Y(49) - 2 * bevel, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 3 });
  hood.rotateX(-Math.PI / 2);
  hood.translate(0, Y(49) + bevel, 0);
  return [
    hood,
    ...onSides((half) => slab([[59, 31.5], [145, 31.5], [151, 38], [151, 43.5], [145, 49.6], [59, 49.6]], half + 0.012, 0.012), COVER_HALF - 0.012),
  ];
}

// 원반 탄창은 앞이 들리게 43도 기울었다. 세로축으로 돌려 깎은 뒤 눕힌다
const TILT = (43 * Math.PI) / 180;
const DRUM_SQUASH = 0.8; // 옆으로 너무 불거지지 않게 눌러 둔다

/** 원반 자리로 옮긴다. 덮개 속에 들어간 윗부분은 덮개 밖으로 나오지 않게 눌러 둔다 */
function seat(geometry) {
  geometry.scale(1, 1, DRUM_SQUASH);
  geometry.rotateZ(-TILT);
  geometry.translate(X(100.4), Y(71.6), 0);
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setY(i, Math.min(p.getY(i), Y(42)));
  return geometry;
}
/** [반지름, 축을 따라 잰 높이] (화소) 목록을 돌려 깎은 원반 */
const disc = (points) => seat(new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r / SCALE, h / SCALE)), 72));

/** 여러 겹으로 쌓인 원반 탄창 */
const buildDrum = () => [
  disc([[0, 0.5], [33.5, 0.5], [35.6, 2], [36.4, 6.6], [35.7, 7.2], [35.7, 7.8], [36.6, 8.4], [36, 12.5], [34.4, 14.8], [31, 14.8]]),
  disc([[31, 16.6], [34.6, 16.6], [35.8, 17.6], [35.8, 19.4], [33.6, 22.2], [28, 24.6], [21, 25.6], [0, 25.6]]),
];
/** 원반 사이의 어두운 홈과 아래 테, 테를 가르는 이음매 */
const buildDrumGaps = () => [
  disc([[30, 14.6], [32.4, 14.6], [32.4, 16.8], [30, 16.8]]),
  disc([[0, -5], [30, -5], [32.6, -3.6], [33, 0.6], [0, 0.6]]),
  ...Array.from({ length: 12 }, (_, k) => seat(new THREE.BoxGeometry(1.2 / SCALE, 6 / SCALE, 1.6 / SCALE)
    .translate(0, 4 / SCALE, 35.7 / SCALE).rotateY(((k + 0.5) * Math.PI) / 6))),
];

/** 원반을 받치는 뒤쪽 받침과 비스듬한 쐐기 */
const buildCradle = () => [
  slab([[59.5, 58.6], [77, 58.6], [95, 79.6], [59.5, 79.6]], 0.19, 0.012),
  slab([[57, 79.4], [96, 79.4], [121.5, 96], [123, 101], [119.5, 107], [88, 107], [77.5, 98]], 0.225, 0.03),
  slab([[77.5, 58.6], [82, 58.6], [120, 94], [120, 98], [97, 81]], 0.215, 0.008),
];

/** 손잡이로 이어지는 다리와 그 끝의 발 */
const buildStrut = () => [
  slab([[137, 97], [139.5, 98], [142, 104], [165, 131.6], [168.5, 133.4], [171.5, 132.4], [182.5, 136.5], [198, 152.6], [195.4, 164], [192, 167], [170, 160.4], [163, 157], [118, 110], [126, 102]], 0.13, 0.018),
  // 발에 난 세로 살
  ...Array.from({ length: 7 }, (_, k) => {
    const [px, py] = [170.8 + k * 3.2, 152.2 + k * 0.86];
    return slab([[px, py - 4], [px + 1.5, py - 3.6], [px + 0.7, py + 4.6], [px - 0.8, py + 4.2]], 0.147, 0.003);
  }),
];

/** 비스듬히 달린 전지 상자의 겉틀 */
const buildMagFrame = () => [
  slab([[78, 105], [120, 105], [120, 112], [97.6, 131.4], [94.4, 131.4], [78, 114]], 0.156, 0.016),
  slab([[96, 132.4], [118, 110.6], [160, 153.4], [137, 174.4], [131, 175.4], [128.6, 172.6]], 0.145, 0.014),
  slab([[75, 101.6], [79, 98.6], [84, 103], [80, 107]], 0.08, 0.008),
  // 겉틀에 도드라진 꺾쇠
  ...onSides((half) => slab([[84.6, 114], [95.4, 125], [112, 110.8], [110.8, 109.6], [95.4, 122.6], [86, 112.8]], half, 0.004), 0.168),
];
const buildMag = () => [slab([[100.4, 131], [117, 115.4], [151, 152.8], [131.4, 171.6]], MAG_HALF, 0.02)];

/** 손잡이 옆모습 */
const GRIP = [
  ...flow([[187, 63], [193, 66.6], [198, 73], [199.6, 80], [198, 87], [192, 94], [184.6, 102], [178, 111], [173, 122], [170.4, 129.6]], 26),
  [171.4, 132], [182.5, 136], [198.4, 152.4], [195.8, 165],
  ...flow([[197.4, 167], [204, 168.8], [212, 169.6], [215.4, 167.6], [218, 160], [224, 141], [229, 123], [233.4, 111.4], [237, 107.6]], 22),
  [246.4, 107], [248, 100], [244, 84], [236, 72], [222, 61], [187, 61],
];

const GRIP_EDGES = GRIP.map((point, i) =>
  new THREE.Line3(...[point, GRIP[(i + 1) % GRIP.length]].map(([px, py]) => new THREE.Vector3(X(px), Y(py), 0))));

/** 손잡이 옆면이 이 자리에서 튀어나온 정도. 윤곽에 가까울수록 얇아 손에 쥐는 물건처럼 둥글다 */
export function gripSurface(x, y) {
  const here = new THREE.Vector3(x, y, 0);
  const near = new THREE.Vector3();
  const gap = Math.min(...GRIP_EDGES.map((edge) => edge.closestPointToPoint(here, true, near).distanceTo(here)));
  return GRIP_HALF * (0.4 + 0.6 * Math.sqrt(1 - (1 - Math.min(1, gap / 0.2)) ** 2));
}

function buildGrip() {
  const g = new TessellateModifier(0.06, 7).modify(slab(GRIP, GRIP_HALF, 0.03));
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const limit = gripSurface(p.getX(i), p.getY(i));
    p.setZ(i, THREE.MathUtils.clamp(p.getZ(i), -limit, limit));
  }
  return [g];
}

const GRIP_TILE = 0.13;

/** 손잡이 옆면의 법선과 질감 좌표를 곡면에서 바로 구한다. 가느다란 삼각형에서 생기는 얼룩을 없앤다 */
function smoothGrip(geometry) {
  const p = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  const step = 0.004;
  const n = new THREE.Vector3();
  const onSurface = Array.from({ length: p.count }, (_, i) => Math.abs(p.getZ(i)) > gripSurface(p.getX(i), p.getY(i)) - 0.001);
  for (let i = 0; i < p.count; i += 1) {
    if (!onSurface[i]) continue;
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const first = i - (i % 3); // 이 삼각형의 첫 꼭짓점
    if (onSurface[first] && onSurface[first + 1] && onSurface[first + 2]) uv.setXY(i, x / GRIP_TILE, -y / GRIP_TILE);
    n.set(
      (gripSurface(x - step, y) - gripSurface(x + step, y)) / (2 * step),
      (gripSurface(x, y - step) - gripSurface(x, y + step)) / (2 * step),
      Math.sign(z),
    ).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
}

/** 은빛 작은 부품: 덮개의 밝은 줄, 나사 고리, 뒤판 나사, 이름표 */
const buildSteel = () => [
  ...onSides((half) => box(74, 46.2, 115, 47.6, half, 0.003), HOOD_HALF + 0.003),
  ...sides((side) => [
    ring(133, 40.5, side * (COVER_HALF + 0.008), 0.043, 0.009),
    ...[[40.6, 0.038], [68.4, 0.034]].map(([py, r]) => tube([[50.6, 0], [50.6, r - 0.006], [51.4, r], [58, r], [58, 0]], Y(py), side * 0.085)),
  ]),
  slab([[275, 74.2], [297.6, 74.2], [292.6, 78.4], [277, 78.4]], FRAME_HALF + 0.012, 0.003),
  ...onSides((half) => box(300, 81.6, 305, 84.6, half, 0.003), FRAME_HALF + 0.004),
  ...[[216.5, 226.5], [302.5, 312.5]].map(([left, right]) => box(left, 56, right, 57.6, SLIDE_HALF, 0.003)),
];

/** 총구 안쪽: 총알을 밀어내는 네 축 */
const buildRods = () => [45, 135, 225, 315].map((degree) => {
  const g = new THREE.BoxGeometry(X(329) - X(236), 0.062, 0.034);
  g.translate((X(329) + X(236)) / 2, 0.082, 0);
  g.rotateX((degree * Math.PI) / 180);
  return g.translate(0, BARREL_Y, 0);
});

export const DEFAULT_DECALS = [
  ['label', 26.4 / SCALE, 8.94 / SCALE, 126.5, 148.6, MAG_HALF + 0.002, 0.812],
  ['maker', 0.2, 0.039, 173, 46.6, SLIDE_HALF + 0.002],
  ['logo', 0.15, 0.15, 197, 37, SLIDE_HALF + 0.002],
  ['plate', 0.18, 0.026, 285, 76.3, FRAME_HALF + 0.014],
  ['mode', 0.09, 0.02, 251, 74.4, FRAME_HALF + 0.002],
  ['line', 0.012, 0.062, 255.4, 64, FRAME_HALF + 0.034],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.slide] 총열 덮개
 * @param {string} [options.frame] 몸체와 방아쇠울
 * @param {string} [options.hood] 탄창을 덮는 각진 덮개
 * @param {string} [options.cradle] 탄창 받침
 * @param {string} [options.strut] 손잡이로 이어지는 다리
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.drum] 원반 탄창
 * @param {string} [options.mag] 전지 상자
 * @param {string} [options.rods] 총구 안쪽의 네 축
 * @param {string} [options.steel] 은빛 작은 부품
 * @param {string} [options.dark] 레일, 가늠자, 틈
 * @param {string} [options.trigger] 방아쇠
 * @param {string} [options.root] 방아쇠가 달린 받침
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildQuasarParts({
  slide = 'slide', frame = 'frame', hood = frame, cradle = frame, strut = frame, grip = 'rubber', drum = 'drum', mag = 'mag', rods = 'copper',
  steel = 'steel', dark = 'dark', trigger: blade = 'red', root = 'brass', decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['slide', slide, buildSlide(), 0.8],
    ['frame', frame, buildFrame(), 0.4],
    ['hood', hood, buildHood(), 0.4],
    ['cradle', cradle, buildCradle(), 0.4],
    ['strut', strut, buildStrut(), 0.4],
    ['grip', grip, buildGrip(), GRIP_TILE],
    ['drum', drum, buildDrum(), 0.6],
    ['drum-gaps', dark, buildDrumGaps(), 0.16],
    ['mag-frame', dark, buildMagFrame(), 0.16],
    ['mag', mag, buildMag(), 0.4],
    ['barrel', dark, [pipe(284, 330, BORE - 0.001, 0.094, BARREL_Y)], 0.3],
    ['rods', rods, buildRods(), 0.3],
    ['steel', steel, buildSteel(), 0.3],
    ['dark', dark, buildDark(), 0.16],
    ['trigger', blade, [trigger([[268, 82, 9], [266.6, 89, 6.4], [265.8, 96, 5], [267.6, 102.6, 4.2], [271.4, 106.8, 3.2], [276, 109, 2]], 0.056)], 0.4],
    ['trigger-root', root, [slab([[256, 82], [272.6, 82], [271.4, 86.6], [268, 88.6], [262, 87.6], [256.6, 85.4]], 0.05, 0.008)], 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  smoothGrip(parts.find(({ name }) => name === 'grip').geometry);
  shade(parts.map((part) => part.geometry));

  parts.push({
    name: 'void', geometry: finish(plug(285, BORE - 0.002, BARREL_Y), 1), material: { surface: 'void' },
  });
  parts.push({
    name: 'decals', geometry: mergeGeometries(decals.flatMap((plate) => place(sheet, ...plate)).map((g) => g.toNonIndexed())), material: { surface: 'decal' },
  });
  return parts;
}

export async function writeQuasar(outputPath) {
  const { decal, ...surfaces } = await buildQuasarTextures();
  await writeModel(outputPath, 'quasar', buildQuasarParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/quasar.glb');
  await writeQuasar(output);
  const { size } = await stat(output);
  console.log(`models/quasar.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
