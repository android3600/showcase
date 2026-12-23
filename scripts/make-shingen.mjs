// 아라사카 TKI-20 신겐 모델 만들기: 도형을 조립해 models/shingen.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:shingen 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, decalPlane, finish, onSides, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildShingenTextures, DECALS } from './shingen-textures.mjs';

// 원본 그림(384x192)의 화소 위치를 그대로 쓰고, 80화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
export const SCALE = 80;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;

// 몸통은 앞에서 보면 육각형이다. 위로 갈수록 좁아지는 빗면과 곧은 아랫면이 RIDGE 높이에서 만난다
const [TOP, RIDGE] = [52, 69];
const [TOP_HALF, RIDGE_HALF, LOW_HALF] = [0.07, 0.2, 0.172];
const FRAME_HALF = 0.196;
const GRIP_HALF = 0.13;
const MAGAZINE_HALF = 0.125;
const SCOPE_HALF = 0.125;
const FOREGRIP_HALF = 0.13;
const BARREL_PX = 68.6;
export const BARREL_Y = Y(BARREL_PX);
const BORE = 0.042;

const { slab: plainSlab, screw, box, ring, tube, pipe, plug, trigger } = createShapes(X, Y);

/** 넓이의 부호로 도는 방향을 안다 */
const turn = (points) => points.reduce((sum, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length];
  return sum + x * ny - nx * y;
}, 0) > 0;
/** 구멍의 모서리가 바르게 깎이도록 구멍을 윤곽과 반대로 돌린다 */
const slab = (outline, half, bevel, holes = []) =>
  plainSlab(outline, half, bevel, holes.map((hole) => (turn(hole) === turn(outline) ? [...hole].reverse() : hole)));

const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
/** 옆면에만 붙인 얇은 판. reach 는 바깥 면의 위치 */
const plate = (outline, reach, bevel = 0.003) => onSides((half) => slab(outline, half, bevel), reach);

/** 꺾은 선을 일정한 굵기(화소)의 윤곽으로 바꾼다 */
function stroke(points, width) {
  const normals = points.slice(1).map(([x, y], i) => {
    const [dx, dy] = [x - points[i][0], y - points[i][1]];
    const length = Math.hypot(dx, dy);
    return [-dy / length, dx / length];
  });
  const edge = (side) => points.map(([x, y], i) => {
    const [a, b] = [normals[Math.max(0, i - 1)], normals[Math.min(normals.length - 1, i)]];
    const [nx, ny] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const reach = (side * width) / 2 / (nx * nx + ny * ny); // 꺾인 곳도 굵기가 같게 한다
    return [x + nx * reach, y + ny * reach];
  });
  return [...edge(1), ...edge(-1).reverse()];
}

/**
 * 단면을 뒤에서 앞으로 이어 만든 각진 덩어리. 양 끝은 막혀 있다
 * @param {[number, number, number][][]} rings 단면마다 [화소 x, 좌우 z, 화소 y] 를 같은 수만큼, 뒤에서 볼 때 시계 방향으로 적는다
 */
function prism(rings) {
  const corners = rings.map((points) => points.map(([px, z, py]) => new THREE.Vector3(X(px), Y(py), z)));
  const count = corners[0].length;
  const triangles = [];
  for (let i = 0; i + 1 < corners.length; i += 1) {
    for (let k = 0; k < count; k += 1) {
      const [a, b, c, d] = [corners[i][k], corners[i][(k + 1) % count], corners[i + 1][k], corners[i + 1][(k + 1) % count]];
      triangles.push(a, b, c, b, d, c);
    }
  }
  for (let k = 1; k + 1 < count; k += 1) {
    const [back, front] = [corners[0], corners.at(-1)];
    triangles.push(back[0], back[k + 1], back[k], front[0], front[k], front[k + 1]);
  }
  return new THREE.BufferGeometry().setFromPoints(triangles);
}

