// DS1 펄서 모델 만들기: 도형을 조립해 models/pulsar.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:pulsar 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, decalPlane, finish, onSides, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildPulsarTextures, DECALS, PAINT_TILE } from './pulsar-textures.mjs';

// 원본 그림(384x192)의 화소 위치를 그대로 쓰고, 80화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 80;
const X = (px) => (px - 192) / SCALE;
const Y = (py) => (96 - py) / SCALE;
const STOCK_HALF = 0.15; // 개머리판의 절반 두께
const MAGAZINE_HALF = 0.1;
const BODY_HALF = 0.1; // 위아래 틀
const GUARD_HALF = 0.085;
const TUBE_PX = 56.5; // 개머리판을 지나는 둥근 통의 축
const TUBE_WIDE = 1.45; // 통을 옆으로 부풀려 개머리판 옆면 가까이 오게 한다
const COVER = { px: 62, radius: 0.1625 }; // 둥근 덮개의 중심과 반지름
const BARREL_PX = 56.8;
export const BARREL_Y = Y(BARREL_PX);
const BORE_PX = 3.2;

const { tube, slab, screw, box, rail, ring, plug, trigger } = createShapes(X, Y);

/** 화소로 적은 반지름을 모델 길이로 바꿔 만든 통 */
const round = (points, py) => tube(points.map(([px, r]) => [px, r / SCALE]), Y(py));

/** 통의 겉을 따라 휜 얇은 판. top, bottom 은 화소 높이, lift 는 통에서 띄우는 화소 */
const wrap = (left, right, top, bottom, radius, lift = 0.25) => both((side) => {
  const r = (radius + lift) / SCALE;
  const angle = (py) => Math.asin(Math.max(-1, Math.min(1, (TUBE_PX - py) / radius)));
  const [from, to] = [angle(bottom), angle(top)];
  const g = new THREE.PlaneGeometry(X(right) - X(left), 1, 1, 12);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const a = from + (p.getY(i) + 0.5) * (to - from);
    p.setXYZ(i, (X(left) + X(right)) / 2 + side * p.getX(i), Y(TUBE_PX) + Math.sin(a) * r, side * Math.cos(a) * r * TUBE_WIDE);
  }
  return g;
});

/** 총몸 뒤쪽을 감싸는 개머리판. 통이 지나는 긴 홈이 앞으로 열려 있다 */
const buildStock = () => [
  slab([
    [62, 60], [63.4, 54.6], [66.2, 49.8], [70, 45.8], [75, 42.6], [80.4, 40.8], [101, 40.6], [104, 42], [107, 43.8], [172, 43.8], [172, 49.6],
    [80, 49.6], [76.4, 50.8], [73.8, 53.2], [72.8, 56.6], [73.8, 60], [76.4, 62.4], [80, 63.6], [160, 63.6], [160, 82], [140, 82], [139, 77.6], [137, 74.4], [133, 72.6],
    [120, 72.8], [116, 73.8], [113.4, 76.2], [111.6, 80.6], [108.4, 83.2], [65, 83.2], [62.8, 81.8], [62, 79],
  ], STOCK_HALF, 0.028),
  // 탄창이 들어가는 아래쪽은 조금 더 도톰하다
  slab([[62.4, 72.4], [113.8, 72.4], [112.4, 76], [111, 80], [108, 82.8], [65.2, 82.8], [63, 81.4], [62.4, 79]], STOCK_HALF + 0.008, 0.014),
];

/** 개머리판을 지나는 통. 앞쪽 통은 화살표처럼 꺾인 이음매로 만난다 */
const buildTube = () => {
  const front = round([[152, 0], [152, 6.9], [190, 6.9], [190, 0]], TUBE_PX);
  const p = front.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    if (p.getX(i) < X(153)) p.setX(i, p.getX(i) + (Math.abs(p.getY(i) - Y(TUBE_PX)) * SCALE * 0.62) / SCALE);
  }
  return [
    round([[73, 0], [73.2, 2], [74.6, 4.4], [77, 6], [80, 6.5], [158, 6.5], [158, 0]], TUBE_PX), front,
  ].map((g) => g.scale(1, 1, TUBE_WIDE));
};
/** 통 앞쪽 끝의 굵은 고리 */
const buildSleeve = () => [
  round([[189, 0], [189, 7.6], [189.6, 8.1], [198.6, 8.1], [199.2, 7.6], [199.2, 0]], TUBE_PX).scale(1, 1, TUBE_WIDE),
];

