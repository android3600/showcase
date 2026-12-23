// 밀리테크 헤라클레스 3AX 모델 만들기: 도형을 조립해 models/hercules-3ax.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:hercules 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildHerculesTextures, DECALS } from './hercules-textures.mjs';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';

// 그림(400x200)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 200) / SCALE;
export const Y = (py) => (100 - py) / SCALE;
const BARREL_PX = 86.9;
export const BARREL_Y = Y(BARREL_PX);
const SLEEVE = 0.132; // 굵은 총열의 반지름
const BORE = 0.078;
const BODY = 0.135; // 몸체 두께의 절반
const RECESS = 0.12; // 몸체 옆의 파인 띠
const BLOCK = 0.128; // 총열을 무는 가운데 틀
const COVER = 0.088; // 윗덮개
const MAGAZINE = 0.145;
const GUARD = 0.04;
const [EYE_PX, LAMP_PX, LENS_PX] = [36.6, 55, 50.6]; // 접안부, 아래 통, 앞 렌즈의 높이

const { slab, screw, box, rail, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
/** 오른쪽 절반의 단면 [z, 화소 y] 을 좌우로 펼친다 */
const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.003) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);
/** 나사 둘레의 가는 고리. 수가 많아 면을 아낀다 */
const washer = (px, py, z, radius) => new THREE.TorusGeometry(radius, 0.0035, 5, 16).translate(X(px), Y(py), z);
/** 두 점을 잇는 곧은 띠의 윤곽 */
function strip([x0, y0], [x1, y1], width) {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const [nx, ny] = [(-(y1 - y0) / length) * width / 2, ((x1 - x0) / length) * width / 2];
  return [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]];
}

/** 어깨에 대는 판 */
const buildPad = () => [
  slab([[40, 67.4], [41.2, 66.2], [45.4, 66.2], [46.6, 67.4], [46.6, 119.6], [40.6, 119.6], [40, 118.6]], 0.142, 0.014),
  // 어깨에 닿는 면의 미끄럼 막이 턱
  ...Array.from({ length: 12 }, (_, i) => slab(rect(39.3, 69.6 + i * 4, 41, 71.8 + i * 4), 0.118, 0.005)),
];

/** 몸체 단면: 비스듬한 등, 옆으로 파인 띠 */
const SHOULDER = [[0.062, 67.4], [BODY, 76.2], [BODY, 77], [RECESS, 78.2], [RECESS, 93]];

/** 몸체: 뒤에서 가운데 틀까지 이어지는 긴 상자 */
const buildBody = () => [
  rail(mirrored(SHOULDER), 86.6, 204, 0.004),
  // 등의 턱
  slab([[86.6, 64.8], [88, 64], [97, 64], [99.4, 68.4], [86.6, 68.4]], 0.07, 0.006),
  slab([[160.6, 68.4], [162.4, 64.8], [176.6, 64.8], [178.4, 66.8], [204, 66.8], [204, 68.4]], 0.07, 0.006),
  // 아래 옆면. 뒤로 갈수록 깊어진다
  slab([[86.6, 92], [204, 92], [204, 109.4], [127.4, 109.4], [98, 118.4], [86.6, 118.4]], BODY, 0.01),
];
/** 개머리 */
const buildStock = () => [
  rail(mirrored([[0.056, 67.8], [BODY - 0.008, 76.4], [BODY - 0.008, 77], [RECESS - 0.008, 78.2], [RECESS - 0.008, 93]]), 46, 85, 0.004),
  slab([[82, 68.6], [84.2, 64.6], [85.4, 64.6], [85.4, 68.6]], 0.064, 0.005),
  slab([[46.6, 73.4], [55, 73.4], [57.6, 76.4], [57.6, 88], [56, 91.4], [46.6, 91.4]], BODY, 0.01),
  slab(rect(47.4, 93, 84.4, 118.2), BODY - 0.004, 0.01),
  ...plate(rect(49.4, 104.8, 82.4, 116.4), BODY + 0.004, 0.02, 0.005),
];

/** 몸체 옆을 앞뒤로 지나는 검은 띠 */
const buildBand = () => [
  ...plate(rect(57.8, 78.5, 85, 91.8), RECESS - 0.006, 0.02, 0.002),
  ...plate(rect(87, 78.5, 203.6, 91.8), RECESS + 0.002, 0.02, 0.002),
];

