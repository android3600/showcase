// 캉 타오 G-58 디안 모델 만들기: 도형을 조립해 models/dian.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:dian 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildDianTextures, DECALS } from './dian-textures.mjs';
import { rect, stroke } from './make-shigure.mjs';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
export const SCALE = 100;
const X = (px) => (px - 192) / SCALE;
const Y = (py) => (96 - py) / SCALE;
const BORE = 56.5; // 총열 중심의 높이(화소)
const LENS = 36; // 조준 장치 앞 렌즈 중심의 높이(화소)
const EYE = 29.5; // 조준 장치 뒤 접안부 중심의 높이(화소)
const BUTT_HALF = 0.11;
const STRUT_HALF = 0.06;
const BAR_HALF = 0.075;
const BODY_HALF = 0.105;
const RAIL_HALF = 0.085; // 총열 위를 지나는 앞쪽 받침
const SHELL_HALF = 0.125; // 손을 감싸는 큰 덮개
const WELL_HALF = 0.135; // 탄창이 꽂히는 앞부분
const GUARD_HALF = 0.15; // 탄창 앞을 감싼 덮개
const MAGAZINE_HALF = 0.092;
const OPTIC_HALF = 0.125;
export const BARREL_Y = Y(BORE);

const { slab, screw, box, ring, rail, place, tube, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();

/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
const plate = (outline, z, thickness = 0.02, bevel = 0.004) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);

/** 옆면을 따라 도드라진 가는 선 */
const line = (points, z, width = 1) => plate(stroke(points, width), z + 0.005, 0.016, 0.003);

/** 옆면에 박힌 나사: 어두운 받침 위에 밝은 머리를 겹친다 */
const SCREWS = [
  // [화소 x, 화소 y, 옆면 위치, 반지름]
  [45, 128, BUTT_HALF, 0.026], [133, 61, STRUT_HALF, 0.022], [178, 112.5, 0.1, 0.024], [202.5, 69.6, BODY_HALF, 0.013],
  [223, 48.4, BODY_HALF, 0.01], [223, 58.4, BODY_HALF, 0.014], [233, 46.4, RAIL_HALF, 0.011], [262, 47, RAIL_HALF, 0.011],
  [213, 111.5, SHELL_HALF, 0.017], [238, 69, SHELL_HALF, 0.015], [272, 67.4, SHELL_HALF, 0.016],
  [226, 111, SHELL_HALF + 0.014, 0.02], [254.5, 76, SHELL_HALF + 0.014, 0.021], [283.5, 75.6, SHELL_HALF + 0.014, 0.018],
  [323, 75.4, WELL_HALF, 0.015], [319.8, 41, OPTIC_HALF, 0.017], [295, 32.6, OPTIC_HALF, 0.007], [289, 42.4, OPTIC_HALF, 0.007],
  [289, 30.4, OPTIC_HALF, 0.007], [295, 40.4, OPTIC_HALF, 0.007],
];

/** 어깨에 대는 판 */
const buildButt = () => [
  slab([
    [38.5, 46], [51, 44.4], [53, 46.4], [59.6, 46], [61, 42], [64, 42.2], [69, 47.4], [69, 49.6], [66.5, 51.6], [66.5, 53.6], [65, 55], [65, 67.6],
    [67, 69], [67, 75], [65, 76.6], [60.4, 78], [59, 80], [59, 111.6], [55.6, 115], [55.6, 134], [53.6, 137], [47.4, 138.2], [32.6, 123], [34, 115], [36.4, 100], [38, 84],
  ], BUTT_HALF, 0.02),
  ...plate([[45, 49], [62, 49], [63.4, 55], [50, 57], [49, 69], [56, 77], [49.6, 81], [49.6, 111], [53, 116], [53, 132], [49, 135], [41, 126], [43.6, 108]], BUTT_HALF + 0.008, 0.03, 0.007),
];

