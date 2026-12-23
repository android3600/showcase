// 에레보스 모델 만들기: 도형을 조립해 models/erebus.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:erebus 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildErebusTextures, DECALS } from './erebus-textures.mjs';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';

// 그림(400x200)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
export const SCALE = 100;
const X = (px) => (px - 200) / SCALE;
const Y = (py) => (100 - py) / SCALE;
const BORE = 82; // 총구 중심의 높이(화소)
const PORT = 52; // 총구 위 작은 구멍의 높이(화소)
export const BARREL_Y = Y(BORE);
const FRAME_HALF = 0.09;
const PANEL_HALF = 0.108;
const GRIP_HALF = 0.112;
const RAIL_HALF = 0.135;
const NOSE_HALF = 0.15; // 총구 뭉치

const { tube, slab: cut, screw, box, rail, place, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();

/** 구멍도 바깥 모서리처럼 깎이도록 구멍의 방향을 윤곽과 반대로 돌린다 */
const slab = (outline, halfDepth, bevel, holes = []) => cut(outline, halfDepth, bevel, holes.map((hole) => [...hole].reverse()));

/** 나사 둘레의 가는 고리. 수가 많아 면을 아낀다 */
const ring = (px, py, z, radius, thickness) => new THREE.TorusGeometry(radius, thickness, 6, 28).translate(X(px), Y(py), z);

/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.004, holes = []) =>
  sides((side) => [slab(outline, thickness / 2, bevel, holes).translate(0, 0, side * (z - thickness / 2))]);

/** 화소 범위의 네 꼭짓점 */
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];

/** 반지름이 화소 r 인 둥근 구멍 */
const circle = (cx, cy, r) => Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * 2 * Math.PI;
  return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
});

/** 오른쪽 절반 [z, 화소 y] 를 위에서 아래로 적으면 좌우 대칭인 단면이 된다 */
const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];

/** 꼭짓점마다 앞뒤 위치를 바꾼다. move 는 화소 (x, y) 를 받아 새 화소 x 를 돌려준다 */
function reshape(geometry, move) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setX(i, X(move(p.getX(i) * SCALE + 200, 100 - p.getY(i) * SCALE)));
  return geometry;
}

const mix = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));

/** 옆으로 뻗은 가는 막대. z 는 중심의 좌우 위치 */
const rod = (left, right, py, z, radius) => sides((side) => [
  tube([[left, 0], [left, radius], [right, radius], [right, 0]], Y(py), side * z),
]);

/** 위쪽 덮개의 단면: 윗면이 좁고 어깨가 비스듬하다 */
const COVER = [[0.06, 44.6], [0.1, 46.4], [0.148, 54.5], [0.15, 66.6]];
/** 덮개의 비스듬한 어깨에서 그 높이의 좌우 위치 */
const shoulder = (py) => mix(0.1, 0.148, (py - 46.4) / 8.1);

const buildCover = () => [
  // 뒤쪽 끝은 위로 갈수록 앞으로 눕는다
  reshape(rail(mirrored(COVER), 40.6, 194), (px, py) => px + mix(7, 0, (py - 44.6) / 15) * mix(1, 0, (px - 40.6) / 20)),
];

/** 덮개 앞머리 */
const buildCoverNose = () => [
  slab([[186, 48], [200, 48], [201, 48.4], [206, 54], [208.4, 57], [208.4, 72.4], [206.6, 74.4], [196.4, 74.4], [194.4, 67], [193.4, 60]], 0.158, 0.02),
];
const buildCoverCap = () => [slab([[184.4, 42], [199.6, 42], [201.4, 48], [206, 53.6], [206, 58], [192, 58]], 0.088, 0.02)];

/** 뒤에서 가운데로 이어지는 검은 통 */
const buildTubes = () => [
  tube([[43, 0], [43, 0.088], [40.6, 0.094], [40.4, 0.112], [41.4, 0.124], [64, 0.124], [112, 0.12], [112, 0]], Y(85.4)),
  tube([[118, 0], [118, 0.116], [120.6, 0.123], [170, 0.123], [172, 0.118], [172, 0]], Y(82.6)),
];

