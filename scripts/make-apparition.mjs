// 애퍼리션 모델 만들기: 도형을 조립해 models/apparition.glb 로 내보낸다
// 켄신을 개조한 총이라, 켄신이나 다른 변형도 buildApparitionParts 의 옵션으로 만들 수 있게 했다.
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:apparition 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildApparitionTextures, DECALS } from './apparition-textures.mjs';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 원본 그림(384x192)의 화소 위치를 그대로 쓰고, 83화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 83;
const X = (px) => (px - 192) / SCALE;
const Y = (py) => (96 - py) / SCALE;
const HALF = 0.18; // 슬라이드와 몸체의 절반 두께
const GRIP_HALF = 0.17;
const FRONT = 328; // 총구 쪽 끝
const BARREL_PX = 41.2; // 총열 높이(화소 y)
const BARREL_Y = Y(BARREL_PX);
const BARREL = 0.09;
const BORE = 0.055;

const { slab, screw, box, rail, ring, place, pipe, plug, trigger } = createShapes(X, Y);

/** 뒤쪽 끝을 위로 갈수록 앞으로 눕힌다 */
function leanBack(geometry) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    if (p.getX(i) < X(150)) p.setX(i, p.getX(i) + ((p.getY(i) - Y(43)) / (Y(19.5) - Y(43))) * (12.5 / SCALE));
  }
  return geometry;
}

/**
 * 옆면 아래를 안쪽으로 비스듬히 깎은 면. edge 와 hem 은 뒤에서 앞으로 짝지은 점(화소)
 * @param {number[][]} edge 깎이기 시작하는 선
 * @param {number[][]} hem 깎임이 끝나는 선
 */