/** 탄피가 나가는 창과 탄창 멈치 */
const buildWindow = () => [
  ...wrap(91.4, 113, 51.6, 59.2, 6.5, 0.5),
  ...onSides((half) => slab([[84, 70.4], [95.4, 70.4], [97.2, 82], [81, 82]], half, 0.005), STOCK_HALF + 0.024),
];

// 휜 탄창의 뒤쪽과 앞쪽 가장자리. 같은 차례의 점끼리 마주 본다
const curve = (points) => new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
const BACK = curve([[75.2, 74], [75.2, 86], [76, 99], [78.6, 112], [83, 126], [89.4, 139], [98.6, 151.6], [109.4, 162.2], [120.6, 169.6], [131.6, 175.2]]);
const FRONT = curve([[104.6, 74], [104.8, 84], [106, 93], [108.6, 104], [112, 115], [117.4, 126], [124.4, 134], [131.4, 139.6], [139, 144], [146.4, 148.6]]);
/** 탄창 옆면의 한 점. t 는 위에서 아래로, f 는 뒤에서 앞으로 0~1 */
const onMagazine = (t, f) => {
  const [back, front] = [BACK.getPoint(t), FRONT.getPoint(t)];
  return [back.x + (front.x - back.x) * f, back.y + (front.y - back.y) * f];
};
/** 탄창의 휜 띠 */
const band = ([t0, t1], [f0, f1], half, bevel) => {
  const steps = Math.max(1, Math.round((t1 - t0) * 34));
  const side = (f) => Array.from({ length: steps + 1 }, (_, i) => onMagazine(t0 + ((t1 - t0) * i) / steps, f));
  return slab([...side(f0), ...side(f1).reverse()], half, bevel);
};
const buildMagazine = () => [
  band([0, 0.985], [0, 0.93], MAGAZINE_HALF, 0.02),
  band([0, 1], [0.86, 1], MAGAZINE_HALF - 0.032, 0.012),
  band([0.95, 1], [0, 0.95], MAGAZINE_HALF + 0.012, 0.012),
  ...[[0.18, 0.93], [0.36, 0.9], [0.54, 0.87]].map(([f, end]) => band([0.14, end], [f, f + 0.085], MAGAZINE_HALF + 0.02, 0.014)),
  band([0.1, 0.94], [0.74, 0.88], MAGAZINE_HALF + 0.01, 0.012),
];

/** 손가락 자리가 파인 고무 손잡이 */
const buildGrip = () => [
  slab(smoothOutline([
    [139.4, 78], [146, 73], [154, 73], [159.6, 79], [161, 87], [161, 94], [157.6, 98.4], [155, 101.4], [154.6, 105.4], [151.4, 109], [150, 112.4], [149.6, 116.4], [147, 120], [146.6, 126],
    [145, 130.4], [141, 132.8], [137.4, 132.2], [130, 126.2], [122, 119], [121.4, 116], [126, 106], [133, 91.6],
  ], 130), 0.13, 0.05),
];

/** 방아쇠 뭉치와 방아쇠울 */
const GUARD = smoothOutline([
  [161.6, 90], [162, 84], [165, 80.6], [172, 80.2], [184, 80.4], [188.4, 82.6], [190.8, 87], [190.4, 92], [188, 95.4], [184, 96.4], [170, 96.4], [164.4, 95.4], [162.2, 93.4],
], 80);
const buildReceiver = () => [
  slab([
    [155, 64], [161.6, 64], [168, 68.4], [171, 66.6], [175, 65.4], [181.6, 65.4], [184.6, 67.2], [190, 66], [200, 64], [200, 80], [195.6, 84], [195.6, 98.6], [193, 101.6], [188.6, 101.8],
    [185.4, 99.6], [170, 99.6], [164, 98.4], [160.4, 95.4], [159, 90], [159, 80], [155, 78],
  ], GUARD_HALF, 0.012, [GUARD]),
  slab([[157, 65], [161.4, 65], [168.4, 70], [171, 67.6], [181, 67], [184, 70.4], [189, 76], [186.4, 78.2], [161.6, 78.2], [157, 73.6]], GUARD_HALF + 0.022, 0.012),
  slab([[186.6, 95.4], [195.2, 95.4], [195.2, 99], [193, 101.2], [188.8, 101.4], [186, 99]], GUARD_HALF + 0.014, 0.01),
];

