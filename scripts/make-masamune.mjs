// 아라사카 HJSH-18 마사무네 모델 만들기: 도형을 조립해 models/masamune.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:masamune 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildMasamuneTextures, DECALS } from './masamune-textures.mjs';
import { both, createShapes, decalPlane, finish, shade, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
export const SCALE = 100;
const X = (px) => (px - 192) / SCALE;
const Y = (py) => (97 - py) / SCALE;
const BORE = 76.3; // 총열 중심의 높이(화소)
const BORE_RADIUS = 0.03;
const FRAME_HALF = 0.092;
const WELL_HALF = 0.124; // 탄창이 꽂히는 자리
const SCOPE_HALF = 0.052;
export const BARREL_Y = Y(BORE);

const { slab, screw, box, rail, ring, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];

/** 앞에서 본 몸체의 오른쪽 절반 [화소 y, 좌우 절반]. 가운데가 가장 넓고 위아래로 비스듬히 좁아진다 */
const PROFILE = [[55, 0.082], [63, 0.094], [75, 0.156], [76.4, 0.156], [88, 0.106], [160, 0.106]];

/** 화소 높이에서 몸체 옆면까지의 거리 */
export function hullAt(py) {
  const i = Math.max(1, PROFILE.findIndex(([y]) => y >= py));
  const [[y0, z0], [y1, z1]] = [PROFILE[i - 1], PROFILE[i]];
  return z0 + (z1 - z0) * Math.max(0, (py - y0) / (y1 - y0));
}

/** 몸체 단면에서 화소 top 부터 bottom 까지를 앞뒤로 뽑는다. grow 만큼 옆으로 부풀린다 */
function hull(left, right, top, bottom, grow = 0, bevel = 0.006) {
  const heights = [top, ...PROFILE.map(([y]) => y).filter((y) => y > top && y < bottom), bottom];
  const half = heights.map((py) => [hullAt(py) + grow, py]);
  return rail([...half, ...half.map(([z, py]) => [-z, py]).reverse()], left, right, bevel);
}

/** 윤곽을 가로선으로 잘라 화소 top 과 bottom 사이만 남긴다 */
function clip(outline, top, bottom) {
  const cut = (points, line, keep) => points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length];
    const crossing = keep(a[1]) !== keep(b[1])
      ? [[a[0] + ((b[0] - a[0]) * (line - a[1])) / (b[1] - a[1]), line]] : [];
    return keep(a[1]) ? [a, ...crossing] : crossing;
  });
  return cut(cut(outline, top, (y) => y >= top), bottom, (y) => y <= bottom);
}

/** 비스듬한 몸체 옆면에 눕혀 붙인 얇은 판. lift 는 면에서 나온 높이 */
export function drape(outline, lift = 0.004, thickness = 0.024) {
  const bands = PROFILE.slice(1).map(([bottom], i) => clip(outline, PROFILE[i][0], bottom)).filter((band) => band.length > 2);
  return bands.flatMap((band) => sides((side) => {
    const g = slab(band, thickness / 2, 0.0015);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) {
      const py = 97 - p.getY(i) * SCALE;
      p.setZ(i, side * (hullAt(py) + lift - thickness / 2) + p.getZ(i));
    }
    return [g];
  }));
}

/** 몸체 옆면에 눕혀 붙인 각인. 반대쪽도 글자가 뒤집히지 않는다 */
function sticker(sheet, name, width, height, px, py, lift) {
  return sides((side) => {
    const g = decalPlane(sheet, name, width, height, 12);
    if (side < 0) g.rotateY(Math.PI);
    g.translate(X(px), Y(py), 0);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) p.setZ(i, side * (hullAt(97 - p.getY(i) * SCALE) + lift));
    g.computeVertexNormals();
    return [g];
  });
}

/** 몸체 옆면에 박은 납작한 나사. lift 는 면에서 나온 높이 */
export const onBody = (px, py, radius, lift) => sides((side) => [screw(px, py, side * (hullAt(py) + lift - 0.01), radius)]);

/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.004) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);