/** 어깨에 대는 판의 검은 부품 */
const buildButtDark = () => [
  // 위쪽의 여닫는 고리
  slab([[52, 45.4], [54, 43.6], [59, 40.6], [60.6, 42.4], [59.6, 46.6], [53, 47]], 0.07, 0.008),
  // 등을 따라 파인 홈
  ...Array.from({ length: 17 }, (_, i) => {
    const py = 53 + i * 4;
    const px = py < 84 ? 38.4 - (py - 46) * 0.013 : 38 - (py - 84) * 0.115;
    return box(px - 0.6, py, px + 0.8, py + 1.5, BUTT_HALF - 0.03, 0.003);
  }),
  ...plate([[50.4, 58.4], [57, 57.6], [57, 65.6], [50.4, 66]], BUTT_HALF + 0.004, 0.016, 0.003),
  ...line([[45, 87], [48, 83], [45, 80.4]], BUTT_HALF + 0.007, 0.9),
  ...line([[45.4, 112], [48, 107.6], [44, 104.8]], BUTT_HALF + 0.007, 0.9),
];

/** 어깨판과 몸체를 잇는 받침대 */
const buildStrut = () => [
  slab([[60, 56.4], [140, 56.4], [140.6, 58], [139.2, 65.6], [75, 65.6], [70, 68.8], [60, 68.8]], STRUT_HALF, 0.005,
    [[[106, 60.4], [107.6, 59], [113.6, 59], [115, 60.4], [115, 62.4], [113.6, 63.8], [107.6, 63.8], [106, 62.4]]]),
  ...plate([[58, 58], [65, 57.6], [65, 67.4], [58, 67.4]], BUTT_HALF + 0.012, 0.03, 0.006),
];

/** 은빛 모서리와 막대 */
const buildBright = () => [
  // 받침대 위의 막대. 군데군데 끊겨 보이는 홈이 있다
  slab(rect(64, 54.6, 171, 57), 0.034, 0.005),
  slab([[39.6, 44.8], [51, 43.4], [51.6, 45.4], [39.6, 46.6]], 0.085, 0.005),
  slab([[61, 41.4], [64, 41.6], [69.2, 46.8], [68, 48.2], [66, 47.6]], 0.08, 0.005),
  // 몸체 끝의 단추
  tube([[87.4, 0], [87.4, 0.022], [88.4, 0.03], [92, 0.03], [92, 0]], Y(49.6)),
  // 몸체와 앞쪽을 잇는 각진 테
  ...line([[204, 59.2], [206, 57.6], [217.6, 57.6], [220.4, 60.2], [225.4, 60.2], [229.6, 63], [268, 63]], BODY_HALF, 1.1),
  // 탄창이 꽂히는 자리의 아래 테
  ...line([[265.4, 104.4], [288.6, 104.4]], WELL_HALF, 1.8),
  slab(rect(257.6, 109.2, 263, 111), 0.05, 0.004),
  ...line([[268.4, 173.4], [303.4, 171.2]], MAGAZINE_HALF + 0.008, 0.8),
  // 앞쪽 덮개의 작은 창
  ...plate(rect(296, 76, 303.6, 78), WELL_HALF + 0.004, 0.016, 0.003),
  // 조준 장치의 윗판과 테
  slab([[250.4, 21.4], [253, 19.6], [310, 20.4], [311.4, 18.6], [336.6, 18.6], [337.8, 20.6], [336, 22.4], [250.4, 22.2]], 0.078, 0.007),
  ...plate([[326, 37], [330, 37], [330, 38.8], [326, 38.8]], OPTIC_HALF + 0.004, 0.016, 0.003),
];