/** 어두운 틈과 그늘 */
const buildDark = () => [
  slab(rect(83, 70, 88, 117.6), 0.115, 0.004),
  slab(rect(46, 90, 86, 94), 0.12, 0.003),
  slab(rect(97, 66, 163, 68.4), 0.046, 0.004),
  slab(rect(203, 70, 206, 108), 0.108, 0.003),
  ...plate(rect(49.4, 95, 82.4, 103.4), BODY - 0.002, 0.012, 0.002),
  // 윗덮개 밑의 그늘과 앞머리 받침
  slab([[190, 50.6], [250, 50.6], [256, 57], [343, 57], [348, 60], [348, 72.6], [253, 72.6], [250, 68], [190, 66]], 0.044, 0.004),
  // 받침 옆의 긴 홈
  ...plate([[276, 66], [279, 64.4], [339, 64.4], [342, 66], [339, 67.2], [279, 67.2]], 0.0685, 0.012, 0.002),
  // 가운데 틀의 창 속
  ...plate(rect(208.4, 69.8, 239.6, 78.6), BLOCK + 0.001, 0.012, 0.002),
  ...plate([[205, 81], [208, 81], [208, 86], [205, 86]], BLOCK + 0.006, 0.014, 0.002),
  // 방아쇠 틀 위의 틈
  ...plate(rect(178, 111.4, 198, 112.8), GUARD + 0.0215, 0.012, 0.001),
  // 탄창과 틀 사이
  slab(rect(206, 99, 250, 106), 0.085, 0.004),
];

/** 등의 접이식 가늠자와 검은 부품 */
const buildSight = () => [
  slab([[129.6, 68], [130.6, 64.4], [132, 62.2], [134.4, 61.4], [140.8, 61.4], [143, 63], [142.4, 65], [143.4, 68]], 0.036, 0.006),
  ...sides((side) => [new THREE.CylinderGeometry(0.018, 0.018, 0.016, 20).rotateX(Math.PI / 2).translate(X(137), Y(64.6), side * 0.04)]),
  box(133.4, 59.8, 135.4, 62.4, 0.012, 0.003),
];

/** 총열을 무는 가운데 틀 */
const buildBlock = () => [
  rail(mirrored([[0.075, 66], [BLOCK, 68.6], [BLOCK, 80.6], [BLOCK + 0.026, 82.6], [BLOCK + 0.026, 84.6], [0.146, 87], [0.142, 92], [0.122, 95.4], [0.112, 96.4], [0.112, 100.6]]), 204.6, 257, 0.005),
  ...plate(rect(243, 69.6, 252.6, 79.4), BLOCK + 0.007, 0.02, 0.005),
  ...plate(rect(208, 97, 250, 100), 0.118, 0.02, 0.004),
];

/** 창 안의 연둣빛 관과 테: 산성 탄이 지나는 길 */
const FRAME = [[208.6, 70], [239.4, 70], [239.4, 78.4], [208.6, 78.4]];
const HOSES = [
  [[209.4, 77], [211.4, 74.6], [213.4, 72], [215.4, 73], [216.4, 75.4], [220, 76.4], [226, 76.2], [229, 74.6]],
  [[210, 72.4], [212.4, 74.8], [215.4, 76.8]],
  [[231, 71.6], [234, 71.8], [235.6, 73.6], [236, 75.8], [238.6, 76.8]],
];
const buildLime = () => [
  ...FRAME.flatMap((point, i) => plate(strip(point, FRAME[(i + 1) % 4], 1), BLOCK + 0.008, 0.022, 0.003)),
  ...HOSES.flatMap((points) => sides((side) => {
    const path = new THREE.CatmullRomCurve3(points.map(([px, py]) => new THREE.Vector3(X(px), Y(py), side * (BLOCK + 0.002))), false, 'centripetal');
    return [new THREE.TubeGeometry(path, 24, 0.0065, 8)];
  })),
  slab(rect(203.6, 101.4, 216, 104.4), 0.092, 0.005),
];