/** 위에서 아래로 갈수록 뒤로 물러나는 개머리판 끝 */
function buildButt() {
  const g = hull(33.4, 39.2, 55.4, 108, 0.004, 0.02);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const py = 97 - p.getY(i) * SCALE;
    const back = Math.max(0, (X(39.2) - p.getX(i)) * SCALE) / 5.8; // 뒤로 갈수록 1
    p.setX(i, p.getX(i) + (back * (Math.max(0, 75 - py) * 0.13 - (py > 74 && py < 80 ? 1 : 0))) / SCALE);
    if (py > 100) p.setY(i, p.getY(i) - (1 - back) * 0.014);
  }
  return [g];
}

/** 쇳빛 덮개: 뒤쪽의 높은 등과 앞으로 길게 뻗은 각진 통 */
const buildHull = () => [
  hull(39, 144.4, 55, 63.6, 0, 0.01),
  hull(39, 278, 63, 88.4),
  hull(277, 288.6, 69.8, 86, -0.008, 0.01),
  // 등 위의 얇은 판
  slab(rect(57, 54, 86, 56.5), 0.062, 0.006),
];

/** 등에 덮은 두꺼운 판 */
const buildCover = () => [
  slab([[85, 56.4], [88.6, 51.4], [90, 50.9], [144.6, 50.9], [144.6, 57.6], [126, 57.6], [124, 56.4], [104, 56.4], [102, 56], [93, 56], [91, 57.4], [86, 57.4]], 0.093, 0.012),
];

/** 옆면의 골: 넓은 홈에서 비스듬히 올라가 창까지 이어진다 */
const buildChannel = () => [
  ...drape([[74.6, 78.4], [122.4, 78.4], [136.4, 66], [146, 66], [146, 71.2], [139, 71.2], [127.4, 83.4], [77.4, 83.4]], 0.0035),
  ...drape([[73.4, 73], [85, 73], [87, 75.4], [85, 78.6], [75, 78.6], [72.6, 75.6]], 0.008),
];

/** 가운데가 볼록한 덮개의 걸쇠 */
const buildLatches = () => [51, 160, 269].flatMap((px) =>
  drape([[px, 75.4], [px + 1.6, 73], [px + 8.4, 73], [px + 10, 75.4], [px + 8.6, 78], [px + 1.4, 78]], 0.014, 0.03));

/** 무광 아랫몸체: 개머리판과 앞덮개 */
const buildBody = () => [
  slab([[38.6, 87], [201, 87], [201, 93], [138, 94], [103, 94], [100.4, 94.5], [98.2, 95.8], [96.8, 97.8], [96.4, 100.4], [96.4, 123.9], [38.6, 109.2]], 0.105, 0.012),
  slab([[198, 91], [201.6, 85.4], [287.6, 85.4], [288.2, 88], [288.2, 100.6], [286.6, 103.4], [282.6, 103.6], [280, 101.6], [278.6, 97.4], [276, 96], [262, 98.4], [243, 101.6], [234, 101.6]], 0.112, 0.012),
  // 개머리판 옆으로 서서히 솟는 둥근 자리
  ...sides((side) => [tube([[74, 0], [74, 0.004], [82, 0.036], [90, 0.052], [96, 0.056], [96, 0]], Y(106), side * 0.069)]),
];