function skirt(edge, hem, topHalf, hemHalf) {
  const loops = edge.map(([ex, ey], i) => {
    const [hx, hy] = hem[i];
    return [[ex, ey, topHalf], [hx, hy, hemHalf], [hx, hy, -hemHalf], [ex, ey, -topHalf]].map(([px, py, z]) => [X(px), Y(py), z]);
  });
  const position = [];
  const quad = (a, b, c, d) => position.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let s = 0; s + 1 < loops.length; s += 1) {
    const [a, b] = [loops[s], loops[s + 1]];
    a.forEach((_, i) => quad(a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]));
  }
  quad(...[...loops[0]].reverse());
  quad(...loops.at(-1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  return g;
}

/** 어깨를 깎은 슬라이드. 뒤쪽 끝이 비스듬하다 */
const buildSlide = () => [
  leanBack(rail([[-HALF, 43], [HALF, 43], [HALF, 22.6], [HALF - 0.05, 19.5], [-HALF + 0.05, 19.5], [-HALF, 22.6]], 91, 295.4, 0.006)),
];

/** 총구를 감싼 앞 덮개와 가늠쇠 */
function buildNose() {
  const wide = HALF + 0.004;
  const section = (bottom) => [
    [-wide, bottom], [wide, bottom], [wide, 27.5], [wide - 0.045, 23.5], [wide - 0.075, 19.3], [-wide + 0.075, 19.3], [-wide + 0.045, 23.5], [-wide, 27.5],
  ];
  return [
    rail(section(43), 295.6, 305, 0.006),
    rail(section(50.8), 304, 324, 0.01, [[BARREL_PX, BARREL + 0.004]]),
    slab([[305, 20], [306, 17.4], [308.4, 17.4], [309, 20]], 0.045, 0.004),
    slab([[309.6, 20], [311, 17], [312.5, 16.3], [315, 16.6], [317.5, 18.6], [318, 20]], 0.034, 0.005),
  ];
}

const TRIGGER_HOLE = smoothOutline([
  [147, 65], [165, 65], [169.5, 67.5], [171, 72], [171, 82], [168.5, 86], [164.5, 87.6], [147.5, 87.6], [143, 85], [140.8, 80.5], [140.5, 72], [142.5, 66.8],
], 60);

/** 붉은 몸체: 손등 받침부터 총구 아래까지. 아래쪽은 비스듬히 안으로 들어간다 */
function buildFrame() {
  return [
    slab([
      [62.6, 53], [64, 49], [66.5, 46], [304.4, 46], [304.4, 51], [324, 51], [324.8, 58], [324.6, 68], [236, 68], [230, 70], [222, 78], [214, 80],
      [176, 80], [176, 72], [173, 66.5], [168, 64], [146, 63.4], [139, 63], [128, 59], [110, 56.5], [90, 55.5],
    ], HALF, 0.01),
    skirt(
      [[62.8, 52.8], [90, 55], [110, 56], [128, 58.6], [140, 63]],
      [[63, 58], [79, 61], [84, 67], [120, 67.5], [141, 70]], HALF - 0.002, 0.128,
    ),
    skirt(
      [[174, 79.6], [214, 79.6], [222, 77.6], [230, 69.6], [236, 67.6], [324.4, 67.6]],
      [[174, 87], [213, 87], [223, 86], [231, 78.5], [238, 76.2], [324, 76.2]], HALF - 0.002, HALF - 0.055,
    ),
    // 방아쇠 앞의 탄창 자리
    slab([[158, 95.6], [172, 84], [226, 84], [219, 93], [211, 101], [207.5, 102.6], [165.5, 102.6], [162, 101]], HALF - 0.05, 0.02),
    // 손잡이와 방아쇠 사이의 기둥
    slab([[116, 62], [139, 62], [138.6, 80], [139.2, 86], [141, 91], [142, 95], [134, 94.5], [128, 89], [122, 74]], 0.138, 0.016),
    slab([[124, 61], [180, 61], [180, 98], [161, 98], [158, 95.6], [143, 95], [130, 93.5], [125, 82]], 0.085, 0.012, [TRIGGER_HOLE]),
  ];
}

/** 손잡이 아래의 붉은 받침 */
const buildMagazine = () => [
  slab([
    [57, 148.5], [66, 150.3], [73, 149.8], [77, 147.4], [80, 143.8], [90, 146.8], [100, 149.8], [109.8, 150.8], [108.5, 156], [104.8, 159], [104.4, 163],
    [102, 170], [99.4, 174.5], [95, 176], [91, 175.5], [88.5, 173.3], [82, 174], [75, 171.6], [71.6, 168.8], [67, 169.8], [62, 167], [59.4, 163], [58, 157],
  ], GRIP_HALF - 0.006, 0.03),
  // 위쪽 가장자리의 테와 홈 아래의 턱
  slab([
    [57, 148.3], [66, 149.7], [73, 149.2], [77, 146.8], [80, 143.4], [90, 146.4], [100, 149.4], [110, 150.3], [109.6, 152], [100, 151.4],
    [90, 148.4], [80.6, 145.6], [78, 148.6], [73, 151.2], [66, 151.6], [57.4, 150.2],
  ], GRIP_HALF + 0.006, 0.006),
  slab([[80, 156.8], [104.6, 161.8], [104, 164], [80, 159.6]], GRIP_HALF + 0.004, 0.008),
];

const buildGrip = () => [
  slab([[82, 66.6], [116, 66.6], [120, 70.5], [121.5, 90], [82, 90]], GRIP_HALF - 0.024, 0.014),
  slab([
    [81, 84], [113, 84], [122, 87], [129, 92], [132, 97], [130, 103], [126.5, 106.8], [123.2, 109], [122, 113], [122.4, 118], [121, 122], [117, 125],
    [115, 128], [115, 133], [114, 138], [111, 146], [109.4, 151], [100, 150.5], [80, 146], [73, 151], [66, 151], [58, 149], [56.2, 145], [56.2, 139],
    [60, 127], [65, 116.5], [70, 106], [76, 94],
  ], GRIP_HALF, 0.05),
  // 손바닥이 닿는 뒤판
  slab([
    [80, 86], [83.6, 86.6], [82.4, 96], [83.4, 110], [83.4, 122], [81.6, 134], [79, 143], [76, 147], [72.6, 149], [66, 149.6], [58.4, 148], [56.6, 145],
    [56.6, 139], [60.4, 127], [65.4, 116.5], [70.4, 106], [76.4, 94],
  ], GRIP_HALF + 0.01, 0.042),
];

/** 슬라이드 뒤로 드러난 회색 속몸체와 총열 아래 장치 */
function buildSteel() {
  const chamfer = [
    [-0.13, 91], [-0.09, 97.2], [0.09, 97.2], [0.13, 91], [0.13, 82], [0.09, 76.5], [-0.09, 76.5], [-0.13, 82],
  ];
  return [
    slab([[62, 23.4], [112, 23.4], [112, 45], [66, 45], [62, 42]], 0.135, 0.012),
    slab([[245, 46.2], [304.2, 46.2], [304.2, 54.8], [302.6, 56.4], [247, 56.4], [245, 54.8]], HALF + 0.008, 0.006),
    rail(chamfer, 249, 324.6, 0.014, [[87, 0.07]]),
    ...both((side) => screw(195, 50.4, side * (HALF + 0.001), 0.046)),
    ...both((side) => screw(146, 58.6, side * (HALF - 0.002), 0.021)),
    slab([[178, 47.6], [180.6, 52], [175.4, 52]], HALF + 0.004, 0.002),
    pipe(300, 325, 0.069, 0.046, Y(87)),
  ];
}

/** 뒤쪽 끝의 꺾인 손잡이 홈, 가늠자, 틈과 구멍, 레버 */
function buildDark() {
  const chevron = (a) => slab([[a, 22.6], [a + 2.6, 22.6], [a + 9.6, 28.4], [a + 9.6, 38.8], [a + 3, 44], [a, 44], [a + 7, 38], [a + 7, 29.2]], 0.158, 0.008);
  return [
    slab([[56, 25.4], [58.2, 23], [62, 23], [62, 42.4], [58.4, 41.8], [56, 39.6]], 0.15, 0.016),
    ...[57.6, 64.2, 70.8].map(chevron),
    box(84, 36, 95, 39, 0.139, 0.003),
    // 가늠자: 가운데가 파여 있다
    box(103.4, 18, 120.4, 20.4, 0.085, 0.004),
    ...both((side) => box(103.6, 16.2, 120.2, 19, 0.027, 0.004).translate(0, 0, side * 0.054)),
    // 슬라이드와 몸체 사이의 틈
    box(93, 42.4, 304, 46.6, HALF - 0.012, 0.003),
    ...[[128, 38.4, 133, 46], [176, 42, 180, 48], [250, 38.6, 255, 46.4], [277, 38.2, 296, 43.2]]
      .map(([left, top, right, bottom]) => box(left, top, right, bottom, HALF + 0.003, 0.002)),
    slab([[154.6, 43.2], [156.4, 40.4], [170, 40], [186, 41], [195, 43.2]], HALF + 0.003, 0.002),
    // 옆면 단추가 앉은 자리
    slab([[95, 45.4], [113, 45.4], [112.4, 53], [111, 54.4], [97, 54.4], [95.6, 53]], HALF + 0.004, 0.003),
    slab([[211.4, 45.6], [230, 45.6], [229.4, 57], [227.6, 58.4], [213.6, 58.4], [212, 57]], HALF + 0.004, 0.003),
    // 방아쇠 앞 레버
    slab([[171.4, 71.6], [175, 70], [201.6, 70], [203, 72], [202.4, 80], [199, 84.6], [175, 84.6], [171.4, 82]], HALF + 0.004, 0.006),
    ...Array.from({ length: 11 }, (_, i) => box(175.2 + i * 1.9, 72, 176.5 + i * 1.9, 82.6, HALF + 0.014, 0.004)),
    // 총열 아래 장치의 뒷부분과 옆면의 오목한 자리
    slab([[225.6, 86], [232, 79.6], [238, 77], [250, 77], [250, 91.4], [226.4, 91.4]], 0.112, 0.014),
    slab([[229, 91], [250, 91], [250, 97.8], [229.6, 97.8]], 0.096, 0.01),
    slab(smoothOutline([[298, 83.2], [308, 83.2], [312, 87.4], [308, 91.6], [298, 91.6], [294, 87.4]], 28), 0.1325, 0.002),
    // 받침의 홈, 손잡이 나사의 바닥과 홈
    slab([[80.6, 151.4], [102.6, 156], [102.6, 160.6], [80.6, 156]], GRIP_HALF - 0.003, 0.002),
    ...GRIP_SCREWS.flatMap(([px, py]) => both((side) => screw(px, py, side * (GRIP_HALF - 0.004), 0.054))),
    trigger([[146, 62, 9], [147.4, 71, 6.4], [149.8, 79, 4.6], [153.4, 85, 2.4]], 0.056, [20, 18]),
  ];
}

const GRIP_SCREWS = [[91, 103.4, 0.6], [95, 128, -0.45]]; // 화소 x, 화소 y, 홈의 기울기

/** 은빛 선과 단추, 나사 */
function buildSilver() {
  const slanted = Array.from({ length: 4 }, (_, i) => {
    const [x, y] = [127.4 - i * 0.9, 53 + i * 2.2];
    return slab([[x, y], [x + 9.8, y + 3.2], [x + 9.5, y + 4.5], [x - 0.3, y + 1.3]], HALF + 0.012, 0.003);
  });
  return [
    box(118, 43, 304.2, 44.5, HALF + 0.001, 0.003),
    box(83, 34, 97, 36, 0.142, 0.004),
    box(104, 44.8, 112.6, 46, HALF + 0.012, 0.003),
    ...[47, 49, 51].map((top) => box(97, top, 111.4, top + 1.2, HALF + 0.012, 0.003)),
    ...[48.2, 50.4, 52.6, 54.8].map((top) => box(213, top, 228.4, top + 1.2, HALF + 0.012, 0.003)),
    ...slanted,
    slab([[198.6, 71.2], [202, 72.4], [201.6, 79], [198.6, 82.6]], HALF + 0.014, 0.006),
    slab([[219.6, 91], [224, 86.6], [232, 93.4], [232, 98.6], [227.6, 98]], 0.07, 0.01),
    ...GRIP_SCREWS.flatMap(([px, py, lean]) => both((side) => {
      const bar = box(-3.4, -0.6, 3.4, 0.6, 0.004, 0.002).translate(-X(0), -Y(0), 0).rotateZ(lean);
      return mergeGeometries([ring(px, py, side * (GRIP_HALF + 0.004), 0.049, 0.007).toNonIndexed(),
        bar.translate(X(px), Y(py), side * (GRIP_HALF + 0.008))]);
    })),
    pipe(304, FRONT, BARREL, BORE, BARREL_Y),
  ];
}

/** 변형 모델이 바꿀 수 있는 기본값 */
const APPARITION = {
  decals: [
    // 제조사 이름과 문양은 그림에 보이는 한쪽 면에만 새긴다
    ['maker', 0.65, 0.099, 231.6, 31.8, HALF + 0.002, 1],
    ['emblem', 0.16, 0.16, 267.6, 31, HALF + 0.002, 1],
    ['model', 0.44, 0.06, 120, 32.6, HALF + 0.002, 2],
    ['panel', 0.46, 0.07, 275, 51.4, HALF + 0.01, 2],
  ],
};

/**
 * @param {object} options
 * @param {string} [options.slide] 슬라이드
 * @param {string} [options.nose] 총구를 감싼 앞 덮개
 * @param {string} [options.frame] 몸체와 방아쇠울
 * @param {string} [options.magazine] 손잡이 아래 받침
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.steel] 뒤쪽 속몸체와 총열 아래 장치
 * @param {string} [options.accent] 은빛 선과 단추, 총열
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, ...number[]][]} [options.decals] 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 새길 면의 수(1 이면 한쪽만)]
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildApparitionParts({
  slide = 'slide', nose = 'gloss', frame = 'frame', magazine = frame, grip = 'grip', steel = 'steel', accent = 'silver',
  sheet = DECALS, decals = APPARITION.decals, extra = [],
} = {}) {
  const parts = [
    ['slide', slide, buildSlide(), 1],
    ['nose', nose, buildNose(), 1],
    ['frame', frame, buildFrame(), 0.8],
    ['magazine', magazine, buildMagazine(), 0.8],
    ['grip', grip, buildGrip(), 0.36],
    ['steel', steel, buildSteel(), 1],
    ['dark', 'dark', buildDark(), 0.4],
    ['silver', accent, buildSilver(), 0.5],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));

  const deep = [plug(306, BORE + 0.001, BARREL_Y), plug(312, 0.047, Y(87))];
  parts.push({ name: 'void', geometry: mergeGeometries(deep.map((g) => finish(g, 1))), material: { surface: 'void' } });
  parts.push({
    name: 'decals',
    geometry: mergeGeometries(decals.flatMap(([name, width, height, px, py, z, sides]) =>
      place(sheet, name, width, height, px, py, z).slice(0, sides))).toNonIndexed(),
    material: { surface: 'decal' },
  });
  return parts;
}

export async function writeApparition(outputPath) {
  const { decal, ...surfaces } = await buildApparitionTextures();
  await writeModel(outputPath, 'apparition', buildApparitionParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/apparition.glb');
  await writeApparition(output);
  const { size } = await stat(output);
  console.log(`models/apparition.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