/** 앞쪽 통과 그 위로 비스듬히 솟은 어깨 */
const buildShoulder = () => [
  tube([[178, 0], [178, 0.118], [208, 0.118], [222, 0.115], [229, 0.108], [231, 0.094], [231, 0]], Y(85.6)),
  slab([[190, 92], [191, 77], [200, 73], [209, 68.4], [218.6, 64], [227, 64], [230.2, 67.4], [230.8, 92]], 0.112, 0.062),
];

/** 통을 조이는 띠 */
const buildCollars = () => [[110.4, 119.6], [171, 180.4]].map(([left, right]) =>
  rail(mirrored([[0.08, 67.6], [0.118, 70], [0.146, 76], [0.146, 90], [0.118, 96.4], [0.08, 98.8]]), left, right, 0.01));

/** 원통 덮개의 단면. 위아래를 비스듬히 깎은 팔각형이다 */
const DRUM = [[0.095, 62.4], [0.205, 77.6], [0.205, 91], [0.1, 105]];
const facet = (py) => mix(0.095, 0.205, (py - 62.4) / 15.2);

const buildDrum = () => [
  tube([[239.4, 0], [239.4, 0.17], [241, 0.186], [309, 0.186], [313, 0.178], [315.4, 0.158], [316.6, 0.12], [316.6, 0]], Y(84)),
  // 세로 갈비 셋. 가운데 것은 위로 갈수록 뒤로 넓어진다
  rail(mirrored(DRUM), 238.6, 246, 0.008),
  reshape(rail(mirrored(DRUM), 255.4, 262.4, 0.008), (px, py) => (px < 259 ? px - mix(4, 0, (py - 62.4) / 15.2) : px)),
  reshape(rail(mirrored(DRUM), 301, 309.4, 0.008), (px, py) => (px < 305 ? px - mix(0, 6, (py - 91) / 14) : px)),
  // 갈비 위를 덮는 판
  rail(mirrored([[0.095, 62.4], [facet(73.4), 73.4], [facet(73.4) - 0.02, 75]]), 252, 309.4, 0.006),
  rail(mirrored([[0.095, 62.4], [facet(65.6), 65.6], [facet(65.6) - 0.03, 66.6]]), 240, 256, 0.006),
];

/** 비스듬한 면을 따라 붙인 가는 줄. at 은 그 높이의 좌우 위치 */
const stripe = (at, top, bottom, left, right) => sides((side) => [rail(
  [[at(top) + 0.002, top], [at(bottom) + 0.002, bottom], [at(bottom) - 0.02, bottom + 0.8], [at(top) - 0.02, top + 0.8]].map(([z, py]) => [side * z, py]),
  left, right, 0.001,
)]);

const buildFrame = () => [
  slab([
    [120.6, 93.6], [171, 93.6], [172, 98.4], [206, 98.4], [213, 102.6], [238, 104], [311, 104], [314.6, 100.6],
    [314.6, 149.6], [311.6, 153.4], [181, 166.4], [166, 170], [159, 168], [121.4, 138], [120.6, 136],
  ], FRAME_HALF, 0.016, [
    [[137, 100], [159.6, 100], [162.6, 103], [162.6, 109], [145, 141.6], [146.4, 147.4], [144.6, 147.4], [131.6, 136.6], [131, 135], [131, 108]],
    [[187, 108], [210.8, 108], [212.4, 109.6], [212.4, 121.8], [210.8, 123.4], [188.6, 123.4], [184.6, 120], [184.6, 110.4]],
    [[182.4, 128], [196.4, 128], [198, 129.6], [198, 156.4], [170, 160.8], [166.4, 159.6], [166.6, 157], [179.6, 130]],
    [[278.4, 107], [293.4, 107], [295, 108.6], [295, 143.6], [291.6, 147.6], [269, 150.8], [266, 150], [265.6, 146.6], [276, 109]],
  ]),
  // 끈을 거는 고리
  slab([[162, 166], [181, 164], [179, 170.6], [176.4, 174.2], [173, 174.6], [168, 172.6]], 0.05, 0.006, [circle(174, 170.4, 2.2)]),
  // 몸체와 통 사이를 메우는 받침
  slab(rect(181, 95, 236, 101), 0.07, 0.01),
];