/** 옅은 회색 모서리 */
const buildEdge = () => [
  ...line([[219, 111.4], [233.4, 89.8], [240.8, 89.4], [252, 71], [306, 71]], SHELL_HALF + 0.012, 0.9),
  ...line([[270.4, 89.4], [282.6, 89.4], [287.4, 84.4], [292.4, 74.6], [304, 74.6], [307, 77]], WELL_HALF, 0.8),
  ...line([[309, 72.6], [329, 72.6]], WELL_HALF, 0.8),
  ...line([[289.4, 105], [298.2, 92], [316, 92]], GUARD_HALF - 0.002, 1),
  ...line([[301, 118.4], [315, 118.4]], GUARD_HALF, 0.7),
  ...line([[172, 99], [190.4, 111.6], [209, 112.4]], 0.1, 0.9),
  ...line([[193.4, 117.4], [213, 117.4]], 0.1, 0.9),
  ...line([[251, 34.4], [277, 34.4]], 0.106, 0.8),
  ...line([[181, 50.4], [228, 50.4]], BODY_HALF - 0.004, 0.7),
  ...[87.4, 111.4].map((py) => line([[51.4, py - 0.6], [57, py + 0.4]], BUTT_HALF + 0.001, 1)).flat(),
  // 방아쇠울
  slab(stroke([[209, 81.4], [214, 82.6], [220, 84.6], [229, 84.8]], 1.7), 0.05, 0.007),
  ...SCREWS.map(([px, py, z, radius]) => sides((side) => [screw(px, py, side * (z - 0.001), radius * 0.74)])).flat(),
];

/** 검은 틈과 그늘 */
const buildDark = () => [
  // 뒤쪽 막대 아래의 틈
  slab(rect(97, 51.6, 172, 54.8), 0.055, 0.004),
  slab([[86.8, 47.4], [89, 47.4], [89, 52.4], [86.8, 51.6]], 0.02, 0.003),
  ...[76, 89, 105, 117, 131].map((px) => box(px, 54.2, px + 2.6, 57.2, 0.037, 0.002)),
  // 몸체의 골
  ...plate(rect(182, 43, 229, 43.9), BODY_HALF + 0.001, 0.012, 0.001),
  ...plate(rect(180.4, 59.4, 204, 60.8), BODY_HALF + 0.001, 0.012, 0.001),
  ...plate(rect(206.6, 60.4, 217, 66.6), BODY_HALF + 0.004, 0.02, 0.003),
  ...plate(rect(230, 42, 283, 43.2), RAIL_HALF + 0.001, 0.012, 0.001),
  // 몸체 뒤쪽 이음 축
  ...sides((side) => [screw(176, 55.4, side * (BODY_HALF - 0.01), 0.03)]),
  // 앞쪽 받침 아래와 덮개 위의 틈
  slab(rect(229.4, 49, 268, 50.8), 0.07, 0.004),
  slab(rect(228, 63.4, 310, 66.6), 0.09, 0.004),
  // 큰 덮개의 아래쪽 그늘
  ...plate(stroke([[257.4, 87.6], [281.4, 87.6], [292, 75.4]], 1.2), SHELL_HALF + 0.018, 0.02, 0.003),
  ...plate(rect(306, 70.4, 308.4, 74.4), WELL_HALF + 0.002, 0.012, 0.001),
  // 덮개와 탄창 사이의 비스듬한 대
  slab([[264.6, 87], [271, 87], [263.4, 104], [263.4, 109.6], [257, 109.6], [257, 104.4]], 0.075, 0.01),
  // 탄창 앞 덮개에 파인 손잡이 홈
  ...[97.4, 101.2, 105, 108.8].map((py) => box(313, py, 318.4, py + 1.7, GUARD_HALF + 0.004, 0.004)),
  // 앞머리의 둥근 조임쇠
  ...sides((side) => [ring(332, 73.4, side * WELL_HALF, 0.032, 0.012), ring(332, 73.4, side * (WELL_HALF + 0.002), 0.014, 0.005)]),
  // 조준 장치: 옆으로 파인 골, 아래 틈, 앞을 두른 보호대
  ...plate([[250, 25.4], [276, 25.4], [278.4, 28], [278.4, 31.6], [276, 33.8], [250, 33.8]], 0.1055, 0.016, 0.001),
  slab(rect(249.4, 39.6, 284, 41.6), 0.095, 0.004),
  slab([[285, 45], [331, 45], [331, 47], [322, 47.6], [311, 48.4], [285, 48.4]], 0.09, 0.005),
  ...plate(rect(326.4, 39.2, 329.6, 45.4), OPTIC_HALF + 0.002, 0.012, 0.001),
  ...sides((side) => [slab(stroke([[335, 21], [346, 21], [349.6, 25], [349.6, 45], [346, 48.2], [322, 48.2]], 1.5), 0.009, 0.003).translate(0, 0, side * 0.085)]),
  ...[[349.6, 32], [342, 48.2]].map(([px, py]) => box(px - 0.7, py - 0.7, px + 0.7, py + 0.7, 0.088, 0.003)),
  ...SCREWS.map(([px, py, z, radius]) => sides((side) => [screw(px, py, side * (z - 0.004), radius * 1.24)])).flat(),
];