/** 손잡이와 아래 버팀대, 방아쇠 뭉치 */
const buildFrame = () => [
  slab([
    [137, 90], [239, 90], [239, 101], [231, 104], [229, 114], [192.6, 115.6], [186, 145], [184.2, 147.8], [181.6, 148], [96, 124.2], [96, 117.6], [121, 124.6],
    [121, 118.4], [123.6, 115.4], [134.4, 106.6], [136.8, 100.4],
  ], FRAME_HALF - 0.012, 0.012, [
    [[157, 97.4], [159, 95.2], [171.6, 95.2], [173.6, 97.6], [173.6, 104], [172, 106], [158.4, 106], [157, 104.6]],
    [[150.6, 111.4], [171.8, 111.4], [174.6, 114], [168, 139.4], [140.6, 131.6], [141.8, 126.6], [145, 119.6]],
  ]),
  // 방아쇠 위의 굵은 자리
  slab([[136.4, 90], [201, 90], [201, 97.4], [175, 97.4], [172.4, 94], [158.6, 94], [153, 99.4], [137, 99.4], [136, 97.6]], FRAME_HALF + 0.018, 0.012),
  // 모서리를 크게 깎은 뒤 손잡이와 앞 기둥
  slab([[137.4, 106.6], [152.8, 106.6], [149.6, 111.2], [143.8, 119.4], [140.4, 126.6], [139.4, 132], [121.6, 126.8], [120.8, 119], [124.2, 115.4]], FRAME_HALF + 0.008, 0.034),
  slab([[174.8, 111.6], [193, 114.6], [186.4, 144.6], [184.4, 147.4], [170.4, 143.6], [168.8, 139], [173.6, 120]], FRAME_HALF + 0.008, 0.026),
];

/** 탄창이 꽂히는 자리 */
const buildWell = () => [
  slab([[190, 98], [191.4, 91.8], [194, 90.4], [237.6, 90.4], [239.4, 92], [239.4, 99.8], [238, 101.8], [234.4, 102.4], [231.8, 106], [230.2, 112], [193, 112], [190.6, 110]], WELL_HALF, 0.014),
  slab([[193, 110.4], [230.4, 110.4], [230.8, 114.8], [229.6, 116], [193, 116]], WELL_HALF + 0.01, 0.01),
];

/** 닳아서 밝아진 모서리 */
const buildEdge = () => [
  ...plate(rect(193.4, 111, 230, 113), WELL_HALF + 0.013),
  ...plate([[155.4, 105.8], [158, 106.8], [172.4, 106.8], [174.6, 104.6], [175.4, 105.6], [173.2, 108.6], [157.2, 108.6]], FRAME_HALF - 0.006, 0.02, 0.005),
  ...plate(rect(174.8, 103.6, 187.4, 105.6), FRAME_HALF + 0.012, 0.03),
  ...plate([[223.8, 108.4], [230, 108.8], [229.6, 109.8], [224.2, 109.6]], WELL_HALF + 0.003),
  ...sides((side) => [
    // 덮개의 나사와 몸체의 작은 핀
    ...[98, 130].map((px) => screw(px, 59, side * (hullAt(59) + 0.002), 0.011)),
    ...[144.5, 191.6, 233.6].map((px) => screw(px, 94, side * (px < 190 ? FRAME_HALF + 0.018 : WELL_HALF), 0.008)),
  ]),
];

/** 그늘진 틈과 구멍 */
const buildDark = () => [
  // 탄피가 나오는 창의 위쪽 틈, 장전 손잡이가 지나는 틈
  ...drape([[198, 63.4], [240.4, 63.4], [237.4, 69.4], [233.6, 71.6], [231, 71.6], [236, 66], [232, 65.6], [199, 65.6]], 0.006),
  ...drape(rect(176.6, 69.6, 192.6, 72.2), 0.0105),
  ...drape([[157, 64], [158.4, 64], [158.4, 71.8], [146, 71.8], [146, 71], [157, 71]], 0.0055),
  ...plate(rect(174.6, 97.2, 187.8, 105.8), FRAME_HALF + 0.004, 0.02, 0.002),
  ...plate([[222.6, 104.4], [225, 102.2], [231, 102.2], [230.4, 107.6], [225.4, 108], [223, 106.6]], WELL_HALF + 0.0015, 0.02, 0.001),
  ...plate([[275.6, 86], [288, 86], [288, 87.2], [279.6, 87.6], [278.4, 88.8], [276, 88.6]], 0.1135, 0.02, 0.001),
  ...sides((side) => [
    ...[98, 130].map((px) => screw(px, 59, side * (hullAt(59) - 0.002), 0.022)),
    ...[144.5, 191.6, 233.6].map((px) => screw(px, 94, side * (px < 190 ? FRAME_HALF + 0.0155 : WELL_HALF - 0.0025), 0.014)),
    // 방아쇠에 뚫린 구멍
    ...[98, 101, 104].map((py) => screw(159.4, py, side * 0.026, 0.008)),
  ]),
  // 덮개 앞쪽의 안쪽 그늘
  box(143, 57.6, 146, 62.6, 0.07, 0.004),
];