/** 은빛 띠, 나사, 이음 고리 */
const SCREWS = [
  // [화소 x, 화소 y, 옆면 위치, 반지름]
  [62, 80.4, RECESS - 0.008, 0.017], [91.6, 80.4, RECESS, 0.017], [136.4, 80.4, RECESS, 0.017], [168.6, 80.4, RECESS, 0.017],
  [100, 97, BODY, 0.016], [92.8, 111, BODY, 0.016], [139.4, 104.4, BODY, 0.016], [192.4, 104.8, BODY, 0.016],
  [211.6, 83.2, BLOCK + 0.024, 0.014], [243, 82.8, BLOCK + 0.024, 0.012], [247.6, 83.6, BLOCK + 0.024, 0.014],
  [215, 39, COVER, 0.014], [216.4, 47.8, COVER, 0.014], [252.6, 45.6, COVER, 0.014], [252.6, 52.2, 0.08, 0.012],
  [340.4, 45.6, COVER, 0.014], [340.8, 52.2, 0.08, 0.012], [197.4, 55.6, 0.072, 0.016], [236.6, 55.6, 0.072, 0.016],
  [153.4, 120.6, 0.05, 0.014], [157.6, 119.6, 0.05, 0.011], [187.4, 119.4, GUARD, 0.012], [181.8, 133.2, GUARD - 0.004, 0.012],
];
const buildSteel = () => [
  ...SCREWS.flatMap(([px, py, z, radius]) => sides((side) => [screw(px, py, side * (z - 0.003), radius * 0.7), washer(px, py, side * z, radius)])),
  // 창 속의 작은 부품
  ...plate(rect(218.6, 71.8, 229, 73.8), BLOCK + 0.006, 0.016, 0.002),
  ...plate(rect(230, 75, 234, 77.2), BLOCK + 0.006, 0.016, 0.002),
  slab(rect(218, 101.8, 231, 103.6), 0.09, 0.004), slab(rect(236, 101.8, 246, 103.6), 0.09, 0.004),
  // 총열 뒤쪽의 목
  tube([[256.6, 0.11], [256.6, 0.146], [257.2, 0.149], [259.4, 0.147], [261, 0.138], [261, 0.11]], BARREL_Y),
];
const buildBright = () => [
  // 가운데 틀 위의 곧은 띠
  slab(rect(205, 60.2, 255, 62.6), 0.056, 0.006),
  slab(rect(212.6, 64.8, 240, 66.6), 0.074, 0.005),
];

/** 윗덮개: 뒤쪽의 두툼한 판과 앞으로 길게 뻗은 각진 통 */
const COVER_SECTION = mirrored([[0.052, 36.6], [COVER, 40], [COVER, 49.4], [0.08, 50.4], [0.08, 55.4], [0.066, 57.4]]);
const buildCover = () => [
  slab([[184, 29.8], [200.5, 29.8], [206.4, 34.6], [216.4, 35.6], [218, 37], [219.4, 50.4], [179, 50.4], [179, 44], [184, 43.4]], COVER - 0.002, 0.014),
  rail(COVER_SECTION, 254, 337, 0.004),
  // 뒤쪽 아래는 비스듬히 잘려 있다
  slab([[219.8, 37], [220.6, 36.6], [255, 36.6], [255, 57.2], [252, 56], [243.4, 50.2], [221, 50.2]], 0.06, 0.006),
  rail(mirrored([[0.052, 36.6], [COVER, 40], [COVER, 50.2]]), 220.4, 255, 0.004),
  // 앞 끝의 비스듬한 면
  slab([[336, 36.6], [339.6, 36.6], [344.4, 41], [347.2, 46], [347.4, 57], [336, 57]], 0.079, 0.012),
];

/** 덮개를 떠받치는 어두운 받침과 레일 */
const buildMount = () => [
  slab([[189.6, 51.6], [241, 51.6], [250, 59.6], [189.6, 59.6]], 0.072, 0.008),
  slab([[177.6, 61.4], [180, 60], [206, 60], [206, 66.8], [177.6, 66.8]], 0.062, 0.006),
  slab([[250, 59.4], [343, 59.4], [345, 61], [345, 70.6], [257, 70.6], [250, 66]], 0.068, 0.006),
  // 아래 통을 무는 네모난 틀
  slab(rect(178.6, 50.4, 190.4, 60.4), 0.076, 0.006),
  // 앞머리의 톱니 손잡이
  ...[344, 347, 350].map((px, i) => box(px, 64.4 - (i % 2), px + 2.2, 70.6 + (i % 2), 0.046, 0.004)),
  ...[294, 330].map((px) => plate(rect(px, 57.4, px + 7, 59.6), 0.074, 0.02, 0.003)).flat(),
];