/** 방아쇠 뭉치 위에 덧댄 조각들 */
const buildCatch = () => [
  slab([[189, 66.4], [199.4, 66.4], [199.4, 75.4], [191.6, 75.4], [187.6, 71]], GUARD_HALF + 0.028, 0.012),
  slab([[171, 66.6], [175, 65.8], [181, 65.8], [184, 68], [184, 77], [177.6, 77.6], [177, 73.4], [170.6, 73.4], [169, 69.4]], GUARD_HALF + 0.028, 0.01),
];

/** 둥근 덮개 단면 [z, 화소 y]. bottom 까지 옆면이 곧게 내려온다 */
const coverSection = (bottom) => [
  ...Array.from({ length: 19 }, (_, i) => {
    const a = (i / 18) * Math.PI;
    return [Math.cos(a) * COVER.radius, COVER.px - Math.sin(a) * COVER.radius * SCALE];
  }),
  [-COVER.radius, bottom], [COVER.radius, bottom],
];
const buildCover = () => [
  rail(coverSection(63), 200.4, 235, 0.014),
  box(200.4, 61, 220, 81.6, COVER.radius - 0.004, 0.01),
];

/** 덮개의 둥근 면에 붙은 것을 바깥으로 기울여 놓는다. py 는 옆에서 본 높이 */
const onCover = (make, px, py, lift = 0) => both((side) => {
  const a = Math.asin(((COVER.px - py) / SCALE) / COVER.radius);
  const r = COVER.radius + lift;
  const g = make();
  if (side < 0) g.rotateY(Math.PI);
  g.rotateX(-side * a);
  return g.translate(X(px), Y(COVER.px) + Math.sin(a) * r, side * Math.cos(a) * r);
});
const disc = (radius, height) => () => new THREE.CylinderGeometry(radius, radius, height, 24).rotateX(Math.PI / 2);
const COVER_SCREWS = [206, 229.2];

/** 덮개를 둘러싼 위쪽 틀: 뒤에서 낮게 오다가 비스듬히 올라 앞 기둥으로 내려온다 */
const buildUpper = () => [
  slab([
    [173.6, 43], [234.6, 43], [239, 41.4], [257.4, 31.2], [260.4, 30], [276, 30], [276, 52], [262.6, 52], [262.6, 41.6], [260.8, 41.6], [246.6, 50.8], [243.4, 53], [235.4, 53], [235.4, 47.6], [173.6, 47.6],
  ], BODY_HALF, 0.014),
  slab([[194, 42.4], [233, 42.4], [233, 44], [194, 44]], BODY_HALF - 0.03, 0.004),
];

/** 아래쪽 틀: 탄창 멈치 자리에서 비스듬히 올라 앞 기둥까지 이어진다 */
const buildLower = () => [
  slab([
    [196, 64], [234, 64], [236, 66.6], [243.6, 66.6], [248, 71], [268, 71], [268, 60], [276, 60], [276, 78.4], [267, 79], [248.4, 79], [221.4, 96.8], [196, 96.8],
  ], BODY_HALF, 0.014),
  slab([[235.6, 68.6], [242.6, 68.6], [247, 73], [267, 73], [267, 76.6], [247.8, 76.6], [235.6, 84.6]], BODY_HALF + 0.012, 0.01),
  slab([[195.6, 90.8], [221.4, 90.8], [224.6, 93.4], [220.6, 97.4], [195.6, 97.4]], 0.128, 0.012),
  // 조정 단추를 둘러싼 네모 테
  slab([[220.4, 62.8], [235.2, 62.8], [235.2, 79.4], [220.4, 79.4]], 0.138, 0.01),
];

/** 위에 얹은 손잡이 겸 조준대 */
const buildHandle = () => [
  slab([
    [171.4, 44], [171, 36], [173.8, 33], [179.4, 29.6], [179.4, 24.8], [276, 24.8], [276, 31], [260, 31], [254, 34.6], [250, 32.8], [196.6, 32.8], [193.8, 34.4], [192.8, 37.4], [192.8, 44],
  ], 0.06, 0.012),
  slab([[172, 43.6], [172, 37], [174.4, 34], [180, 31], [192, 31.4], [192, 35.4], [181.6, 35.4], [181.6, 41.8], [192, 41.8], [192, 43.6]], 0.082, 0.01),
  box(179, 22.8, 275.6, 25.4, 0.046, 0.008),
];