/** 창 안에 드러난 강철 */
const buildSteel = () => [
  ...drape([[168, 64.6], [198, 64.6], [198, 67], [231.6, 67], [235, 67.4], [231.8, 71], [201, 71], [197, 68.4], [169.4, 68.4], [167.6, 66.6]], 0.0085),
  ...drape([[146, 64.4], [156.8, 64.4], [156.8, 70.8], [146, 70.8]], 0.004),
  ...drape([[151.4, 66.6], [153.4, 65.4], [156.4, 65.4], [156.4, 70.2], [153, 70.2], [151.4, 69]], 0.012),
  ...drape([[237, 67], [238.6, 65.4], [240, 65.4], [239.4, 69.4], [236.6, 70.6]], 0.012),
  // 조준경이 얹히는 받침
  slab(rect(277, 65.2, 288.4, 70.6), 0.08, 0.008),
  ...sides((side) => [screw(189.6, 71.4, side * (hullAt(71.4) + 0.012), 0.014)]),
];

/** 덮개 위로 지나는 노리쇠 막대 */
const buildRod = () => [
  tube([[144, 0], [144, 0.023], [190, 0.023], [190.6, 0.029], [201, 0.029], [201.6, 0.021], [217, 0.021], [217, 0]], Y(59.8)),
  slab([[190, 62], [198.6, 57.2], [202, 57], [202, 62.4], [190, 62.6]], 0.034, 0.005),
];
const buildRodDark = () => [
  tube([[216.6, 0], [216.6, 0.024], [217.4, 0.028], [227.4, 0.028], [228.2, 0.023], [228.2, 0]], Y(59.6)),
  slab(rect(145, 62, 217, 63.6), 0.05, 0.003),
];

/** 길게 앞으로 이어진 조준경 */
const buildScope = () => [
  slab([
    [168.4, 48.6], [169.8, 45.8], [173.6, 44], [180, 43.2], [285.4, 43.2], [288.4, 45.2], [290.8, 50], [291, 65.4], [265.4, 65.4], [264.6, 60.2], [257.6, 55.6], [254.6, 53.8],
    [250.4, 55.6], [243.4, 58.4], [234.6, 58.6], [228.4, 55.4], [201, 55.4], [199.6, 54], [190.6, 54.4], [183.2, 54], [181.8, 53], [179.4, 54.4], [171.4, 54.2], [168.6, 52],
  ], SCOPE_HALF, 0.014),
  // 볼록한 아래쪽 배와 앞다리의 덧판
  slab([[230, 51], [255.6, 51], [252, 54], [243, 58], [235.4, 58.2], [231, 55.8]], SCOPE_HALF + 0.01, 0.012),
  slab([[258, 52.8], [262.6, 52.8], [276, 61], [276, 65], [266.4, 65], [265.6, 59.8], [258.8, 55.2]], SCOPE_HALF + 0.012, 0.01),
  slab([[184, 50.8], [195, 50.6], [195.4, 53.4], [193.6, 55], [184.6, 54.6]], SCOPE_HALF + 0.012, 0.01),
  slab([[219, 47.6], [227.6, 47.6], [228.4, 50], [218.4, 50]], SCOPE_HALF + 0.006, 0.006),
  slab(rect(203, 52, 216, 54.2), SCOPE_HALF + 0.006, 0.006), slab(rect(219, 52, 226, 54.2), SCOPE_HALF + 0.006, 0.006),
  // 뒤와 앞의 작은 돌기
  slab([[176.4, 44], [177.4, 40.8], [179, 40], [179.6, 44]], 0.016, 0.004),
  slab([[275.8, 44], [276, 38.2], [278.6, 37.2], [279.4, 38], [279.2, 44]], 0.016, 0.004),
];
const buildScopeDark = () => [
  ...plate([[172, 49], [262.4, 49], [277.4, 56.6], [285, 56.6], [285, 60.6], [283.4, 60.6], [283.4, 58], [277, 58], [262, 50.4], [172, 50.4]], SCOPE_HALF + 0.0025, 0.02, 0.001),
  ...plate([[261, 51.8], [262.6, 51.8], [277.4, 60.6], [276.4, 61.6]], SCOPE_HALF + 0.004, 0.02, 0.001),
];
/** 조준경 앞 돌기의 은빛 끝과 뒤쪽 렌즈 테 */
const buildScopeTips = () => [
  slab([[277, 38], [278.4, 37], [279.8, 37.6], [279.6, 40], [278, 40]], 0.018, 0.003),
];