/** 조준 장치: 접안부, 은빛 통, 아래의 검은 통, 앞 렌즈 */
const buildScope = () => [
  tube([[153, 0.044], [153, 0.06], [154, 0.064], [160, 0.064], [160.6, 0.058], [163, 0.058], [163.6, 0.064], [168, 0.064], [168, 0.044], [153, 0.044]], Y(EYE_PX + 4)),
  slab([[160, 33], [170, 31], [170, 46], [160, 46.6]], 0.05, 0.008),
  tube([[168.6, 0], [168.6, 0.05], [169.4, 0.056], [172.4, 0.056], [173, 0.05], [174.6, 0.05], [175.2, 0.057], [179.6, 0.057], [179.6, 0]], Y(LAMP_PX)),
  tube([[343, 0], [343, 0.086], [350.4, 0.09], [353, 0.084], [354, 0.074], [354, 0.06], [351, 0.058], [351, 0]], Y(LENS_PX)),
];
const buildCanister = () => [
  tube([[167, 0], [167, 0.06], [168, 0.066], [187, 0.066], [189, 0.058], [189, 0]], Y(EYE_PX)),
];
const buildLens = () => [
  tube([[156, 0.045], [156, 0]].reverse(), Y(EYE_PX + 4)),
  tube([[351.2, 0.058], [352.4, 0.034], [352.8, 0]], Y(LENS_PX)),
];
/** 접안부에서 늘어져 몸체로 들어가는 전선 */
const buildCable = () => [
  [[169, 31.6, 0.02], [164, 30, 0.045], [159.4, 31.6, 0.066], [157.8, 37, 0.076], [159.6, 45, 0.074], [163, 54, 0.062], [166.4, 66, 0.045]],
  [[170, 49.6, 0.03], [164, 49.8, 0.05], [158.8, 52.4, 0.058], [158, 57, 0.058], [160.6, 62, 0.054], [163.4, 66, 0.045]],
].flatMap((points) => sides((side) => {
  const path = new THREE.CatmullRomCurve3(points.map(([px, py, z]) => new THREE.Vector3(X(px), Y(py), side * z)), false, 'centripetal');
  return [new THREE.TubeGeometry(path, 28, 0.0125, 10)];
}));

/** 굵은 총열. 앞 끝은 둥글게 오므라든다 */
const buildSleeve = () => [
  tube([[259, SLEEVE - 0.004], [351, SLEEVE - 0.004], [354.6, 0.126], [357.4, 0.115], [359.2, 0.101], [360, 0.09], [360, BORE + 0.004], [359.6, BORE], [330, BORE]], BARREL_Y),
];
/** 총구 안쪽의 고리와 여섯 줄의 골 */
const buildLiner = () => [
  tube([[352, BORE - 0.012], [353, BORE - 0.012], [354, BORE + 0.001]], BARREL_Y),
  tube([[330, BORE - 0.012], [352, BORE - 0.012]], BARREL_Y),
];

/** 접어 내린 앞손잡이 */
const buildForegrip = () => [
  slab([[321.4, 97.4], [322.6, 96.2], [336, 96.2], [337, 97.4], [337, 103], [321.4, 103]], 0.066, 0.006, [rect(323.8, 101, 334.8, 102.8).reverse()]),
  slab([[318, 103], [320, 102.4], [337.8, 102.4], [337.8, 105], [336, 108.4], [318.6, 108.4]], 0.056, 0.007),
  slab([[318.4, 108], [335.4, 108], [335, 116], [331, 121.2], [327, 146.4], [325.6, 149.6], [323.6, 150.6], [316, 150.6], [313.4, 149.6], [312, 147], [313, 139]], 0.05, 0.014, [
    [[322.6, 122.6], [327.4, 122.6], [325.6, 135.6], [319.8, 135.6]].reverse(),
    [[319.4, 138.4], [325.2, 138.4], [323.8, 147.4], [317.8, 147.4]].reverse(),
  ]),
];
const buildForegripTrim = () => [
  ...plate(rect(319.4, 108.6, 335.4, 109.8), 0.054, 0.014, 0.002),
  ...plate([[324.6, 124], [327, 124], [325.4, 134.8], [321, 134.8]], 0.022, 0.012, 0.002),
  ...plate([[322, 139.4], [325, 139.4], [323.6, 146.8], [319.6, 146.8]], 0.022, 0.012, 0.002),
];