/** 조준대 앞뒤의 가늠쇠와 가늠자 */
const buildSights = () => [
  slab([[176.2, 27.4], [175.8, 24.6], [176.6, 21], [177.8, 16.4], [178.8, 16.4], [178.8, 21], [179.6, 27.4]], 0.014, 0.004),
  slab([[274, 26.4], [274.4, 22.6], [275.6, 19.4], [277.2, 19.4], [278.2, 22], [277.6, 26.4]], 0.014, 0.004),
  ...both((side) => slab([[175.6, 27.4], [175.8, 23], [177.2, 21], [179, 23], [179.6, 27.4]], 0.009, 0.003).translate(0, 0, side * 0.042)),
  ...both((side) => slab([[273.8, 26.4], [274.2, 21.4], [276, 20], [278, 21.6], [278, 26.4]], 0.009, 0.003).translate(0, 0, side * 0.042)),
  box(175.4, 25.6, 180, 28.4, 0.052, 0.006), box(273.6, 24.8, 278.2, 27.4, 0.052, 0.006),
];

/** 뒤로 휜 장전 손잡이 */
const buildHook = () => [
  slab(smoothOutline([
    [152.2, 45.4], [152.2, 38], [153.6, 33.6], [156.4, 30.4], [159.4, 29], [161, 29.4], [158.8, 31.6], [156.8, 34.6], [156, 38], [157, 41.6], [159, 45.4],
  ], 60), 0.045, 0.014),
];

/** 총열: 끝을 비스듬히 잘라 아래쪽이 더 길다 */
const buildBarrel = () => {
  const g = round([
    [286, BORE_PX], [243, BORE_PX], [243, 4.9], [243.8, 5.4], [295.6, 5.4], [296, 4.8], [297.6, 4.8], [298, 5.4], [301.8, 5.4], [302.2, 4.8], [303.8, 4.8], [304.2, 5.4],
    [321.4, 5.4], [322, 4.8], [322, BORE_PX + 0.5], [321.4, BORE_PX], [286, BORE_PX],
  ], BARREL_PX);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    if (p.getX(i) > X(320)) p.setX(i, p.getX(i) - ((p.getY(i) - BARREL_Y) * SCALE + 5.4) * (13.4 / 10.8) / SCALE);
  }
  return [g];
};

/** 총열을 잡아 주는 앞 기둥의 고리 */
const buildClamp = () => [
  round([[267.4, 5], [267.4, 8.4], [268, 9], [275.8, 9], [276.4, 8.4], [276.4, 5]], BARREL_PX),
];

/** 앞 손잡이와 그 뒤를 받치는 뼈대 */
const buildForegrip = () => [
  slab([
    [276.8, 71], [295, 71], [295, 77.2], [291.4, 77.8], [289.2, 80], [288.6, 84], [289.8, 88.6], [289, 92], [288.4, 95.4], [289.8, 99], [290, 104], [291, 109], [293, 113.4], [292.4, 116.8], [289.6, 118.4], [286.4, 116.4],
    [281, 106.4], [276, 97.6], [274.4, 91], [274.6, 82],
  ], 0.1, 0.032),
];
const buildSpine = () => [
  slab([[267, 77], [277.6, 77], [276.6, 90], [278, 97], [284, 107], [289, 116.6], [287.4, 118], [283.6, 116.2], [280, 110], [277, 104.4], [274, 103.4], [271.4, 100], [269.4, 91]], 0.075, 0.014),
];