/** 총열을 문 고리 */
const buildCollar = () => [
  tube([[287.6, 0], [287.6, 0.09], [289, 0.097], [295.4, 0.097], [297.6, 0.082], [298, 0.04], [298, 0]], BARREL_Y),
];

/** 둥근 벽의 양옆만 남긴 조각. 위아래로 뚫린 총구 덮개의 틈이 된다 */
function cage(left, right, outer) {
  return sides((side) => {
    const [half, inner] = [0.62, BORE_RADIUS + 0.004];
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outer, -half, half, false);
    shape.absarc(0, 0, inner, half, -half, true);
    const g = new THREE.ExtrudeGeometry(shape, { depth: X(right) - X(left), bevelEnabled: false, curveSegments: 14 });
    // 앞뒤(+X)로 눕히면 -Z 쪽 벽이 된다
    g.rotateY(Math.PI / 2);
    if (side > 0) g.rotateX(Math.PI);
    return [g.translate(X(left), BARREL_Y, 0)];
  });
}

/** 총열과 틈이 뚫린 총구 덮개 */
const buildBarrel = () => [
  tube([[297, 0], [297, 0.045], [329, 0.045], [329, 0]], BARREL_Y),
];
const buildBrake = () => [
  tube([[327.6, 0], [327.6, 0.052], [328.2, 0.055], [332.4, 0.055], [333, 0.049], [334, 0.049], [334, 0]], BARREL_Y),
  pipe(333.6, 339.8, 0.062, BORE_RADIUS, BARREL_Y),
  ...cage(339.4, 342.8, 0.0615), pipe(342.4, 345, 0.062, BORE_RADIUS, BARREL_Y),
  ...cage(344.6, 348, 0.0615), pipe(347.6, 350.2, 0.062, BORE_RADIUS, BARREL_Y),
  pipe(349.4, 351.6, 0.048, BORE_RADIUS, BARREL_Y),
];

/** 총구 안쪽의 검은 벽. 덮개의 틈으로도 비친다 */
const buildBore = () => [pipe(334.2, 350.6, BORE_RADIUS + 0.002, BORE_RADIUS - 0.003, BARREL_Y)];

/** 검붉은 탄창과 밑동 */
const buildMagazine = () => [
  slab([[192.6, 113], [225.8, 113], [225, 118], [216.6, 152.6], [215.4, 153.8], [213, 153.4], [211.6, 150], [188, 143], [186.8, 142]], 0.082, 0.02),
  ...plate([[195.4, 136], [205.6, 134.6], [205.6, 135.6], [195.6, 137]], 0.085, 0.02, 0.003),
];
const buildMagazineBase = () => [
  slab([[187.2, 142.6], [213.4, 146.4], [212.4, 155], [210.8, 156], [202.6, 155.6], [193.6, 152.8], [186.6, 149.2], [186.2, 147]], 0.09, 0.02),
];
const buildMagazineKnob = () => [
  ...sides((side) => [screw(199.4, 150, side * 0.092, 0.036), ring(199.4, 150, side * 0.1, 0.033, 0.005)]),
];