/** 손잡이와 방아쇠 틀. 틀은 손잡이 아래 끝에서 몸체까지 한 바퀴 돈다 */
const buildGrip = () => [
  slab([[134, 109], [165, 109], [164.4, 117.8], [153.4, 117.8], [152.6, 125], [157, 128], [146.6, 154.6], [130.6, 151.2], [129.4, 148.4], [131, 142.6], [135, 133], [139.4, 125.6], [139, 118.4], [136.8, 113.6]], 0.068, 0.022),
  // 손잡이 옆면의 비스듬한 골
  ...Array.from({ length: 11 }, (_, i) => {
    const [x0, y0] = [138.8 - Math.max(0, i - 2.4) * 0.86, 121.4 + i * 2.5];
    return plate(strip([x0 + 1.4, y0], [Math.min(x0 + 11, 152.4 - Math.max(0, i - 1) * 0.72), y0 + 5.6], 1.1), 0.072, 0.02, 0.003);
  }).flat(),
];
const buildGuard = () => [
  slab([[136, 109], [199.4, 109], [199.4, 112.2], [192.6, 121.4], [167.6, 157.4], [165.4, 160.6], [162.8, 162.2], [159.6, 162.2], [130.4, 151.4], [132, 147], [147, 153]], GUARD, 0.008,
    [[[163, 117.8], [182, 117.8], [184.8, 121.4], [184.4, 125.4], [164, 155.6], [162.4, 157.6], [160.6, 158.2], [146.4, 153.6], [150, 143], [156.6, 128], [156, 117.8]].reverse()]),
  // 틀 위쪽의 두툼한 받침
  slab([[140, 109], [198.6, 109], [196.4, 114.4], [186, 116.8], [150, 116.8]], 0.06, 0.008),
];
const buildTrigger = () => [
  trigger([[160.4, 115.6, 7], [161.4, 119.4, 6.6], [161.8, 123, 5.6], [161, 126.4, 4.4], [159.8, 129.4, 2.8], [159.4, 131.4, 1.8]], 0.034),
];

const CREASES = [[[213, 112.6], [250.6, 162.2]], [[250.6, 112.6], [213, 162.2]]];
/** 상자 탄창: 옆면에 두꺼운 테를 둘렀다 */
const buildMagazine = () => [
  slab([[202.6, 105.4], [204, 104.6], [255.4, 104.6], [256.8, 106], [256.8, 167.6], [255, 169.6], [207.4, 169.6], [201.4, 164.4], [201.4, 107]], MAGAZINE - 0.012, 0.012),
  // 테
  ...[rect(207.6, 105.4, 256.4, 110.2), rect(207.6, 164.4, 256.4, 169.2), rect(207.6, 109, 211, 165.6), rect(252.4, 109, 256.4, 165.6)]
    .flatMap((outline) => plate(outline, MAGAZINE, 0.03, 0.005)),
  // 뒷면의 골
  ...Array.from({ length: 6 }, (_, i) => slab(rect(200.6, 112 + i * 8.4, 202.4, 116 + i * 8.4), 0.09, 0.004)),
];
/** X 자로 접은 골. 닳아서 조금 밝고, 가운데에서 만난다 */
const buildCreases = () => CREASES.flatMap(([from, to], i) => plate(strip(from, to, 1.5), MAGAZINE - 0.003 - i * 0.0008, 0.03, 0.005));
const RIVETS = [[220, 113.6], [213.4, 123.4], [243.4, 113.6], [250, 123.4], [213.4, 151.6], [220, 161.2], [243.4, 161.2], [250, 151.6]];
const buildMagazineTrim = () => [
  ...RIVETS.flatMap(([px, py]) => sides((side) => [screw(px, py, side * (MAGAZINE - 0.018), 0.006)])),
  ...[111.6, 126, 141, 155].flatMap((py) => sides((side) => [screw(204.4, py, side * (MAGAZINE - 0.018), 0.006)])),
  ...plate(rect(212, 110.1, 251.6, 110.8), MAGAZINE - 0.004, 0.014, 0.002), ...plate(rect(212, 163.8, 251.6, 164.5), MAGAZINE - 0.004, 0.014, 0.002),
];