/** 위아래 [화소 x, z 절반, 화소 y] 두 점으로 좌우가 같은 사다리꼴 단면을 만든다 */
const trapezoid = ([topX, topHalf, top], [lowX, lowHalf, low]) => [[topX, -topHalf, top], [topX, topHalf, top], [lowX, lowHalf, low], [lowX, -lowHalf, low]];

/** 빗면의 z 위치 */
const slopeHalf = (py) => RIDGE_HALF - ((RIDGE_HALF - TOP_HALF) * (RIDGE - py)) / (RIDGE - TOP);
const SLOPE = Math.atan2(RIDGE_HALF - TOP_HALF, (RIDGE - TOP) / SCALE); // 빗면이 누운 각도
const SLOPE_PX = 60.5;
const onSlope = createShapes(X, (py) => (Y(py) - Y(SLOPE_PX)) / Math.cos(SLOPE));
/** 빗면 위에 도형을 눕혀 붙인다. make 는 옆에서 본 화소 위치로 그리고, lift 는 면에서 띄우는 거리 */
const slope = (make, lift = 0) => both((side) => make(onSlope, side)
  .rotateX(-side * SLOPE)
  .translate(0, Y(SLOPE_PX) + Math.sin(SLOPE) * lift, side * (slopeHalf(SLOPE_PX) + Math.cos(SLOPE) * lift)));

/** 붉은 개머리판의 윗면 */
const buildStock = () => [
  prism([
    trapezoid([47, 0.055, 52.6], [44, 0.172, 69]), trapezoid([53, TOP_HALF, TOP], [51.4, RIDGE_HALF, 69]),
    trapezoid([151, TOP_HALF, TOP], [151, RIDGE_HALF, 69]),
  ]),
  // 몸체로 들어가는 목은 한 단 낮다
  prism([
    trapezoid([150, TOP_HALF - 0.012, TOP + 0.6], [150, RIDGE_HALF - 0.026, 67.6]),
    trapezoid([170.6, TOP_HALF - 0.012, TOP + 0.6], [167, RIDGE_HALF - 0.026, 67.6]),
  ]),
];
const buildStockLow = () => [
  prism([
    trapezoid([44, 0.172, 69], [47, 0.15, 90]), trapezoid([51.4, RIDGE_HALF, 69], [53, LOW_HALF, 90]),
    trapezoid([146, RIDGE_HALF, 69], [146, LOW_HALF, 90]),
  ]),
];

/** 은회색으로 빛나는 몸체의 빗면 */
const buildUpper = () => [
  prism([
    trapezoid([170, TOP_HALF, TOP], [166, RIDGE_HALF, RIDGE]), trapezoid([319, TOP_HALF, TOP], [319, RIDGE_HALF, RIDGE]),
    trapezoid([321.6, TOP_HALF - 0.012, TOP + 1], [322.4, RIDGE_HALF - 0.022, RIDGE]),
  ]),
  // 개머리판 옆으로 이어지는 턱
  prism([145, 168].map((px) => trapezoid([px, slopeHalf(66.8), 66.8], [px, RIDGE_HALF, RIDGE]))),
];
/** 검은 아랫면. 뒤쪽은 개머리판 밑까지 내려온다 */
const buildBody = () => [
  prism([[145, RIDGE_HALF], [319, RIDGE_HALF], [322.4, RIDGE_HALF - 0.022]].map(([px, half]) => trapezoid([px, half, RIDGE], [px, half - 0.016, 84]))),
  prism([145, 160].map((px) => trapezoid([px, RIDGE_HALF - 0.016, 84], [px, LOW_HALF, 90.4]))),
];

/** 장전 손잡이가 지나는 육각 홈의 판 */
const CHANNEL_HALF = 0.204;
const buildChannel = () => plate([[194, 69.4], [200.4, 63.8], [281, 63.8], [288.4, 69.6], [280.4, 76], [200.6, 76]], CHANNEL_HALF, 0.006)
  .concat(box(197, 64.6, 285, 75.4, CHANNEL_HALF - 0.012, 0.006));