const buildPanel = () => [
  slab([[214, 111.4], [252.6, 111.4], [255.4, 118.6], [271.6, 118.6], [264.4, 146], [261, 148.4], [199.4, 154.2], [199.4, 131], [203, 128.4], [211, 128], [215.4, 125.6], [217, 121]],
    PANEL_HALF, 0.012),
  // 앞손잡이의 덧판
  ...plate([[296.6, 118], [305.6, 118], [309.4, 114.4], [309.4, 110], [313, 110], [313, 145.4], [309.4, 145.4], [306, 140], [296.6, 139]], FRAME_HALF + 0.01, 0.03, 0.007),
];

const buildGrip = () => [
  slab([[163, 112.4], [165, 112.4], [177, 119.4], [179.6, 124], [179, 128.6], [167.4, 153.4], [163.6, 156], [159, 154.4], [147, 145.4], [146, 142]], GRIP_HALF, 0.028),
];

/** 몸체의 나사, 홈, 그늘 */
const buildDark = () => [
  // 덮개 위의 조임쇠: 아래로 갈수록 뾰족하다
  ...[52.6, 102, 149.8, 178.2].map((center) => reshape(
    rail(mirrored([[0.05, 43.2], [0.092, 44.6], [shoulder(47.4) + 0.012, 47.4], [shoulder(52.8) + 0.006, 52.8]]), center - 4.3, center + 4.3, 0.004),
    (px, py) => center + (px - center) * mix(1, 0.2, (py - 47.4) / 5.4),
  )),
  // 덮개 옆면의 짧은 홈
  ...[[42, 46], [58.4, 64], [83.6, 89]].flatMap(([left, right]) => plate(rect(left, 64, right, 64.9), 0.1515, 0.012, 0.001)),
  ...[[112.4, 118], [136, 142], [165, 171.6]].flatMap(([left, right]) => plate(rect(left, 61.8, right, 62.7), 0.1515, 0.012, 0.001)),
  ...[64.4, 87.4, 117.6, 141.4, 165.4, 171.4].flatMap((px) => stripe(shoulder, 50.6, 54.4, px, px + 0.7)),
  // 덮개와 통 사이
  slab(rect(42, 65.6, 196, 70.4), 0.108, 0.006),
  // 덮개를 거는 고리
  ...plate([[67.4, 62], [69, 60.8], [80.6, 60.8], [82.4, 62], [82.4, 71.6], [67.4, 71.6]], 0.166, 0.05, 0.008),
  // 가운데 통의 긴 홈
  ...plate(rect(127, 84.2, 160.4, 89), 0.124, 0.03, 0.004),
  // 장전 손잡이의 끝
  ...sides((side) => [new THREE.CylinderGeometry(0.032, 0.028, 0.034, 24).translate(X(163.6), Y(100.2), side * 0.142)]),
  // 원통 덮개의 줄
  ...stripe(facet, 69.4, 70.4, 257.4, 305),
  // 접히는 이음매
  slab([[218.4, 47], [221, 43.4], [231.4, 43.4], [232.6, 46], [232.6, 58], [231, 65], [227, 66.6], [222, 66], [218.4, 62]], 0.088, 0.016),
  slab(rect(230.6, 56, 238.6, 92), 0.07, 0.006),
  // 은빛 레일 아래의 그늘과 원통 앞의 속
  slab([[229, 57.6], [348, 57.6], [350, 62.6], [229, 62.6]], 0.112, 0.006),
  slab(rect(233.6, 47, 347, 57), RAIL_HALF - 0.016, 0.004),
  tube([[314, 0], [314, 0.12], [329, 0.12], [329, 0]], BARREL_Y),
  slab([[316, 62], [329, 62], [329, 98], [321, 98], [316, 92]], 0.085, 0.01),
  // 가늠자의 뒷면과 받침 아래
  slab([[260.6, 37], [262.8, 28.6], [267.6, 29.4], [264, 37]], 0.066, 0.006),
  slab(rect(268, 39, 311, 42), 0.05, 0.004),
  slab([[320.4, 36], [329.6, 36], [329, 39], [320.4, 40.4]], 0.05, 0.006),
  // 몸체 위쪽의 그늘
  ...plate(rect(213.4, 108.6, 252, 111), FRAME_HALF + 0.003, 0.02, 0.002),
  ...plate([[253.6, 116.6], [272.4, 116.6], [271.8, 118.8], [254.6, 118.8]], FRAME_HALF + 0.004, 0.02, 0.002),
  ...plate(rect(300.4, 119.4, 301.2, 138), FRAME_HALF + 0.0115, 0.01, 0.001),
  ...sides((side) => [
    ring(126, 106.4, side * FRAME_HALF, 0.022, 0.005), ring(154.2, 155.4, side * FRAME_HALF, 0.022, 0.005),
    ring(265.4, 110.4, side * FRAME_HALF, 0.038, 0.005), ring(304.6, 112.6, side * (FRAME_HALF - 0.001), 0.024, 0.005),
    ring(304.6, 146, side * FRAME_HALF, 0.022, 0.005),
    screw(163.6, 135.4, side * (GRIP_HALF - 0.006), 0.046),
    // 옆판에 흩어진 작은 구멍
    ...[[222, 130.2], [246, 120.2], [247.6, 126.4], [259.6, 131], [246, 143.6], [226.6, 145.4], [221, 115], [207.4, 149]].map(([px, py]) =>
      screw(px, py, side * (PANEL_HALF - 0.009), 0.0085)),
    // 이음매의 구멍
    screw(222.6, 49.4, side * 0.081, 0.03), screw(225.6, 62.8, side * 0.084, 0.02),
    // 총구 뭉치의 나사 자리
    ...[[332.6, 71.4], [347.8, 71.4], [332.6, 93], [347.8, 93]].map(([px, py]) => screw(px, py, side * (NOSE_HALF - 0.007), 0.019)),
    // 레일 끝의 홈이 파인 나사
    box(235.4, 50.9, 240, 51.7, 0.004, 0.001).translate(0, 0, side * (RAIL_HALF + 0.008)),
  ]),
];

