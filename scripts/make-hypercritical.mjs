// 하이퍼크리티컬 모델 만들기: 도형을 조립해 models/hypercritical.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:hypercritical 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildHypercriticalTextures } from './hypercritical-textures.mjs';
import { bend, rect, stroke } from './make-shigure.mjs';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
export const SCALE = 100;
export const X = (px) => (px - 191) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const BORE = 67.6; // 총열 중심의 높이(화소)
const BOLT = 64.6; // 노리쇠 중심의 높이(화소)
const BUTT_HALF = 0.095;
const STOCK_HALF = 0.085;
const CORE_HALF = 0.036; // 노리쇠가 지나는 골의 안쪽
const RECEIVER_HALF = 0.108;
const HANDGUARD_HALF = 0.09;
const FRAME_HALF = 0.066; // 손잡이 두 개를 잇는 틀
const GRIP_HALF = 0.07;
const GUARD_HALF = 0.045;
const WELL_HALF = 0.08;
const MAGAZINE_HALF = 0.066;
const BRAKE = 0.07; // 소염기 반지름
const BORE_RADIUS = 0.034;
export const BARREL_Y = Y(BORE);

const { slab: cut, screw, box, ring, rail, tube, pipe, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();

const area = (list) => list.reduce((sum, [x, y], i) => {
  const [nx, ny] = list[(i + 1) % list.length];
  return sum + x * ny - nx * y;
}, 0);
/** 구멍도 바깥 모서리처럼 깎이도록 구멍의 방향을 윤곽과 반대로 맞춘다 */
const slab = (outline, half, bevel, holes = []) =>
  cut(outline, half, bevel, holes.map((hole) => (area(hole) * area(outline) > 0 ? [...hole].reverse() : hole)));

/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.004, holes = []) =>
  sides((side) => [slab(outline, thickness / 2, bevel, holes).translate(0, 0, side * (z - thickness / 2))]);
/** 옆면을 따라 도드라진 가는 선 */
const line = (points, z, width = 1) => plate(stroke(points, width), z + 0.005, 0.016, 0.003);
const circle = (cx, cy, r, count = 24) => Array.from({ length: count }, (_, i) => {
  const angle = (i / count) * 2 * Math.PI;
  return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
});

/**
 * 좌우로 뚫린 구멍이 있는 원통의 한 토막. 구멍 하나가 든 반 바퀴짜리 칸 둘을 이어 붙인다
 * @param {number} left 왼쪽 끝(화소)
 * @param {number} right 오른쪽 끝(화소)
 * @param {{ x: number, y: number, rx: number, ry: number }} hole 옆에서 본 구멍의 중심과 반지름(화소)
 */