/** 뒤로 길게 뻗은 강철 막대 */
const buildBar = () => [
  slab([[91, 43.6], [92, 42.4], [156, 42.4], [164, 52.4], [100, 52.4], [95, 49.6], [91, 45.4]], BAR_HALF, 0.016),
  // 옆면의 가는 단
  ...plate([[97, 49.4], [154, 49.4], [156, 51.4], [100, 51.4]], BAR_HALF + 0.006, 0.02, 0.005),
  slab([[90.6, 45.6], [94, 47], [97.4, 52.8], [91, 53.6]], 0.05, 0.006),
];

/** 막대와 몸체 사이의 밝은 이음쇠 */
const buildJoint = () => [
  slab([[152.4, 41.2], [171, 41.2], [172.4, 46], [171, 52.6], [163.4, 52.6], [159.4, 46.8], [154, 45]], BAR_HALF + 0.016, 0.01),
  slab([[172.4, 40.4], [174.2, 38], [175.4, 41.4]], 0.06, 0.005),
];

/** 가운데 몸체 */
const buildReceiver = () => [
  slab([
    [169.6, 45.6], [173.4, 41.4], [229.4, 41.4], [229.4, 50.6], [227.6, 53], [232.6, 62], [268, 62], [268, 65.4], [237, 65.4], [234, 72], [216, 68.6], [213, 71.4],
    [205, 71.4], [203.4, 72.6], [201.4, 72.6], [199, 70], [195.4, 64.4], [181.6, 64], [179.4, 57.6], [173.4, 55.2], [170, 51.6],
  ], BODY_HALF, 0.012),
  // 위쪽의 한 단 도드라진 판
  ...plate([[182, 44.4], [218, 44.4], [218, 49.4], [184, 49.4]], BODY_HALF + 0.005, 0.02, 0.004),
  // 앞으로 뻗어 조준 장치를 받치는 받침
  slab([[228, 41.8], [312, 41.8], [312, 47.6], [284, 49.4], [228, 49.4]], RAIL_HALF, 0.008),
  // 윗면을 지나는 낮은 홈대
  slab([[174, 41.8], [175, 38.6], [250, 38.6], [286, 41], [286, 42]], 0.062, 0.007),
];

/** 손잡이 */
const buildGrip = () => [
  slab([[182, 62.6], [205, 62.6], [215.6, 69], [212.6, 74], [197, 99.6], [195.6, 103], [196, 107], [199.6, 111.6], [190.4, 112], [172, 99], [173.4, 95], [181, 92], [194.4, 76.4], [194.4, 71.6], [191.4, 68], [183.4, 67.4]], 0.09, 0.022),
];

/** 손잡이 아래에서 큰 덮개까지 이어지는 받침 */
const buildBase = () => [
  slab([[169.8, 98], [173, 95.4], [176, 97.4], [191, 110.4], [212, 111.4], [214, 118.6], [176, 119.4], [174.4, 118], [168, 103]], 0.1, 0.014),
];