/** 회색 부품: 받침, 고리, 가늠자 밑 */
const buildPlate = () => [
  slab(rect(41, 67.6, 112, 76), 0.082, 0.01),
  ...plate([[65, 69.4], [68, 68], [82, 68], [85, 69.4], [85, 76.6], [65, 76.6]], 0.128, 0.05, 0.008),
  slab([[41.4, 95], [64, 95], [61.6, 98.8], [42.4, 98.8]], 0.052, 0.01),
  ...plate(rect(127, 89.4, 160.4, 90.8), 0.126, 0.03, 0.004),
  // 표식이 찍힌 윗몸통
  slab([[230.6, 47], [233.6, 40.2], [318, 40.2], [352, 42.6], [352, 47], [348, 48]], 0.104, 0.012),
  // 가늠자 받침
  slab([[261, 41.6], [261, 39], [264, 36], [311, 36], [317, 36.4], [319.4, 37.4], [317.8, 45], [313, 45], [312, 40], [266, 39.4], [265, 41.6]], 0.076, 0.01),
  // 원통 덮개의 파인 줄
  ...stripe(facet, 63.8, 65.6, 261, 299),
  ...sides((side) => [ring(222.6, 49.4, side * 0.088, 0.034, 0.008), ring(225.6, 62.8, side * 0.09, 0.034, 0.012)]),
  // 총구 뭉치: 가운데는 앞뒤로 뚫고, 옆에는 창이 난 판을 댄다
  ...plate([[327.6, 65.4], [331, 62.6], [351.6, 62.6], [351.6, 98.6], [328.6, 98.6], [327.6, 97.6]], NOSE_HALF, 0.04, 0.008,
    [rect(334.2, 78, 341, 88.6), rect(343.2, 78, 349.8, 88.6)]),
  rail(mirrored([[0.085, 41], [0.12, 44.6], [0.12, 96], [0.1, 98.6]]), 350, 357.4, 0.008, [[PORT, 0.046], [BORE, 0.082]]),
  // 앞면 가장자리의 톱니
  ...plate([[350.8, 42], [357.4, 41], [360, 42.6],
    ...Array.from({ length: 9 }, (_, i) => [[357, 45.4 + i * 6], [360, 48.4 + i * 6]]).flat(), [357, 98.6], [350.8, 98.6]], NOSE_HALF + 0.004, 0.06, 0.006),
];