/** 밝은 강철: 멈치, 나사, 연결봉, 단추, 리벳 */
const buildSteel = () => [
  // 손잡이 위 쐐기와 큰 나사
  ...onSides((half) => slab([[151.8, 80], [156, 81.2], [159.4, 83], [159.4, 88], [157.4, 88], [153, 84]], half, 0.004), 0.152),
  ...both((side) => ring(156.2, 77.2, side * 0.158, 0.032, 0.01)),
  ...both((side) => screw(156.2, 77.2, side * 0.152, 0.024)),
  ...[[160.2, 70.4, 0.016], [169.8, 72.4, 0.02], [175.4, 71, 0.024]].flatMap(([px, py, r]) => both((side) => screw(px, py, side * (GUARD_HALF + 0.03), r))),
  ...both((side) => screw(195, 70, side * (GUARD_HALF + 0.03), 0.022)),
  ...both((side) => screw(189.4, 98.4, side * (GUARD_HALF + 0.016), 0.018)),
  ...onSides((half) => box(195.8, 85, 199, 89.4, half, 0.003), 0.132),
  ...onSides((half) => box(200.8, 73, 213.6, 75.4, half, 0.003), COVER.radius + 0.006),
  ...onSides((half) => box(183, 39.4, 193, 41.4, half, 0.003), 0.086),
  // 총열 아래 연결봉
  round([[233, 0], [233, 1.8], [243, 1.8], [243.6, 2.6], [246, 2.6], [246.6, 1.8], [246.6, 0]], 64.6),
  round([[262, 0], [262, 2], [269, 2], [269, 0]], 64.4),
  ...[[264, 35.6], [271.2, 38]].flatMap(([px, py]) => both((side) => screw(px, py, side * BODY_HALF, 0.017))),
  ...both((side) => screw(272.2, 73.4, side * BODY_HALF, 0.02)),
  ...[82.2, 87.4, 93].flatMap((px) => both((side) => screw(px, 85, side * (MAGAZINE_HALF + 0.001), 0.015))),
  ...COVER_SCREWS.flatMap((px) => onCover(disc(0.016, 0.02), px, 54, -0.004)),
];
const buildButton = () => [
  ...onSides((half) => box(224.4, 64.4, 230.8, 70, half, 0.004), 0.162),
  ...onSides((half) => box(224, 74.2, 231, 75.8, half, 0.003), 0.146),
];

/** 어두운 틈: 통이 지나는 홈, 창의 테두리, 덮개 속, 네모 홈, 총열 뿌리, 방아쇠 */
const buildDark = () => [
  box(72, 48, 172, 65, 0.075, 0.01),
  ...wrap(90.4, 113.8, 50.8, 60.2, 6.5, 0.2),
  ...wrap(173, 182.6, 51.4, 57.2, 6.9, 0.2),
  ...onSides((half) => slab([[83, 69.4], [96.4, 69.4], [98.2, 83], [80, 83]], half, 0.003), STOCK_HALF + 0.012),
  box(172, 46, 236, 66, 0.088, 0.01),
  round([[230, 0], [230, 4.4], [246, 4.4], [246, 0]], BARREL_PX),
  ...onSides((half) => slab([[200.6, 68], [213.8, 68], [214.8, 70.4], [213.6, 73.2], [200.6, 73.2]], half, 0.002), COVER.radius - 0.001),
  ...onSides((half) => box(222, 63.8, 233.8, 78, half, 0.003), 0.142),
  box(200, 81, 220.2, 91.4, 0.112, 0.006),
  ...[206, 214.6].map((px) => box(px - 1.1, 82, px + 1.1, 91, 0.13, 0.006)),
  ...onSides((half) => slab([[183.4, 71], [186.4, 69.4], [191.6, 75.4], [189.6, 77.8]], half, 0.002), GUARD_HALF + 0.032),
  ...both((side) => screw(156.4, 77, side * (0.15 - 0.008), 0.058)),
  ...COVER_SCREWS.flatMap((px) => onCover(disc(0.031, 0.02), px, 54, -0.007)),
  ...both((side) => screw(265.4, 43.4, side * (BODY_HALF - 0.008), 0.024)),
  box(262.6, 45, 268.4, 52, BODY_HALF + 0.004, 0.004),
  slab([[247, 68.6], [250, 66.4], [253, 66.4], [255, 67.8], [269, 67.8], [269, 71.6], [248, 71.6]], 0.06, 0.006),
];
const buildTrigger = () => [
  trigger([[168, 77, 9.6], [167.6, 83, 8.6], [169, 88, 7], [171.6, 92, 5.4], [173.2, 95, 3.6]], 0.056, [30, 20]),
];

/** 덮개의 둥근 면에 휘어 붙는 이름 각인과 앞쪽 틀의 모델 이름 */
const buildDecals = () => {
  const curved = (name, width, height, px, py) => both((side) => {
    const g = decalPlane(DECALS, name, width, height, 8);
    const p = g.getAttribute('position');
    const [middle, r] = [Math.asin((COVER.px - py) / SCALE / COVER.radius), COVER.radius + 0.002];
    for (let i = 0; i < p.count; i += 1) {
      const a = middle + p.getY(i) / r;
      p.setXYZ(i, X(px) + side * p.getX(i), Y(COVER.px) + Math.sin(a) * r, side * Math.cos(a) * r);
    }
    g.computeVertexNormals();
    return g;
  });
  const flat = (name, width, height, px, py, z) => both((side) => {
    const g = decalPlane(DECALS, name, width, height);
    if (side < 0) g.rotateY(Math.PI);
    return g.translate(X(px), Y(py), side * z);
  });
  return [...curved('maker', 0.21, 0.0246, 217.6, 53.4), ...flat('model', 0.2, 0.0375, 210.2, 78.4, COVER.radius - 0.002)].map((g) => g.toNonIndexed());
};