/** 손을 감싸는 큰 덮개 */
const buildShell = () => [
  slab([[237.4, 66], [337, 64.2], [337, 72], [309, 75], [307, 87.6], [258, 87.6], [241, 118], [237.4, 120], [216.4, 120], [208.6, 111.8], [233, 74.6]], SHELL_HALF, 0.014),
  // 탄창이 꽂히는 앞부분
  slab([
    [270.4, 89.4], [282.6, 89.4], [287.4, 84.4], [292.4, 74.6], [304.4, 74.6], [309, 72], [336, 72], [338.4, 77], [340.6, 81.6], [340.4, 83.4], [331.4, 83.6], [329, 86], [317.4, 86.6],
    [315, 90], [315, 96], [300, 106], [265, 106], [265, 101],
  ], WELL_HALF, 0.014),
];

/** 덮개 위에 한 겹 도드라진 판과 탄창 앞을 감싼 덮개 */
const buildPanel = () => [
  ...plate([[251.8, 71], [306, 71], [305, 73.4], [293, 73.6], [287, 80.4], [281, 87], [257.6, 87], [240.4, 117.6], [237, 119.4], [228.4, 119.4], [219, 111.4], [233.4, 89.8], [240.8, 89.4]], SHELL_HALF + 0.014, 0.05, 0.008),
  slab([
    [298.2, 92], [316.4, 92], [318.6, 94.4], [316.6, 96.6], [316.6, 111], [319, 114], [316.4, 117], [315.6, 123.4], [297.4, 123.4], [294, 121], [283.6, 107], [289.4, 105],
  ], GUARD_HALF, 0.018),
];

/** 덮개와 탄창 사이로 보이는 회색 마디 */
const buildRibs = () => [
  ...[[[256.6, 88], [265, 88], [261, 94]], [[253.4, 93.4], [258.6, 97], [255.4, 101.6], [249.8, 99]], [[249.4, 100.4], [255, 103], [253.4, 106.8], [247, 105.2]]]
    .map((outline) => slab(outline.length === 3 ? [...outline, [255, 91.4]] : outline, 0.07, 0.008)),
  slab([[258, 87], [262, 87], [251, 105], [248, 104]], 0.045, 0.006),
];

/** 탄창 */
const buildMagazine = () => [
  slab([[263.4, 104], [305, 104], [305, 160], [263.4, 158]], MAGAZINE_HALF - 0.008, 0.016),
  slab([[262.4, 155.4], [272, 154.2], [291, 151.6], [291, 159.4], [305, 159.4], [305, 172], [268.4, 174.4], [264, 169.4], [262.4, 166.4]], MAGAZINE_HALF + 0.006, 0.014),
  // 옆면에 줄지어 도드라진 칸
  ...Array.from({ length: 7 }, (_, row) => [[264.2, 271.8], [273, 282.6], [283.8, 289.2]].map(([left, right]) =>
    plate(rect(left, 110.6 + row * 6.4, right, 115.6 + row * 6.4), MAGAZINE_HALF, 0.03, 0.008))).flat(2),
  ...plate(rect(291.6, 122, 303.6, 157), MAGAZINE_HALF - 0.002, 0.02, 0.006),
];
const buildMagazineDark = () => [
  ...plate([[292, 160.6], [301, 160.6], [299.4, 164], [294, 164]], MAGAZINE_HALF + 0.008, 0.012, 0.001),
  ...[266, 278].map((px) => plate(rect(px, 160.4, px + 6, 161.8), MAGAZINE_HALF + 0.008, 0.012, 0.001)).flat(),
];