/** 총구 뭉치의 속: 옆 창으로 들여다보인다 */
const buildNoseCore = () => [
  rail(mirrored([[0.108, 63], [0.108, 98]]), 329, 350.6, 0.004, [[BORE, 0.08]]),
  rail(mirrored([[0.1, 42.6], [0.1, 62]]), 347, 351, 0.004, [[PORT, 0.044]]),
];

const buildSilver = () => [
  // 긴 레일 세 줄
  ...plate([[232.6, 45.8], [343.6, 45.8], [344.6, 47.4], [348.6, 47.4], [348.6, 48.6], [232.6, 48.2]], RAIL_HALF, 0.04, 0.005),
  ...plate([[241.6, 49.4], [342, 49.4], [339.6, 52.8], [346, 52.8], [347, 54.4], [242.6, 54.4]], RAIL_HALF - 0.002, 0.04, 0.005),
  ...plate([[232.6, 55.9], [347.6, 55.9], [348.6, 58.2], [232.6, 58.2]], RAIL_HALF, 0.04, 0.006),
  ...sides((side) => [
    screw(237.6, 51.4, side * (RAIL_HALF - 0.004), 0.031),
    // 장전 손잡이: 통에 감긴 띠에서 아래로 내려온다
    new THREE.LatheGeometry([[0, 98.4], [0.03, 98.4], [0.033, 97.6], [0.033, 90], [0.028, 88.6], [0.028, 86], [0.014, 84.6], [0.014, 78], [0, 78]]
      .map(([r, py]) => new THREE.Vector2(r, Y(py))), 28).translate(X(163.6), 0, side * 0.142),
    // 손잡이의 네모 장식
    slab([[161, 133.8], [165.2, 132.8], [166.2, 137], [162, 138]], 0.007, 0.002).translate(0, 0, side * (GRIP_HALF + 0.004)),
    // 총구 옆 창 안의 손잡이와 점
    slab([[339.6, 80], [341, 80], [340.6, 89], [337.8, 89]], 0.012, 0.004).translate(0, 0, side * 0.12),
    screw(347.8, 85.8, side * 0.102, 0.013),
  ]),
  tube([[160.4, 0.12], [160.4, 0.13], [161, 0.134], [166.4, 0.134], [167, 0.13], [167, 0.12]], Y(82.6)),
  // 원통 앞뒤로 나온 막대
  ...rod(220, 239, 80.6, 0.088, 0.022), ...rod(228.6, 231, 80.6, 0.088, 0.029),
  ...rod(214, 239, 96.6, 0.1, 0.008), ...rod(212.6, 217, 96, 0.1, 0.017), ...rod(228.4, 231, 96, 0.1, 0.014),
  ...rod(314, 326, 91.8, 0.09, 0.01), ...rod(323.6, 327, 90.6, 0.09, 0.014), ...rod(323.6, 327.4, 77.8, 0.09, 0.014),
  // 가늠자 아래의 밝은 줄
  ...plate(rect(268.6, 39.9, 281, 40.8), 0.108, 0.05, 0.002), ...plate(rect(287, 39.9, 311, 40.8), 0.108, 0.05, 0.002),
];