/** 아래 틀: 핀이 지나는 세 곳이 봉긋하게 솟았다 */
const PINS = [171, 241.4, 308];
const buildFrame = () => {
  const bumps = PINS.flatMap((px) => [[px - 9, 83.6], [px - 5, 81.4], [px + 5, 81.4], [px + 9, 83.6]]);
  return [
    slab([
      [157, 84.6], [158, 83.6], ...bumps, [320, 83.6], [321, 84.6], [321, 92.6], [270, 92.6], [264, 94], [259, 97], [254.4, 102.8],
      [214.6, 102.4], [210, 97.2], [187.4, 97.2], [181.4, 103], [158, 103], [157, 102],
    ], FRAME_HALF, 0.016),
  ];
};

const TRIGGER_HOLE = [[182.6, 104], [187.4, 96.6], [210.4, 96.6], [214.6, 101.8], [222.4, 101.8], [222.4, 109.6], [212, 109.8], [208, 112.8], [190, 112.8], [184.6, 110.6]];
const HAND_HOLE = smoothOutline([
  [181, 120.6], [192, 120.2], [206, 120.4], [209.4, 123], [209, 130], [206.4, 140], [203.6, 150], [201, 159], [190, 156], [178, 152.6], [166, 149], [164.4, 146], [166, 140.6], [170, 134], [175.6, 125.6],
], 150);
/** 방아쇠울과 손이 들어가는 구멍을 두른 손잡이 뼈대 */
const buildHandle = () => [
  slab([
    [158, 100], [179.6, 100], [184, 93], [226, 93], [229.4, 100], [211.6, 169], [207, 168.4], [140.6, 149.6], [148, 122], [156, 113], [158.4, 107],
  ], GRIP_HALF, 0.014, [TRIGGER_HOLE, HAND_HOLE]),
  // 앞 기둥의 손가락 자리
  ...Array.from({ length: 8 }, (_, i) => {
    const [px, py] = [207.4 - i * 1.12, 127.6 + i * 4];
    return slab([[px - 0.4, py - 1.5], [px + 5.4, py - 1.3], [px + 4.6, py + 1.5], [px - 1.2, py + 1.3]], GRIP_HALF + 0.007, 0.006);
  }),
];
const buildGrip = () => [
  slab(smoothOutline([
    [157, 113.6], [166, 113.6], [177.6, 113.8], [179.6, 118], [175, 125.4], [169.4, 133.8], [165, 140.6], [163.4, 146], [162.4, 151], [160.4, 154.4],
    [150, 151.8], [140.6, 149.2], [136.4, 147], [135, 143], [135, 137], [135.2, 131], [138, 126.4], [146, 119.8],
  ], 150), 0.155, 0.055),
];

/** 방아쇠울 윗모서리와 손잡이의 은빛 선, 틀과 조준경의 밝은 모서리 */
const buildLight = () => [
  ...plate(stroke([[184.6, 112.6], [189.4, 115.4], [209, 115.4], [213, 111.8], [223.4, 111.8]], 2.4), GRIP_HALF + 0.012, 0.005),
  ...plate(rect(158, 113, 178.6, 115), 0.158, 0.005),
  ...plate(stroke([[164.6, 150.9], [205.6, 162.4]], 1), GRIP_HALF + 0.007),
  ...plate(rect(230.6, 104, 254.4, 105), MAGAZINE_HALF + 0.004),
  // 틀의 윗모서리: 솟은 자리를 따라간다
  ...plate(stroke([[159, 84.6], ...PINS.flatMap((px) => [[px - 9, 84.6], [px - 5, 82.4], [px + 5, 82.4], [px + 9, 84.6]]), [320, 84.6]], 0.8), FRAME_HALF + 0.002, 0.002),
  // 육각 홈 속의 봉과 장전 손잡이
  ...plate(rect(200.6, 67, 254, 68.6), CHANNEL_HALF + 0.006), ...plate(rect(201.4, 73, 254, 73.9), CHANNEL_HALF + 0.004),
  ...plate([[256.6, 71.4], [268.8, 71.4], [267.6, 73.2], [258, 73.2]], CHANNEL_HALF + 0.024, 0.005), ...plate(rect(270.4, 71.6, 278, 73.2), CHANNEL_HALF + 0.01),
  ...plate(rect(156, 73.6, 163.4, 74.5), RIDGE_HALF),
  // 조준경의 선과 단추
  ...plate(stroke([[219.6, 37.2], [288, 37.2], [299.4, 47.2]], 1.1), SCOPE_HALF + 0.008),
  ...plate(rect(301, 48.6, 307.2, 51), SCOPE_HALF + 0.008),
  box(216.6, 22.2, 255, 23.8, SCOPE_HALF - 0.012, 0.008),
];