/** 총열과 총구. 옆으로 뚫린 창 세 개 사이로 안쪽 총열이 보인다 */
const buildBarrel = () => [
  tube([[241, 0], [241, 0.034], [241.8, 0.04], [271, 0.04], [271, 0]], BARREL_Y),
  // 마디가 있는 목
  tube([[309, 0.05], [312, 0.062], [313.4, 0.062], [313.8, 0.054], [315.4, 0.058], [316, 0.05], [317.8, 0.054], [318.6, 0.044], [322, 0.04], [322, 0.022]], BARREL_Y),
  pipe(321, 344, 0.028, 0.019, BARREL_Y),
  ...[[321.4, 325.4], [330.6, 334.6], [339.8, 343.8], [348.6, 352.4]].map(([left, right]) => pipe(left, right, 0.051, 0.027, BARREL_Y)),
  ...[-1, 1].map((side) => slab(rect(322, BORE + side * 4.1 - 0.9, 351.6, BORE + side * 4.1 + 0.9), 0.03, 0.004)),
];

/** 총열을 감싼 팔각 통 */
const octagon = (half, top, bottom, cut) => [[-half + cut, top], [half - cut, top], [half, top + cut * SCALE], [half, bottom - cut * SCALE],
  [half - cut, bottom], [-half + cut, bottom], [-half, bottom - cut * SCALE], [-half, top + cut * SCALE]];
const buildHousing = () => [
  rail(octagon(0.082, 48, 63.6, 0.036), 269.6, 310.4, 0.01),
  rail(octagon(0.09, 47.4, 64.2, 0.038), 277, 306, 0.01),
];

/** 조준 장치의 몸통과 접안부 */
const buildScope = () => [
  slab([[249, 23], [252, 20.6], [336, 20.6], [336, 23.6], [330, 26.6], [287, 26.6], [287, 41], [249, 41]], 0.105, 0.026),
  pipe(330, 345, 0.1, 0.084, Y(LENS)),
  // 접안부
  tube([[251, 0.058], [250, 0.064], [246, 0.064], [245, 0.058], [245, 0.046], [251, 0.046]].reverse(), Y(EYE)),
];

/** 조준 장치 옆의 네모난 전자 장치 */
const buildOptic = () => [slab([[284.4, 26], [330, 26], [330, 45.4], [284.4, 45.4]], OPTIC_HALF, 0.012)];

/** 앞뒤 렌즈와 렌즈를 감싼 밝은 테 */
const buildLens = () => [
  tube([[338, 0.086], [340, 0.06], [340.8, 0.03], [341, 0]], Y(LENS)),
  tube([[247.4, 0], [247.6, 0.048]], Y(EYE)),
];
const buildLensRing = () => [
  ...[[331.4, 333.6], [335, 343]].map(([left, right]) => tube([[left, 0.098], [left, 0.104], [right, 0.104], [right, 0.098]], Y(LENS))),
  pipe(344.6, 347.6, 0.094, 0.08, Y(LENS)),
];

/** 색이 있는 표시 */
const buildRed = () => [
  ...plate([[285, 26.6], [329.6, 26.6], [329.6, 27.6], [324, 27.6], [323, 28.4], [285, 28.4]], OPTIC_HALF + 0.004, 0.016, 0.003),
  ...plate([[219.4, 96.4], [221.4, 96.4], [215, 105.6], [213, 105.6]], SHELL_HALF + 0.003, 0.012, 0.002),
];
const buildYellow = () => plate([[327.4, 23], [333, 23], [331.4, 25.4], [327.4, 25.4]], 0.108, 0.016, 0.003);
const buildTeal = () => sides((side) => [screw(302.6, 31.4, side * OPTIC_HALF, 0.011)]);

const buildTrigger = () => [
  trigger([[217, 69.4, 5.4], [216.6, 73.6, 5.2], [215.8, 77.4, 5], [216.4, 80, 4], [217.6, 82, 2.4]], 0.036),
];

/** 각인: 큰 덮개의 제조사 이름과 몸체의 모델 이름 */
const buildDecals = (sheet) => [
  ...place(sheet, 'maker', 0.285, 0.042, 246.6, 93.2, SHELL_HALF + 0.0155, -57 * Math.PI / 180),
  ...place(sheet, 'model', 0.09, 0.021, 211.8, 63.4, BODY_HALF + 0.0055),
];