/** 총열 둘레를 따라 칠을 입힌다. 가로는 앞뒤, 세로는 등에서 배까지라 양쪽이 같은 그림이 된다 */
function wrapSleeve(g) {
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < p.count; i += 1) {
    const [dy, dz] = [p.getY(i) - BARREL_Y, p.getZ(i)];
    uv.setXY(i, (p.getX(i) - X(258)) / (X(361) - X(258)), 0.004 + 0.992 * (Math.atan2(Math.abs(dz), dy) / Math.PI));
  }
  return g;
}

const DEFAULT_DECALS = [
  ['name', 0.338, 0.0594, 298.4, 43.6, COVER + 0.0012],
  ['maker', 0.2, 0.0281, 162, 104.6, BODY + 0.0012],
  ['serial', 0.09, 0.024, 93.4, 95.6, BODY + 0.0012],
  ...[[268.7, 43.6, COVER], [328.7, 43.6, COVER], [113.5, 100.6, BODY], [177.5, 100.4, BODY]].map(([px, py, z]) => ['target', z === BODY ? 0.07 : 0.05, z === BODY ? 0.07 : 0.05, px, py, z + 0.0012]),
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.body] 몸체
 * @param {string} [options.stock] 개머리
 * @param {string} [options.block] 총열을 무는 가운데 틀
 * @param {string} [options.cover] 윗덮개
 * @param {string} [options.sleeve] 굵은 총열
 * @param {string} [options.magazine] 상자 탄창
 * @param {string} [options.grip] 손잡이와 방아쇠 틀
 * @param {string} [options.foregrip] 앞손잡이
 * @param {string} [options.lime] 창 안의 관과 테
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildHerculesParts({
  body = 'body', stock = body, block = 'recess', cover = 'cover', sleeve = 'sleeve', magazine = 'magazine', grip = 'grip', foregrip = 'polymer',
  lime = 'lime', decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['pad', 'grip', buildPad(), 0.3],
    ['stock', stock, buildStock(), 0.5],
    ['body', body, buildBody(), 0.5],
    ['band', block, buildBand(), 0.4],
    ['block', block, buildBlock(), 0.4],
    ['cover', cover, buildCover(), 0.5],
    ['mount', 'polymer', buildMount(), 0.4],
    ['scope', 'polymer', buildScope(), 0.3],
    ['canister', 'steel', buildCanister(), 0.4],
    ['lens', 'lens', buildLens(), 0.3],
    ['cable', 'dark', buildCable(), 0.2],
    ['sight', 'polymer', buildSight(), 0.3],
    ['dark', 'dark', buildDark(), 0.3],
    ['steel', 'steel', buildSteel(), 0.25],
    ['bright', 'bright', buildBright(), 0.3],
    ['lime', lime, buildLime(), 0.2],
    ['sleeve', sleeve, buildSleeve(), 0.4],
    ['liner', 'steel', buildLiner(), 0.2],
    ['foregrip', foregrip, buildForegrip(), 0.35],
    ['foregrip-trim', 'recess', buildForegripTrim(), 0.2],
    ['grip', grip, buildGrip(), 0.35],
    ['guard', grip, buildGuard(), 0.35],
    ['trigger', 'steel', buildTrigger(), 0.2],
    ['magazine', magazine, buildMagazine(), 0.4],
    ['creases', 'crease', buildCreases(), 0.4],
    ['magazine-trim', 'steel', buildMagazineTrim(), 0.2],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  wrapSleeve(parts.find(({ name }) => name === 'sleeve').geometry);
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.18, strength: 1.6 });

  parts.push({ name: 'void', geometry: finish(plug(331, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => place(sheet, ...item))).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

export async function writeHercules(outputPath) {
  const { decal, ...surfaces } = await buildHerculesTextures();
  await writeModel(outputPath, 'hercules-3ax', buildHerculesParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/hercules-3ax.glb');
  await writeHercules(output);
  const { size } = await stat(output);
  console.log(`models/hercules-3ax.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