function ported(left, right, outer, inner, hole) {
  const position = [];
  const [around, deep] = [18, 9]; // 네모 칸의 한 변과 구멍까지를 나누는 수
  const middle = Math.PI / 2 - Math.asin(((BORE - hole.y) / SCALE) / outer); // 위에서 잰 각도
  const wrap = ([px, angle], r, side) => [X(px), BARREL_Y + r * Math.cos(angle), side * r * Math.sin(angle)];
  const edge = [
    ...Array.from({ length: around }, (_, i) => [left + ((right - left) * i) / around, 0]),
    ...Array.from({ length: around }, (_, i) => [right, (Math.PI * i) / around]),
    ...Array.from({ length: around }, (_, i) => [right - ((right - left) * i) / around, Math.PI]),
    ...Array.from({ length: around }, (_, i) => [left, Math.PI - (Math.PI * i) / around]),
  ];
  const ry = hole.ry / SCALE / outer;
  const rim = edge.map(([px, angle]) => {
    const [a, b] = [(px - hole.x) / hole.rx, (angle - middle) / ry];
    const length = Math.hypot(a, b);
    return [hole.x + (a / length) * hole.rx, middle + (b / length) * ry];
  });
  const between = (i, t) => edge[i].map((v, k) => v + (rim[i][k] - v) * t);
  for (const side of [1, -1]) {
    // 반대쪽은 거울상이므로 면의 방향을 뒤집는다
    const quad = (a, b, c, d) => (side > 0 ? position.push(...a, ...c, ...b, ...a, ...d, ...c) : position.push(...a, ...b, ...c, ...a, ...c, ...d));
    edge.forEach((_, i) => {
      const j = (i + 1) % edge.length;
      for (let k = 0; k < deep; k += 1) {
        const corners = [between(i, k / deep), between(j, k / deep), between(j, (k + 1) / deep), between(i, (k + 1) / deep)];
        quad(...corners.map((p) => wrap(p, outer, side)));
        quad(...[...corners].reverse().map((p) => wrap(p, inner, side)));
      }
      quad(wrap(rim[i], outer, side), wrap(rim[j], outer, side), wrap(rim[j], inner, side), wrap(rim[i], inner, side)); // 구멍의 벽
    });
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
}

/** 어깨에 대는 검은 판과 아래로 뻗은 받침 */
const buildButt = () => [
  slab([
    [32.2, 50.6], [34, 49], [40, 48.6], [42.4, 58], [47.8, 69.6], [47.8, 81], [50.6, 81.6], [50.6, 113.6], [47.6, 118.4], [43, 120.6], [40, 120.4], [36.8, 117.4],
    [35.2, 111.6], [35.8, 100], [35.6, 82], [33, 71], [32.2, 64],
  ], BUTT_HALF, 0.024),
  // 앞쪽으로 붙은 얇은 날개
  slab([[46, 81.4], [61.6, 81.4], [60, 88], [56.4, 100], [53, 110.6], [50, 116], [46, 118.6]], 0.066, 0.016),
];
const buildButtDark = () => [
  // 어깨에 닿는 고무 띠와 끝을 감싼 덧신
  slab([[31.4, 53], [33, 52.4], [33.2, 70], [36, 82], [36.4, 100], [35.8, 109], [34.8, 109], [34.8, 82.4], [31.8, 71]], 0.074, 0.007),
  slab([[34.8, 112], [52.8, 112], [50.6, 116.4], [47.8, 119.2], [43, 121.2], [39.6, 121], [36.2, 117.8]], BUTT_HALF + 0.006, 0.024),
  // 고무 띠에 난 가로 골
  ...Array.from({ length: 13 }, (_, i) => {
    const py = 55.6 + i * 3.9;
    const px = py < 70 ? 31.6 : py < 82 ? 31.8 + (py - 70) * 0.25 : 34.8;
    return box(px - 0.7, py, px + 1, py + 2.1, 0.062, 0.004);
  }),
  ...sides((side) => [screw(41, 71.6, side * (BUTT_HALF + 0.004), 0.03)]),
  slab([[56, 90], [59, 89.6], [59, 94], [56.6, 97]], 0.03, 0.006),
];

/** 어깨판 위의 둥근 덮개와 멜빵 고리 */
const buildGrey = () => [
  slab([[40.6, 48.8], [43.4, 48.8], [46.6, 51], [48.6, 54.6], [48.6, 57], [42, 57]], 0.07, 0.012),
  ring(60.6, 95, 0, 0.031, 0.0085),
  ...line([[42.6, 60.4], [47.6, 69.6]], STOCK_HALF + 0.002, 0.9),
  // 가늠자와 가늠쇠
  slab([[142, 55.6], [142, 51.4], [143.4, 50.2], [146.6, 50.2], [148.4, 52], [148.4, 55.6]], 0.036, 0.007),
  slab([[237.4, 56.4], [237.4, 51.4], [238.4, 50.6], [247.2, 50.6], [248, 51.4], [248, 56.4]], 0.04, 0.007),
  // 총열 덮개를 잡아 주는 앞뒤 물림쇠
  slab([[196, 57.4], [203, 57.4], [207, 60], [207, 62], [196, 62]], 0.062, 0.006),
  slab([[232, 60.6], [235.4, 57.8], [240, 57.8], [240, 62], [232, 62]], 0.062, 0.006),
  // 탄창 아래의 가는 테
  slab(stroke([[100.6, 126.8], [142, 141]], 0.9), MAGAZINE_HALF + 0.004, 0.004),
  // 탄창 옆면의 핀
  ...[93.4, 101.8, 109.8, 125.4].map((py) => sides((side) => [screw(139, py + 0.7, side * (py > 120 ? MAGAZINE_HALF : WELL_HALF), 0.017)])).flat(),
  ...plate(rect(136, 112, 143.6, 112.9), WELL_HALF + 0.004, 0.012, 0.002),
  // 손잡이의 작은 표시와 나사
  ...plate(rect(178, 93, 184.4, 94.1), GRIP_HALF + 0.003, 0.012, 0.002),
  ...plate(rect(233.6, 112, 243, 113), GRIP_HALF + 0.007, 0.012, 0.002),
  ...[147.4, 175.6, 226].map((px) => sides((side) => [screw(px, 84.2, side * FRAME_HALF, 0.012)])).flat(),
];

/** 은빛 모서리와 고리 */
const buildSteel = () => [
  slab([[42.4, 55.8], [79.6, 55.8], [80.4, 58.6], [42.4, 58.6]], 0.064, 0.008),
  ...sides((side) => [ring(41, 71.6, side * (BUTT_HALF + 0.004), 0.034, 0.0085)]),
  slab([[48, 79.9], [56.4, 80.4], [56.4, 82], [48, 81.9]], 0.07, 0.004),
  // 노리쇠 골의 아래 턱과 몸체의 아래 모서리
  ...line([[80.4, 69.9], [118, 69.9]], STOCK_HALF + 0.001, 1.5), ...line([[119, 69.9], [140.6, 69.9]], STOCK_HALF + 0.001, 1.5),
  slab(rect(77.4, 84, 88, 86), WELL_HALF + 0.012, 0.006),
  slab(rect(96, 84, 101, 86), WELL_HALF + 0.012, 0.006),
  slab(rect(108, 84, 140.6, 86), WELL_HALF + 0.012, 0.006),
  ...plate(rect(97.6, 115.2, 141.4, 116.5), WELL_HALF + 0.006, 0.02, 0.003),
  // 가운데 몸체의 윗면
  slab([[141, 57], [142.4, 55.8], [194.4, 55.8], [196.4, 58.6], [141, 58.6]], 0.085, 0.007),
  // 총열 덮개 위아래의 물림쇠
  slab([[209, 58], [230.4, 58], [230.4, 59.8], [209, 59.8]], 0.05, 0.005),
  ...plate([[201.8, 74], [204.4, 73.4], [208.4, 75.6], [207, 77], [202.6, 76.6]], HANDGUARD_HALF + 0.004, 0.03, 0.006),
  ...plate([[233.6, 75.8], [236.4, 73], [238.2, 73.4], [238.2, 76.6], [234, 76.8]], HANDGUARD_HALF + 0.004, 0.03, 0.006),
  slab([[238, 56], [247.8, 56], [248.4, 57.4], [254.6, 57.4], [254.6, 58.9], [236, 58.9]], 0.05, 0.005),
  ...line([[238, 75.4], [254.4, 75.4]], 0.052, 1),
  // 틀을 따라가는 밝은 모서리
  slab(stroke([[205, 82.4], [234.6, 82.4], [237.4, 80.8]], 1), FRAME_HALF - 0.012, 0.004),
  slab(stroke([[192.4, 118.6], [196.4, 118.4], [230, 110.4]], 1), GUARD_HALF - 0.006, 0.004),
  // 앞쪽 멜빵 고리
  new THREE.TorusGeometry(0.026, 0.0075, 10, 32).scale(0.62, 1.35, 1).rotateZ(-0.15).translate(X(252), Y(84.4), 0),
];

/** 국방색 칠을 한 몸체: 뒤쪽, 가운데, 탄창집, 총열 덮개, 앞쪽 통 */
const slots = [[206, 214], [216.2, 224], [226.2, 234]].map(([a, b]) => [[a + 0.9, 65.4], [b - 0.9, 65.4], [b, 66.4], [b, 68.4], [b - 0.9, 69.4], [a + 0.9, 69.4], [a, 68.4], [a, 66.4]]);
const DIMPLES = [105.6, 113.4, 121, 128.8].flatMap((px) => [87.9, 96, 105].map((py) => circle(px, py + (py < 90 ? 1.6 : 0), py < 90 ? 1.7 : 2.7)));
const buildStock = () => [
  slab([
    [42.2, 58], [79.4, 58], [81.4, 61.4], [85, 65], [91, 68], [97, 69.4], [141.6, 69.4], [141.6, 84.4], [77.4, 84.4], [77.4, 79.2], [48, 79.2], [47.8, 69.4], [42.4, 60],
  ], STOCK_HALF, 0.014),
  // 뒤쪽 아래로 한 단 도드라진 판
  ...plate([[78.4, 74], [99, 74], [101, 72.4], [140.6, 72.4], [140.6, 83.4], [78.4, 83.4]], STOCK_HALF + 0.008, 0.03, 0.006),
];
const buildReceiver = () => [
  // 위와 아래 모서리를 넓게 깎은 단면
  rail([[-0.07, 57.6], [0.07, 57.6], [0.1, 61], [RECEIVER_HALF, 69], [RECEIVER_HALF, 74], [0.088, 80], [-0.088, 80], [-RECEIVER_HALF, 74], [-RECEIVER_HALF, 69], [-0.1, 61]], 141, 197, 0.01),
  slab([[190, 59], [197.4, 59], [200.8, 65], [200.8, 72], [203.6, 77.4], [203.6, 80], [190, 80]], 0.09, 0.012),
  // 윗면을 지나는 낮은 등
  slab([[149, 53.8], [194.4, 53.8], [195.4, 56.4], [149, 56.4]], 0.036, 0.007),
];
const buildWell = () => [
  slab([[97, 86], [141.8, 86], [141.8, 117], [97, 117]], WELL_HALF - 0.026, 0.01),
  // 둥근 홈이 줄지어 뚫린 겉판
  ...plate(rect(97.4, 86.4, 135.8, 115), WELL_HALF, 0.034, 0.005, DIMPLES),
  ...plate(rect(136.4, 86.4, 141.8, 115), WELL_HALF - 0.004, 0.034, 0.004),
];
const buildHandguard = () => [
  rail([[-0.05, 59.2], [0.05, 59.2], [0.078, 62.6], [0.078, 73.8], [0.05, 77], [-0.05, 77], [-0.078, 73.8], [-0.078, 62.6]], 205, 238.4, 0.01),
  // 긴 홈 세 개가 뚫린 옆판
  ...plate([[202.6, 63.6], [205.4, 61], [236, 61], [238.6, 63], [238.6, 73], [236, 75.4], [207, 75.4], [202.6, 71.6]], HANDGUARD_HALF, 0.036, 0.008, slots),
  tube([[237.6, 0], [237.6, 0.086], [238.6, 0.092], [249.6, 0.092], [250.2, 0.086], [250.2, 0]], BARREL_Y),
  tube([[256.4, 0], [256.4, 0.09], [257.4, 0.098], [262.4, 0.098], [263, 0.094], [263, 0]], BARREL_Y),
];

/** 노리쇠: 열린 골 사이로 보이는 밝은 쇠 */
const buildBolt = () => [
  tube([[84, 0], [84, 0.008], [89, 0.024], [94.6, 0.032], [96.8, 0.032], [96.8, 0]], Y(BOLT)),
  tube([[97.6, 0], [97.6, 0.034], [98.6, 0.042], [130.8, 0.042], [131.2, 0.038], [131.8, 0.038], [132.2, 0.042], [141, 0.042], [141, 0]], Y(BOLT)),
  // 장전 손잡이가 달린 홈
  ...sides((side) => [screw(122, 65.6, side * 0.052, 0.01)]),
  ...[106.8, 111].map((px) => sides((side) => [screw(px, 58.6, side * 0.07, 0.009)])).flat(),
];

/** 검은 합성수지: 손잡이와 틀, 탄창 */
const buildFrame = () => [
  slab([[141, 80.6], [204, 80.6], [205.4, 82.6], [235, 82.6], [238, 80], [238.6, 78], [248.2, 78], [248.2, 88.6], [232.6, 88.6], [231.4, 86.6], [191, 86.6], [188, 90],
    [174.4, 90], [173, 88], [170.4, 86.6], [141, 86.6]], FRAME_HALF, 0.01),
  // 손잡이
  slab([[174.4, 86], [189.6, 86], [189, 100], [189.6, 111], [191, 117], [193, 124], [189.6, 124], [174.6, 120.6], [173, 118], [173.4, 100]], GRIP_HALF, 0.026),
  // 방아쇠울
  slab(stroke(bend([[187, 99], [198, 99], [204, 98.6], [208.4, 95.4], [210.8, 90.6], [211, 85.6]]), 1.4), GUARD_HALF, 0.006),
  // 두 손잡이를 잇는 아래 틀
  slab([[186, 118], [192, 118.8], [196, 118.7], [229, 110.8], [232, 108.6], [234, 110], [234, 115.4], [229.4, 115.6], [192.4, 124.2], [186, 123.2]], GUARD_HALF, 0.01),
  slab([[231.4, 111], [248, 111], [247.6, 114], [246, 115.7], [229.6, 115.7]], GRIP_HALF + 0.004, 0.014),
];
const buildMagazine = () => [
  slab([[100, 117], [143.6, 117], [143.6, 141.6], [142.4, 142], [100, 127.4]], MAGAZINE_HALF - 0.004, 0.01),
  // 세로로 나뉜 옆면의 판
  ...[[[101.6, 121], [109.4, 121], [109.4, 128.6], [101.6, 126]], [[111, 121], [133.4, 121], [133.4, 136.8], [111, 129.2]], [[135, 121], [141.6, 121], [141.6, 139.6], [135, 137.4]]]
    .map((outline) => plate(outline, MAGAZINE_HALF, 0.016, 0.004)).flat(),
];

/** 앞손잡이 */
const buildForegrip = () => [
  slab([[233, 88], [247.8, 88], [247.4, 100], [247.6, 112], [230.4, 112], [231.4, 103], [233.4, 94]], GRIP_HALF, 0.024),
];

/** 검은 틈과 그늘 */
const buildDark = () => [
  // 총열 덮개의 홈 속
  ...plate(rect(205.4, 65, 234.6, 69.8), 0.0795, 0.012, 0.001),
  // 노리쇠가 지나는 골과 그 위의 덮개
  slab([[78, 59.4], [142, 59.4], [142, 70.4], [96, 70.4], [84, 66]], CORE_HALF, 0.004),
  slab([[80, 58.4], [142, 58.4], [142, 60.6], [83.4, 60.6]], 0.07, 0.006),
  ...plate([[114.8, 67.4], [115.4, 65], [117.4, 63.4], [126, 63.4], [128, 65], [128.8, 67.4]], 0.052, 0.024, 0.006),
  ...plate(rect(101, 71.2, 117.6, 72), STOCK_HALF + 0.001, 0.012, 0.001),
  // 탄창 멈치
  slab(rect(88, 84, 96, 88.6), WELL_HALF + 0.004, 0.008),
  slab([[91.4, 88], [98, 88], [98, 92.4], [96, 92.4], [93.4, 96], [91, 95.4], [92.6, 92]], 0.045, 0.008),
  slab(rect(101, 84.3, 108, 85.9), WELL_HALF + 0.006, 0.004),
  slab(rect(74.8, 85.8, 80, 87), 0.04, 0.004),
  // 탄창집의 앞 기둥과 아래 테
  slab([[141.6, 82], [145.6, 82], [145.6, 119.8], [141.6, 119.8]], WELL_HALF - 0.008, 0.008),
  slab([[96, 116.8], [145.6, 116.8], [145.6, 119.8], [96, 119.8]], WELL_HALF + 0.004, 0.009),
  // 탄창 바닥판
  slab([[99.4, 127], [142.6, 141.8], [144.6, 142.6], [144.2, 144.6], [141.8, 144.4], [99.2, 129.6]], MAGAZINE_HALF + 0.004, 0.007),
  slab([[142.4, 119], [144.2, 119], [144.2, 142], [142.4, 142]], MAGAZINE_HALF - 0.012, 0.005),
  // 핀 구멍
  ...[93.4, 101.8, 109.8, 125.4].map((py) => sides((side) => [screw(139, py, side * ((py > 120 ? MAGAZINE_HALF : WELL_HALF) + 0.003), 0.017)])).flat(),
  // 몸체 아래의 틈과 총열 덮개 앞뒤의 이음새
  slab([[141, 79.4], [202, 79.4], [204, 81.6], [141, 81.6]], 0.074, 0.005),
  slab([[195, 58.6], [206, 59.8], [206, 64], [195, 64]], 0.05, 0.005),
  slab(rect(207, 75.8, 256, 78.2), 0.05, 0.006),
  slab([[237, 58.7], [255.4, 58.7], [255.4, 60.4], [237, 60.4]], 0.055, 0.005),
  slab([[249.6, 77], [253, 77], [253, 81.4], [250.4, 81.4]], 0.02, 0.005),
  // 가늠쇠 옆의 나사
  ...[240.8, 244.8].map((px) => sides((side) => [screw(px, 52.7, side * 0.035, 0.007)])).flat(),
];

/** 총열: 덮개 속의 심, 앞쪽 통, 홈이 난 긴 총열, 좌우로 뚫린 소염기 */
const buildBarrel = () => [
  tube([[200, 0], [200, 0.058], [240, 0.058], [240, 0]], BARREL_Y),
  tube([[249.8, 0], [249.8, 0.088], [256.8, 0.088], [256.8, 0]], BARREL_Y),
  tube([[262.6, 0], [262.6, 0.088], [264, 0.084], [268.6, 0.08], [270.2, 0.072], [311.8, 0.072], [313.4, 0.066], [313.8, 0.052], [317, 0.052], [317, 0]], BARREL_Y),
  // 총열 윗면에 줄지어 솟은 마디
  ...Array.from({ length: 7 }, (_, i) => box(270.9 + i * 6.65, 59.8, 274 + i * 6.65, 64, 0.03, 0.007)),
  // 소염기. 토막마다 구멍이 하나씩 있다
  tube([[319, BORE_RADIUS], [315.8, 0.06], [316.4, BRAKE], [319, BRAKE]], BARREL_Y),
  ported(319, 326, BRAKE, BORE_RADIUS, { x: 322.3, y: 67, rx: 1.5, ry: 1.4 }),
  ported(326, 340, BRAKE, BORE_RADIUS, { x: 334.2, y: 65.2, rx: 4.9, ry: 2.9 }),
  ported(340, 347.6, BRAKE, BORE_RADIUS, { x: 343.7, y: 67.9, rx: 3, ry: 3.1 }),
  pipe(347.6, 351.4, BRAKE, BORE_RADIUS, BARREL_Y),
];
/** 앞쪽 통의 끝을 두른 밝은 테 */
const buildCollar = () => [pipe(263.2, 265.4, 0.106, 0.08, BARREL_Y)];

const buildTrigger = () => [
  trigger([[193.6, 85.6, 6], [194.8, 89, 5.3], [194.9, 92.4, 4.5], [195.6, 95.2, 3.5], [197.2, 97.2, 2.2]], 0.034),
];

/**
 * 변형 모델은 바꿀 표면 이름과 덧붙일 부품만 넘긴다
 * @param {object} [options]
 * @param {string} [options.butt] 어깨판
 * @param {string} [options.stock] 뒤쪽 몸체
 * @param {string} [options.receiver] 가운데 몸체
 * @param {string} [options.well] 탄창집
 * @param {string} [options.handguard] 총열 덮개와 앞쪽 통
 * @param {string} [options.frame] 손잡이와 틀
 * @param {string} [options.foregrip] 앞손잡이
 * @param {string} [options.magazine] 탄창
 * @param {string} [options.barrel] 총열과 소염기
 * @param {string} [options.steel] 은빛 모서리
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildHypercriticalParts({
  butt = 'butt', stock = 'paint', receiver = stock, well = stock, handguard = stock, frame = 'polymer', foregrip = 'camo',
  magazine = 'polymer', barrel = 'barrel', steel = 'steel', extra = [],
} = {}) {
  const parts = [
    ['butt', butt, buildButt(), 0.5],
    ['butt-dark', 'dark', buildButtDark(), 0.5],
    ['stock', stock, buildStock(), 0.7],
    ['receiver', receiver, buildReceiver(), 0.7],
    ['well', well, buildWell(), 0.7],
    ['handguard', handguard, buildHandguard(), 0.7],
    ['bolt', 'bolt', buildBolt(), 0.5],
    ['frame', frame, buildFrame(), 0.5],
    ['foregrip', foregrip, buildForegrip(), 0.22],
    ['magazine', magazine, buildMagazine(), 0.5],
    ['barrel', barrel, buildBarrel(), 0.5],
    ['collar', steel, buildCollar(), 0.5],
    ['grey', 'grey', buildGrey(), 0.5],
    ['steel', steel, buildSteel(), 0.5],
    ['dark', 'dark', buildDark(), 0.5],
    ['trigger', barrel, buildTrigger(), 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.2, strength: 1.7 });
  // 가는 쇠 모서리와 구멍 난 탄창집에 그림자가 얼룩지지 않게 옅게 고른다
  for (const [name, floor] of [['steel', 0.72], ['grey', 0.72], ['collar', 0.72], ['well', 0.5]]) {
    const { array } = parts.find((part) => part.name === name).geometry.getAttribute('color');
    for (let i = 0; i < array.length; i += 1) array[i] = floor + (1 - floor) * array[i];
  }
  // 총구 속. 작은 구멍 안쪽까지 어둡게 막는다
  const deep = tube([[319.4, BORE_RADIUS - 0.001], [327, BORE_RADIUS - 0.001], [327, 0]], BARREL_Y);
  parts.push({ name: 'void', geometry: finish(deep, 1), material: { surface: 'void' } });
  return parts;
}

export async function writeHypercritical(outputPath) {
  await writeModel(outputPath, 'hypercritical', buildHypercriticalParts(), await buildHypercriticalTextures());
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/hypercritical.glb');
  await writeHypercritical(output);
  const { size } = await stat(output);
  console.log(`models/hypercritical.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