/** 뒤쪽 창 속의 걸쇠 */
const buildLatch = () => [
  ...slope((s) => s.slab(rect(171.6, 56.4, 178.4, 62.6), 0.012, 0.004), 0.004),
  ...slope((s) => s.slab(smoothOutline([[181.2, 57.6], [183.6, 56.8], [186, 58], [186.6, 60], [185.4, 62], [183, 62.8], [181, 61.8]], 30), 0.014, 0.006), 0.006),
];

const buildDark = () => [
  // 몸체 위의 긴 막대
  box(170.4, 50.8, 321.6, 53.4, TOP_HALF + 0.004, 0.008),
  ...slope((s) => s.slab(smoothOutline([[171, 55.6], [180, 55.4], [186, 56], [188.8, 58.4], [188.8, 61], [186, 63.4], [180, 64], [171, 63.8]], 50), 0.006, 0.002), 0.002),
  // 육각 홈 속의 그늘과 장전 손잡이 자리
  ...plate(rect(200, 69.2, 254.6, 72.6), CHANNEL_HALF + 0.001, 0.001), ...plate(rect(200, 64.8, 282, 66.4), CHANNEL_HALF + 0.001, 0.001),
  ...plate(smoothOutline([[254.6, 69.6], [258, 66.6], [267, 65.8], [269.6, 68], [269.4, 72], [266, 73.8], [258, 73.8]], 40), CHANNEL_HALF + 0.012, 0.005),
  ...plate(rect(270, 66.4, 278.6, 73.6), CHANNEL_HALF + 0.003, 0.002),
  ...both((side) => screw(240.6, 69.4, side * CHANNEL_HALF, 0.03)), ...both((side) => screw(160.4, 70.8, side * (RIDGE_HALF - 0.004), 0.024)),
  // 틀과 손잡이 사이의 틈
  ...plate(stroke([[158, 103.6], [181.6, 103.6], [187.6, 97.8]], 1.2), GRIP_HALF + 0.004, 0.002),
  slab([[227.4, 101.4], [229.8, 101.4], [212.4, 169.8], [210.4, 169.2]], MAGAZINE_HALF - 0.008, 0.004),
  // 탄창 멈치
  slab(rect(209.4, 101.8, 223, 109), 0.075, 0.012),
  // 손잡이 밑의 검은 받침
  ...plate(stroke([[166, 153.6], [206, 165]], 3), GRIP_HALF + 0.004),
  // 탄창 앞의 검은 등
  slab([[251, 103], [256.4, 103], [238.4, 171], [236.6, 173.6], [232.6, 173.6]], MAGAZINE_HALF - 0.03, 0.02),
  // 앞손잡이 목과 밑판
  box(296, 99.6, 317.8, 102.4, FOREGRIP_HALF - 0.004, 0.006),
  slab([[292.4, 138.6], [319, 138.6], [319, 140.6], [317.4, 142.6], [295, 142.6], [292.4, 140.6]], FOREGRIP_HALF - 0.006, 0.014),
  // 총구 뿌리
  tube([[319, 0], [319, 0.125], [323, 0.125], [324, 0.115], [324, 0]], BARREL_Y),
  // 조준경 밑의 발
  slab([[297.4, 50], [322, 50.4], [322, 56.6], [320, 57.2], [299.4, 57.6], [297.4, 55.6]], SCOPE_HALF + 0.004, 0.012),
  ...plate(rect(301, 46, 306.6, 47.8), SCOPE_HALF + 0.006),
  ...[25.6, 28, 30.4, 32.8].flatMap((py) => plate(rect(230, py, 231, py + 1.2), SCOPE_HALF + 0.003, 0.001)),
  ...[223, 229].flatMap((px) => plate(rect(px, 44.6, px + 4, 45.4), SCOPE_HALF - 0.006, 0.001)),
];