/**
 * 변형 모델은 바꿀 표면 이름만 넘긴다
 * @param {object} [options]
 * @param {string} [options.stock] 개머리판
 * @param {string} [options.tube] 개머리판을 지나는 통
 * @param {string} [options.window] 탄피 창과 탄창 멈치
 * @param {string} [options.magazine] 탄창
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.receiver] 방아쇠 뭉치와 방아쇠울
 * @param {string} [options.catch] 방아쇠 뭉치에 덧댄 조각
 * @param {string} [options.sleeve] 통 앞쪽 끝의 굵은 고리
 * @param {string} [options.clamp] 총열을 잡는 고리
 * @param {string} [options.cover] 둥근 덮개
 * @param {string} [options.body] 위아래 틀
 * @param {string} [options.handle] 위에 얹은 조준대
 * @param {string} [options.foregrip] 앞 손잡이
 * @param {string} [options.barrel] 총열
 * @param {string} [options.steel] 나사와 연결봉
 * @param {number} [options.paint] 칠한 부품(개머리판, 손잡이 둘, 틀, 조준대, 고리)의 질감 크기
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildPulsarParts({
  stock = 'stock', tube: pipeSurface = 'barrel', window: port = 'cover', magazine = 'magazine', grip = 'grip', receiver = 'receiver', catch: latch = receiver, sleeve = 'barrel',
  clamp = receiver, cover = 'cover', body = 'body', handle = 'body', foregrip = 'stock', barrel = 'barrel', steel = 'steel', paint, extra = [],
} = {}) {
  const parts = [
    ['stock', stock, buildStock(), paint ?? 1],
    ['tube', pipeSurface, buildTube(), 1],
    ['window', port, buildWindow(), 0.5],
    ['magazine', magazine, buildMagazine(), 1],
    ['grip', grip, buildGrip(), paint ?? 0.6],
    ['receiver', receiver, buildReceiver(), 0.5],
    ['catch', latch, buildCatch(), paint ?? 0.5],
    ['sleeve', sleeve, buildSleeve(), paint ?? 1],
    ['cover', cover, buildCover(), 1],
    ['upper', body, buildUpper(), paint ?? 1],
    ['lower', body, buildLower(), paint ?? 1],
    ['handle', handle, buildHandle(), paint ?? 1],
    ['sights', 'dark', buildSights(), 0.5],
    ['hook', barrel, buildHook(), 0.5],
    ['barrel', barrel, buildBarrel(), 1],
    ['clamp', clamp, buildClamp(), paint ?? 0.5],
    ['foregrip', foregrip, buildForegrip(), paint ?? 0.6],
    ['spine', receiver, buildSpine(), 0.6],
    ['steel', steel, buildSteel(), 0.5],
    ['button', cover, buildButton(), 0.5],
    ['trigger', cover, buildTrigger(), 0.5],
    ['dark', 'dark', buildDark(), 0.5],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  // 가는 통에 줄무늬 그늘이 지지 않게 촘촘한 칸으로 굽는다
  shade(parts.map((part) => part.geometry), { cell: 0.015, distance: 0.26, strength: 1.9 });

  parts.push({ name: 'void', geometry: finish(plug(287, (BORE_PX + 0.1) / SCALE, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(buildDecals()), material: { surface: 'decal' } });
  return parts;
}

/** 버즈소: 청록 바탕에 황토색 얼룩무늬. 얼룩 자리를 원본에 맞추려고 질감 한 장으로 총 전체를 덮는다 */
export const buildBuzzsawParts = () => buildPulsarParts({
  stock: 'camo', grip: 'camo', catch: 'camo', sleeve: 'camo', clamp: 'camo', body: 'camo', handle: 'camo', foregrip: 'camo', paint: PAINT_TILE,
});

export async function writePulsar(outputPath) {
  const { decal, ...surfaces } = await buildPulsarTextures();
  await writeModel(outputPath, 'pulsar', buildPulsarParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/pulsar.glb');
  await writePulsar(output);
  const { size } = await stat(output);
  console.log(`models/pulsar.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