const buildAccent = () => [
  ...plate(rect(175.4, 99.4, 187.4, 102.8), FRAME_HALF + 0.008, 0.02, 0.003),
];

const buildTrigger = () => [
  trigger([[159.6, 94, 6], [159.2, 98, 5.8], [159.4, 102, 5.4], [161, 105, 3]], 0.03),
];

/** 기본 각인 [이름, 폭, 높이, 화소 x, 화소 y, 옆면에서 나온 높이] */
export const DEFAULT_DECALS = [
  ['model', 0.15, 0.0375, 113, 68.4, 0.0025],
  ['model', 0.15, 0.0375, 215, 97, WELL_HALF - 0.106 + 0.002],
  ['scope', 0.18, 0.0253, 278.6, 47.2, SCOPE_HALF - hullAt(47) + 0.002],
  ['marks', 0.055, 0.113, 182.6, 129, FRAME_HALF - 0.106 + 0.0105],
  ['crest', 0.04, 0.04, 41.8, 97.4, 0.0015],
];

/**
 * 변형 모델은 바꿀 표면 이름과 덧붙일 부품, 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.butt] 개머리판 끝
 * @param {string} [options.hull] 각진 덮개
 * @param {string} [options.cover] 등에 덮은 판
 * @param {string} [options.channel] 옆면의 골
 * @param {string} [options.latches] 덮개의 걸쇠
 * @param {string} [options.body] 아랫몸체와 앞덮개
 * @param {string} [options.frame] 손잡이와 버팀대
 * @param {string} [options.well] 탄창이 꽂히는 자리
 * @param {string} [options.scope] 조준경
 * @param {string} [options.magazine] 탄창
 * @param {string} [options.base] 탄창 밑동
 * @param {string} [options.accent] 방아쇠 앞의 색띠
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildMasamuneParts({
  butt = 'body', hull: shell = 'hull', cover = shell, channel = shell, latches = 'body', body = 'body', frame = 'frame', well = frame,
  scope = 'scope', magazine = 'magazine', base = magazine, accent = 'red', decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['butt', butt, buildButt(), 1],
    ['hull', shell, buildHull(), 1],
    ['cover', cover, buildCover(), 1],
    ['channel', channel, buildChannel(), 0.6],
    ['latches', latches, buildLatches(), 0.6],
    ['body', body, buildBody(), 1],
    ['frame', frame, buildFrame(), 0.8],
    ['well', well, buildWell(), 0.8],
    ['edge', 'edge', buildEdge(), 0.5],
    ['dark', 'dark', buildDark(), 0.5],
    ['steel', 'steel', buildSteel(), 0.6],
    ['rod', 'edge', buildRod(), 0.5],
    ['rod-dark', 'dark', buildRodDark(), 0.5],
    ['scope', scope, buildScope(), 0.8],
    ['scope-dark', 'dark', buildScopeDark(), 0.5],
    ['scope-tips', 'steel', buildScopeTips(), 0.4],
    ['collar', 'barrel', buildCollar(), 0.5],
    ['barrel', 'barrel', buildBarrel(), 0.5],
    ['brake', 'edge', buildBrake(), 0.5],
    ['bore', 'dark', buildBore(), 0.4],
    ['magazine', magazine, buildMagazine(), 0.8],
    ['magazine-base', base, buildMagazineBase(), 0.6],
    ['magazine-knob', 'edge', buildMagazineKnob(), 0.4],
    ['accent', accent, buildAccent(), 0.4],
    ['trigger', 'edge', buildTrigger(), 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.013, distance: 0.18, strength: 1.7 });

  parts.push({ name: 'void', geometry: finish(plug(335, BORE_RADIUS, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({
    name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => sticker(sheet, ...item))).toNonIndexed(), material: { surface: 'decal' },
  });
  return parts;
}

export async function writeMasamune(outputPath) {
  const { decal, ...surfaces } = await buildMasamuneTextures();
  await writeModel(outputPath, 'masamune', buildMasamuneParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/masamune.glb');
  await writeMasamune(output);
  const { size } = await stat(output);
  console.log(`models/masamune.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