/** 핀 머리와 고리 */
const buildPins = () => both((side) => PINS.flatMap((px) => [
  ring(px, 87, side * FRAME_HALF, 0.046, 0.007), screw(px, 87, side * (FRAME_HALF - 0.006), 0.046), screw(px, 87, side * (FRAME_HALF - 0.002), 0.026),
])).flat();
const buildAccent = () => [
  // 방아쇠울 안쪽의 붉은 테
  slab(stroke([[189, 112.9], [208.4, 112.9], [212.4, 109.9], [222, 109.9]], 0.9), GRIP_HALF + 0.004, 0.003),
  slab(stroke([[184.4, 109], [183, 104], [187.6, 98.4]], 0.8), GRIP_HALF + 0.002, 0.003),
  ...both((side) => screw(196, 161.6, side * (GRIP_HALF - 0.001), 0.012)),
];

const buildMagazine = () => [
  slab([[229.6, 103.2], [254, 103.2], [236, 171.6], [232.4, 175.4], [212.2, 169.8]], MAGAZINE_HALF, 0.022),
];
const buildForegrip = () => [
  slab([[291.4, 91], [320.6, 91], [320.6, 97], [317.4, 100.6], [295, 100.6], [291.4, 96.6]], FOREGRIP_HALF + 0.012, 0.024),
  slab(rect(294.6, 98, 318.4, 113), FOREGRIP_HALF - 0.018, 0.024),
  slab([[294.4, 109.6], [318, 109.6], [320, 112], [320, 138.8], [291.4, 138.8], [291.4, 112]], FOREGRIP_HALF, 0.034),
];
/** 앞손잡이 밑판에 걸린 둥근 단추 */
const buildButton = () => [
  ...plate([[300.6, 138.6], [303, 134.4], [306, 133], [310, 133], [313, 134.4], [315.4, 138.6]], FOREGRIP_HALF + 0.008, 0.005),
];
/** 앞손잡이의 둥근 단추 */
const buildBall = () => both((side) => new THREE.SphereGeometry(0.058, 28, 18).scale(1, 1, 0.55).translate(X(308.6), Y(104.8), side * (FOREGRIP_HALF - 0.022)));

/** 조준경: 뒤쪽 접안부에서 앞 기둥까지 한 덩어리로 꺾여 내려온다 */
const buildScope = () => [
  slab([
    [215, 24], [216.6, 22.4], [255, 22.4], [312, 22.4], [315.6, 27], [320, 32.4], [321, 35.4], [321, 51], [297.6, 51], [297.6, 48.4], [287, 38.4], [217, 38.4], [215, 36],
  ], SCOPE_HALF, 0.016),
];
const buildScopeLow = () => [
  slab([[215.4, 38], [287, 38], [298.4, 48], [298.4, 51], [287, 51], [280.4, 43.4], [238.4, 43.4], [238.4, 48], [236.4, 49.8], [218.6, 49.8], [215.4, 46.6]], SCOPE_HALF - 0.018, 0.012),
  // 톱니가 있는 조절 손잡이
  new THREE.CylinderGeometry(0.112, 0.112, 0.07, 40).translate(X(249.2), Y(46.4), 0),
  ...Array.from({ length: 24 }, (_, i) => new THREE.BoxGeometry(0.014, 0.058, 0.014).rotateY(Math.PI / 4)
    .translate(0.113, 0, 0).rotateY((i / 24) * 2 * Math.PI).translate(X(249.2), Y(46.4), 0)),
];
/** 밝은 덮개 */
const buildLid = () => [
  slab([[255, 23.4], [256.4, 20.8], [260, 16.6], [262, 16], [311.6, 16], [315.4, 18.4], [315.4, 22], [311, 23.6]], SCOPE_HALF + 0.004, 0.034),
];
/** 앞뒤 유리와 그 테두리 */
const buildRim = () => [
  box(312, 19, 317, 30.6, 0.1, 0.02), box(213.8, 25, 217, 36, 0.095, 0.016),
];
const buildGlass = () => [
  box(314, 20.6, 317.4, 29, 0.078, 0.01), box(213.4, 26.6, 217, 34.4, 0.074, 0.01),
];