/** 색이 옅은 부품: 가늠자 덮개와 앞쪽 윗면 */
const buildPale = () => [
  slab([[263.4, 26], [265, 24.8], [307, 35.2], [308, 36.4], [264.8, 36.4], [267.4, 30], [263, 29]], 0.07, 0.012),
  ...[[320.6, 331], [336, 345.4], [350.4, 358]].map(([left, right]) =>
    slab([[left, 40.2], [right - 0.8, 40.2], [right, 41], [right - 1, 42.8], [left + 1.4, 42.8]], 0.092, 0.006)),
];

/** 총구 */
const buildBarrel = () => [pipe(334, 356.4, 0.08, 0.052, BARREL_Y), pipe(346, 356, 0.044, 0.026, Y(PORT))];

const buildTrigger = () => [trigger([[192.4, 105.6, 9], [193, 111, 7.4], [194, 116.4, 6.8], [196.4, 121.8, 4.6]], 0.05)];

const buildDecals = () => [
  ...place(DECALS, 'emblem', 0.22, 0.055, 244.6, 43.1, 0.1055),
  ...place(DECALS, 'rail', 0.86, 0.036, 287, 51.4, RAIL_HALF - 0.0005),
];

/**
 * 변형 모델은 바꿀 표면 이름과 덧붙일 부품만 넘긴다
 * @param {object} [options]
 * @param {string} [options.cover] 뒤쪽 위 덮개
 * @param {string} [options.tube] 길게 지나는 통
 * @param {string} [options.drum] 가운데 원통 (생략하면 cover)
 * @param {string} [options.frame] 아래 뼈대
 * @param {string} [options.panel] 가운데 옆판
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.plate] 총구 뭉치와 회색 부품
 * @param {string} [options.silver] 은빛 레일
 * @param {string} [options.pale] 가늠자 덮개
 * @param {string} [options.dark] 검은 부품
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildErebusParts({
  cover = 'cover', tube: pipes = 'tube', drum = cover, frame = 'frame', panel = 'panel', grip = 'grip', plate: grey = 'plate',
  silver = 'silver', pale = 'pale', dark = 'dark', extra = [],
} = {}) {
  const parts = [
    ['cover', cover, buildCover(), 1],
    ['cover-nose', grey, buildCoverNose(), 0.5],
    ['cover-cap', pale, buildCoverCap(), 0.8],
    ['tubes', pipes, buildTubes(), 1],
    ['shoulder', drum, buildShoulder(), 1],
    ['collars', grey, buildCollars(), 0.5],
    ['drum', drum, buildDrum(), 1],
    ['frame', frame, buildFrame(), 0.5],
    ['panel', panel, buildPanel(), 0.5],
    ['grip', grip, buildGrip(), 0.5],
    ['plate', grey, buildPlate(), 0.5],
    ['dark', dark, buildDark(), 0.6],
    ['nose-core', dark, buildNoseCore(), 0.6],
    ['silver', silver, buildSilver(), 0.8],
    ['pale', pale, buildPale(), 0.8],
    ['barrel', silver, buildBarrel(), 0.6],
    ['trigger', grey, buildTrigger(), 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.2, strength: 1.7 });
  parts.push({ name: 'decal', geometry: mergeGeometries(buildDecals().map((g) => g.toNonIndexed())), material: { surface: 'decal' } });
  parts.push({
    name: 'void', material: { surface: 'void' },
    geometry: mergeGeometries([finish(plug(335, 0.053, BARREL_Y), 1), finish(plug(347, 0.027, Y(PORT)), 1)]),
  });
  return parts;
}

export async function writeErebus(outputPath) {
  const { decal, ...surfaces } = await buildErebusTextures();
  await writeModel(outputPath, 'erebus', buildErebusParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/erebus.glb');
  await writeErebus(output);
  const { size } = await stat(output);
  console.log(`models/erebus.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