/**
 * 변형 모델은 바꿀 표면 이름과 덧붙일 부품만 넘긴다
 * @param {object} [options]
 * @param {string} [options.shell] 어깨판과 큰 덮개
 * @param {string} [options.panel] 덮개 위의 도드라진 판
 * @param {string} [options.bar] 뒤로 뻗은 막대
 * @param {string} [options.joint] 막대와 몸체 사이의 이음쇠
 * @param {string} [options.strut] 어깨판을 잇는 받침대
 * @param {string} [options.receiver] 가운데 몸체
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.base] 손잡이 아래 받침
 * @param {string} [options.magazine] 탄창
 * @param {string} [options.barrel] 총열
 * @param {string} [options.housing] 총열을 감싼 팔각 통
 * @param {string} [options.scope] 조준 장치의 몸통
 * @param {string} [options.optic] 조준 장치 옆의 네모난 장치
 * @param {object} [options.sheet] 각인 모음의 자리. null 이면 각인을 붙이지 않는다
 * @param {THREE.BufferGeometry[]} [options.labels] 덧붙일 각인
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildDianParts({
  shell = 'shell', panel = 'panel', bar = 'bar', joint = 'bar', strut = 'strut', receiver = 'receiver', grip = 'grip', base = shell,
  magazine = 'magazine', barrel = 'edge', housing = 'housing', scope = 'scope', optic = 'optic', sheet = DECALS, labels = [], extra = [],
} = {}) {
  const parts = [
    ['butt', shell, buildButt(), 1],
    ['butt-dark', 'dark', buildButtDark(), 0.6],
    ['strut', strut, buildStrut(), 0.8],
    ['bar', bar, buildBar(), 1],
    ['joint', joint, buildJoint(), 0.8],
    ['receiver', receiver, buildReceiver(), 1],
    ['grip', grip, buildGrip(), 0.8],
    ['base', base, buildBase(), 0.8],
    ['shell', shell, buildShell(), 1],
    ['panel', panel, buildPanel(), 1],
    ['ribs', 'edge', buildRibs(), 0.6],
    ['magazine', magazine, buildMagazine(), 1],
    ['magazine-dark', 'dark', buildMagazineDark(), 0.6],
    ['barrel', barrel, buildBarrel(), 0.6],
    ['housing', housing, buildHousing(), 0.8],
    ['scope', scope, buildScope(), 1],
    ['optic', optic, buildOptic(), 0.8],
    ['lens', 'lens', buildLens(), 0.6],
    ['lens-ring', 'bright', buildLensRing(), 0.6],
    ['edge', 'edge', buildEdge(), 0.6],
    ['bright', 'bright', buildBright(), 0.6],
    ['dark', 'dark', buildDark(), 0.6],
    ['red', 'red', buildRed(), 0.4],
    ['yellow', 'yellow', buildYellow(), 0.4],
    ['teal', 'teal', buildTeal(), 0.4],
    ['trigger', 'edge', buildTrigger(), 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.2, strength: 1.7 });
  parts.push({ name: 'void', geometry: finish(plug(323, 0.02, BARREL_Y), 1), material: { surface: 'void' } });
  const decals = [...(sheet ? buildDecals(sheet) : []), ...labels];
  if (decals.length > 0) {
    parts.push({ name: 'decal', geometry: mergeGeometries(decals.map((g) => g.toNonIndexed())), material: { surface: 'decal' } });
  }
  return parts;
}

/** 옆면 좌우에 붙이는 각인. 변형 모델이 표지를 덧붙일 때 쓴다 */
export const label = (sheet, name, width, height, px, py, lift = 0) => place(sheet, name, width, height, px, py, BODY_HALF + lift);

export async function writeDian(outputPath) {
  const { decal, ...surfaces } = await buildDianTextures();
  await writeModel(outputPath, 'dian', buildDianParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/dian.glb');
  await writeDian(output);
  const { size } = await stat(output);
  console.log(`models/dian.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