/** 나선으로 비틀린 총구 날개 세 장과 그 앞뒤의 고리 */
const buildMuzzle = () => {
  const [from, to, inner, outer] = [X(322), X(340.4), 0.07, 0.108];
  const fin = (start) => {
    const [width, twist, steps] = [1.15, 1.9, 24];
    // 날개의 단면은 부채꼴 고리다. 바깥을 돌고 안쪽으로 되돌아온다
    const arc = Array.from({ length: 9 }, (_, i) => i / 8);
    const section = [...arc.map((t) => [t, outer]), ...[...arc].reverse().map((t) => [t, inner])];
    return prism(Array.from({ length: steps + 1 }, (_, i) => section.map(([t, r]) => {
      const angle = start + t * width - (i / steps) * twist;
      const at = from + ((to - from) * i) / steps;
      return [at * SCALE + 192, Math.sin(angle) * r, 96 - (BARREL_Y + Math.cos(angle) * r) * SCALE];
    })));
  };
  return [
    ...[0, 1, 2].map((i) => fin((i / 3) * 2 * Math.PI + 0.35)),
    pipe(338.6, 341, outer, inner - 0.004, BARREL_Y),
  ];
};
const buildBarrel = () => [pipe(322, 338, 0.066, BORE, BARREL_Y)];

const buildTrigger = () => [trigger([[189.6, 96, 11], [189, 101, 11], [188.8, 105, 11], [190, 109, 12], [191.4, 112.4, 11]], 0.056)];
/** 방아쇠에 뚫린 구멍 자리 */
const buildTriggerDots = () => both((side) => [[190, 101.2], [188.2, 105.4], [190.8, 109.2]].map(([px, py]) => screw(px, py, side * 0.0475, 0.013))).flat();

const MAGAZINE_LEAN = Math.atan2(66, 17); // 탄창의 기울기. 글자를 이 방향으로 눕힌다
/** 탄창의 이름과 둥근 표식 */
export const MAGAZINE_LABELS = [
  ['name', 27, 4.4, 229.4, 145, MAGAZINE_HALF + 0.002, MAGAZINE_LEAN], ['emblem', 6.6, 6.6, 224.4, 164.6, MAGAZINE_HALF + 0.002],
];
/** 각인과 딱지 [이름, 화소 폭, 화소 높이, 화소 x, 화소 y]. flat 은 옆면에 붙어 뒤에 [z, 기울기] 가 더 있다 */
const LABELS = {
  sheet: DECALS,
  sloped: [['model', 25, 4.3, 254, 58.8], ['bar', 23, 2.4, 216, 58.4]],
  flat: [
    ['small', 6.4, 8, 225.4, 30.4, SCOPE_HALF + 0.002], ['plate', 23, 8.2, 244.4, 30.4, SCOPE_HALF + 0.002],
    ['seven', 14.4, 9.2, 309, 39.6, SCOPE_HALF + 0.002], ['sight', 24, 3.8, 291, 25.6, SCOPE_HALF + 0.002], ...MAGAZINE_LABELS,
  ],
};
function buildDecals({ sheet, sloped, flat }) {
  const sticker = (name, width, height, side) => {
    const g = decalPlane(sheet, name, width / SCALE, height / SCALE);
    return side < 0 ? g.rotateY(Math.PI) : g; // 반대쪽에서도 글자가 뒤집히지 않게 돌려 세운다
  };
  return [
    ...sloped.flatMap(([name, width, height, px, py]) => slope((_, side) =>
      sticker(name, width, height, side).translate(X(px), (Y(py) - Y(SLOPE_PX)) / Math.cos(SLOPE), 0), 0.002)),
    ...flat.flatMap(([name, width, height, px, py, z, lean = 0]) => both((side) =>
      sticker(name, width, height, side).rotateZ(side < 0 && lean > 1 ? lean - Math.PI : lean).translate(X(px), Y(py), side * z))),
  ].map((g) => g.toNonIndexed());
}

/**
 * 변형 모델은 바꿀 표면 이름과 덧붙일 부품만 넘긴다
 * @param {object} [options]
 * @param {string} [options.stock] 개머리판 윗면
 * @param {string} [options.stockLow] 개머리판 아랫면
 * @param {string} [options.upper] 몸체의 빗면
 * @param {string} [options.body] 몸체의 아랫면과 육각 홈
 * @param {string} [options.frame] 아래 틀
 * @param {string} [options.handle] 방아쇠울과 손잡이 뼈대 (생략하면 frame)
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.magazine] 탄창
 * @param {string} [options.foregrip] 앞손잡이 (생략하면 frame)
 * @param {string} [options.scope] 조준경
 * @param {string} [options.lid] 조준경 덮개
 * @param {string} [options.muzzle] 총구 날개
 * @param {string} [options.light] 밝은 모서리와 걸쇠
 * @param {string} [options.latch] 뒤쪽 창 속의 걸쇠
 * @param {string} [options.pins] 틀을 지나는 핀
 * @param {string} [options.button] 앞손잡이 밑의 단추 (생략하면 foregrip)
 * @param {string} [options.accent] 방아쇠울 안쪽의 색 테
 * @param {string} [options.dark] 검은 부품
 * @param {typeof LABELS} [options.labels] 각인 모음과 붙일 자리
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildShingenParts({
  stock = 'lacquer', stockLow = 'black', upper = 'upper', body = 'body', frame = 'frame', handle = frame, grip = 'grip', magazine = 'magazine',
  foregrip = frame, scope = 'scope', lid = 'lid', muzzle = 'light', light = 'light', latch = light, pins = frame, button = foregrip,
  accent = 'accent', dark = 'dark', labels = LABELS, extra = [],
} = {}) {
  const parts = [
    ['stock', stock, buildStock(), 1],
    ['stock-low', stockLow, buildStockLow(), 1],
    ['upper', upper, buildUpper(), 1],
    ['body', body, buildBody(), 1],
    ['channel', body, buildChannel(), 0.6],
    ['frame', frame, buildFrame(), 1],
    ['handle', handle, buildHandle(), 1],
    ['grip', grip, buildGrip(), 0.7],
    ['magazine', magazine, buildMagazine(), 1],
    ['foregrip', foregrip, buildForegrip(), 0.8],
    ['ball', dark, buildBall(), 0.6],
    ['scope', scope, buildScope(), 1],
    ['scope-low', scope, buildScopeLow(), 0.6],
    ['lid', lid, buildLid(), 1],
    ['rim', dark, buildRim(), 0.6],
    ['glass', 'glass', buildGlass(), 1],
    ['light', light, buildLight(), 0.5],
    ['latch', latch, buildLatch(), 0.5],
    ['button', button, buildButton(), 0.8],
    ['pins', pins, buildPins(), 0.5],
    ['accent', accent, buildAccent(), 0.5],
    ['dark', dark, buildDark(), 0.6],
    ['muzzle', muzzle, buildMuzzle(), 0.5],
    ['barrel', dark, buildBarrel(), 0.5],
    ['trigger', dark, buildTrigger(), 0.4],
    ['trigger-dots', light, buildTriggerDots(), 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.016, distance: 0.24, strength: 1.7 });
  parts.push({ name: 'void', geometry: finish(plug(326, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(buildDecals(labels)), material: { surface: 'decal' } });
  return parts;
}

export async function writeShingen(outputPath) {
  const { decal, ...surfaces } = await buildShingenTextures();
  await writeModel(outputPath, 'shingen', buildShingenParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/shingen.glb');
  await writeShingen(output);
  const { size } = await stat(output);
  console.log(`models/shingen.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
