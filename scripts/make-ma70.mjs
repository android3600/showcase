// 미드나이트 암즈 MA70 HB 모델 만들기: 도형을 조립해 models/ma70-hb.glb 로 내보낸다
// 나무위키의 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:ma70 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildMa70Textures, DECALS } from './ma70-textures.mjs';
import { createKit } from './machinegun-tools.mjs';
import { rect } from './make-shigure.mjs';
import { smoothOutline, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const AXIS = 91.8; // 총열
const GAS = 79; // 총열 위의 가는 관
export const BARREL_Y = Y(AXIS);
const BORE = 0.027;
const BODY = 0.08; // 몸체 두께의 절반
const CHAMBER = 0.108; // 탄약 상자 위의 불룩한 몸체
const BOX = 0.125; // 탄약 상자
const GUARD = 0.085; // 손받침
const SIDE = [0.1, 0.176]; // 오른쪽 옆에 붙은 손잡이의 z 범위

const { sides, slab, layer, plate, loft, wire, bar, bentTube, drum, tube, rail, screw, ring, plug, trigger, assemble } = createKit(X, Y);

/** 줄였다 늘이는 개머리: 어깨판과 두 막대 */
const buildButt = () => [
  slab([[32.2, 71.4], [33, 69.8], [38, 69.4], [45, 71], [46, 73], [45, 76.6], [45.4, 84], [46.2, 86], [46.2, 92], [45, 95], [45.4, 101], [44.6, 104.4], [42, 107], [39, 107], [36.8, 104.6], [36.6, 81], [34.4, 77.6], [32.6, 75.4]], 0.075, 0.014,
    [smoothOutline([[40.4, 83], [42.4, 83], [42.8, 86], [42.8, 92], [42.2, 94.6], [40.4, 94.6], [39.8, 90], [39.8, 86]], 32)]),
];
const buildButtDark = () => [
  // 어깨에 닿는 고무
  slab([[34.4, 78], [36.8, 81], [37, 104], [35.8, 102.6], [35.2, 84]], 0.066, 0.005),
  ...sides((side) => [[39.6, 75.2], [39.8, 98]].map(([px, py]) => screw(px, py, side * 0.067, 0.014))),
];
const buildRods = () => [drum(43, 98, 0.028, 78.6), drum(43, 98, 0.028, 100.6)];
const buildSleeves = () => [
  drum(82.4, 96, 0.038, 78.6), drum(82.4, 96, 0.038, 100.6),
  tube([[82.2, 0], [82.2, 0.058], [83.4, 0.066], [94.6, 0.066], [96, 0.062], [96, 0]], Y(90)),
  tube([[73.4, 0], [73.4, 0.018], [74.6, 0.026], [77, 0.03], [77.4, 0.037], [80, 0.037], [80.4, 0.03], [83, 0.03], [83, 0]], Y(89.6)),
];

/** 뒤쪽 쇠 몸체 */
const buildRear = () => [
  slab([[95.4, 71.6], [97.4, 70.6], [100, 72.6], [117, 72.6], [117, 97], [95.4, 97]], BODY - 0.006, 0.008),
  slab([[104, 96], [117.4, 96], [117.4, 100.4], [120.8, 102.4], [121.2, 105], [119.4, 106.8], [116, 106], [106.6, 103], [104, 101.6]], 0.052, 0.008),
];
const buildRearDark = () => [
  ...plate(rect(96, 77.4, 116.6, 79.4), BODY - 0.0045), ...plate(rect(95.8, 82.6, 100.6, 95.4), BODY - 0.0045),
  slab(rect(95.6, 96.6, 104.6, 104.4), 0.044, 0.006),
  ...sides((side) => [screw(111.4, 89.4, side * (BODY - 0.012), 0.034)]),
];
const buildRearTrim = () => [
  ...plate(rect(96, 73.4, 115, 75), BODY - 0.003), ...plate(rect(96, 80.2, 115.4, 81.6), BODY - 0.003),
  ...sides((side) => [screw(111.4, 89.4, side * (BODY - 0.008), 0.016), screw(118.6, 104, side * 0.044, 0.012)]),
  ring(104.4, 66.6, 0, 0.037, 0.007),
];

/** 가운데 몸체와 비스듬히 오르는 윗덮개 */
const buildFrame = () => [
  slab([[114, 73.6], [164, 73.6], [164, 95.6], [140, 95.6], [138, 97], [123, 97.6], [120.4, 98.6], [116, 97]], BODY, 0.008),
  slab(rect(120, 93, 142, 96.4), BODY + 0.006, 0.006),
  // 노리쇠가 지나는 홈통
  slab(rect(160, 72, 208, 84), 0.07, 0.008),
];
const buildSidePlate = () => [
  ...sides((side) => [slab([[116, 74.8], [131.6, 74.8], [132.4, 76], [132.4, 92], [131, 93.6], [118, 93.6], [116, 91.6]], 0.016, 0.006).translate(0, 0, side * (BODY + 0.01))]),
];
const buildFrameDark = () => [
  ...plate(rect(133.4, 78.6, 147.6, 80.8), BODY + 0.0015),
  ...plate(rect(119.4, 82, 123.6, 92.6), BODY + 0.0275),
  ...plate([[124.6, 76.4], [128.6, 76.4], [128.6, 79.6], [124.6, 79.6]], BODY + 0.0275),
  ...plate(rect(165, 76.4, 184, 79), 0.0715),
];
const buildFrameTrim = () => [
  ...sides((side) => [84, 87.6, 90.8].map((py) => screw(121.4, py, side * (BODY + 0.0195), 0.011))),
  ...plate(rect(142, 74.2, 147, 75.4), BODY + 0.002),
];
const buildCover = () => [
  slab([[104, 69.4], [115.6, 67.2], [126, 64.4], [138, 60.6], [146, 58.8], [166, 58.6], [176, 60.4], [184, 60.4], [187, 62.6], [186.4, 65.4], [182.6, 66], [185, 71.4], [184.6, 74.6], [104, 74.6]], 0.062, 0.01),
];
/** 덮개 옆에 겹쳐 댄 비스듬한 판과 그 위의 줄 */
const buildCoverPlate = () => plate([[133, 69.6], [137, 65.4], [150, 62.4], [166, 60.8], [180, 62.6], [181.4, 69.4], [170, 70.6]], 0.069, 0.014, 0.004);
const buildCoverDark = () => [
  ...plate([[106, 71], [184, 71.8], [184, 73], [106, 73]], 0.064),
  ...plate([[186, 62.6], [187.4, 62.4], [187.4, 65], [185.6, 65.2]], 0.05),
];
const buildCoverTrim = () => [
  ...plate([[104.6, 69.4], [115.6, 67.6], [115.6, 69], [104.6, 70.4]], 0.0635),
  ...plate([[138, 65.6], [150, 62.8], [165, 61.2], [165, 62.4], [150, 65], [138, 67]], 0.0705, 0.01, 0.002),
  ...sides((side) => [screw(178, 69.6, side * 0.062, 0.012)]),
];
/** 뒤 가늠자 */
const buildRearSight = () => [
  slab([[124, 58.4], [126, 55.4], [129.4, 55], [132.6, 56], [136.4, 59], [133.6, 61], [131, 63], [124.4, 64.8]], 0.034, 0.007),
];

/** 덮개 위로 길게 뻗은 가는 틀과 운반 손잡이 */
const buildHandleFrame = () => [
  ...sides((side) => [
    wire([[134, 57.8, side * 0.02], [150, 57.6, side * 0.026], [190, 57.6, side * 0.026], [228, 57.6, side * 0.026], [233, 58.6, side * 0.026], [236, 62, side * 0.024], [236.6, 65.4, side * 0.022]], 0.008, 80),
    wire([[184, 70.2, side * 0.026], [205, 70.2, side * 0.026], [226, 70.2, side * 0.026], [231.6, 69.2, side * 0.026], [235, 66.6, side * 0.024], [237.6, 65.6, side * 0.022]], 0.008, 60),
    bar([184, 61, side * 0.026], [222, 60.6, side * 0.026], 0.006),
  ]),
  slab([[231, 54.8], [233, 56.4], [234.6, 59], [232, 59], [230.4, 57]], 0.03, 0.004),
  slab(rect(211, 60.8, 216, 65), 0.032, 0.005),
  slab([[227.6, 69.6], [235.4, 69.6], [235.4, 76.4], [228.6, 76.4]], 0.034, 0.005),
];
const buildHandle = () => [
  slab([[236.6, 60.2], [283, 60.2], [284, 61.6], [284, 69.4], [283, 70.8], [238.4, 70.8], [237.4, 69.4]], 0.046, 0.013),
];
const buildHandleDark = () => [
  ...sides((side) => [243.4, 278.2].map((px) => screw(px, 63.2, side * 0.038, 0.012))),
  ...plate(rect(238.4, 66.6, 283, 67.2), 0.047),
];

/** 옆으로 보이는 노리쇠와 막대 */
const buildBolt = () => [
  ...sides((side) => [bar([186, 72.4, side * 0.05], [217, 72.8, side * 0.05], 0.013), bar([184, 77, side * 0.06], [208, 78.6, side * 0.06], 0.014)]),
  drum(185, 210, 0.03, 76),
  slab(rect(187.4, 71, 191, 74.4), 0.066, 0.004), slab(rect(209, 71.2, 217, 74.6), 0.058, 0.006),
];
/** 오른쪽 옆에 붙은 손잡이 */
const buildGrip = () => [
  layer([[147.6, 74.4], [165.6, 74.4], [167, 79], [163.8, 80.8], [160.6, 84], [158.2, 90], [158.4, 93], [157, 96], [157.4, 100], [158, 102.4], [157.4, 105.4], [155.4, 105.6], [149, 103], [139, 100.4], [138.6, 98], [141.4, 95.4], [143.8, 88], [146.4, 80.6]], ...SIDE, 0.017),
];
const buildGripDark = () => [
  layer([[150.6, 82], [154.8, 83], [155.4, 85], [151, 99.4], [147.4, 98.6], [147.4, 95]], SIDE[1] - 0.004, SIDE[1] + 0.003, 0.003),
  // 몸체에서 옆으로 내민 받침
  layer([[144, 73.4], [172, 73.4], [172, 77.4], [166, 79.4], [148, 79.4]], 0.05, SIDE[1] - 0.012, 0.006),
];
const buildGuard = () => bentTube([[165.4, 76], [167.4, 80.4], [171, 82.4], [178, 82.4], [181.6, 80.4], [182.4, 76]].map(([px, py]) => [px, py, 0.138]), 0.009);
const buildTrigger = () => [trigger([[170.6, 75, 3], [171, 77, 2.7], [172.2, 79, 2.1], [174, 80.6, 1.3]], 0.02).translate(0, 0, 0.138)];

/** 탄약 상자 위의 불룩한 몸체 */
const buildChamber = () => [
  loft([[158.6, CHAMBER - 0.03, 88, 97, 0.02, 0.03], [161, CHAMBER - 0.008, 84.4, 99.4, 0.036, 0.034], [164.4, CHAMBER, 82, 100.6, 0.05, 0.036], [206, CHAMBER, 81.6, 100.6, 0.05, 0.036], [208, CHAMBER - 0.006, 82.4, 100, 0.05, 0.036], [208.8, CHAMBER - 0.02, 84, 98.4, 0.04, 0.03]]),
];
const buildChamberDark = () => [
  slab(rect(164, 98, 206, 102.4), BOX - 0.02, 0.006),
  ...plate(rect(163, 97.2, 206, 97.8), CHAMBER + 0.001),
];
/** 탄약 상자 */
const buildBox = () => [
  slab([[165.6, 101.4], [203.6, 101.4], [204.6, 102.6], [204.6, 130], [203.4, 131.6], [166, 131.6], [164.6, 130], [164.6, 102.6]], BOX, 0.014),
];
const buildBoxEdge = () => [
  slab(rect(164, 102, 205.2, 103.4), BOX + 0.004, 0.005), slab(rect(164, 128, 205.2, 129.6), BOX + 0.004, 0.005),
  slab([[164.6, 129], [172.6, 129], [171.6, 132], [165.4, 132]], BOX + 0.002, 0.006), slab([[196.4, 129], [204.6, 129], [204, 132], [197.4, 132]], BOX + 0.002, 0.006),
];

/** 총열을 감싼 마디진 통 */
const buildShroud = () => [
  tube([[205, 0], [205, 0.07], [207, 0.076], [235, 0.076], [237, 0.07], [237.4, 0.05], [237.4, 0]], BARREL_Y),
];
const buildJacket = () => [
  tube([[237, 0], [237, 0.05], [238.4, 0.05], [239, 0.06], [245, 0.065], [249.4, 0.06], [250.4, 0.052], [252, 0.052], [253, 0.057], [262, 0.057], [262, 0.05], [278, 0.05], [278, 0]], BARREL_Y),
];
const buildCollar = () => [
  tube([[262, 0], [262, 0.062], [262.8, 0.066], [270.4, 0.066], [271.2, 0.06], [277, 0.058], [277.8, 0.052], [277.8, 0]], BARREL_Y),
  slab([[262.4, 80], [270, 80], [270, 90], [262.4, 90]], 0.03, 0.004),
];
const buildShroudTrim = () => plate(rect(216, 91, 225, 92.6), 0.0775, 0.02, 0.003);
const buildBarrel = () => [tube([[276, 0.02], [276, 0.034], [330, 0.034], [330, 0.02]], BARREL_Y), drum(326, 330, 0.044, AXIS)];
/** 총구: 앞이 넓은 네모난 소염기. 옆으로 큰 창이 뚫렸다 */
const box = (half, top, bottom, cut) => [[-half + cut, top], [half - cut, top], [half, top + cut * 100], [half, bottom - cut * 100], [half - cut, bottom], [-half + cut, bottom], [-half, bottom - cut * 100], [-half, top + cut * 100]];
const buildMuzzle = () => [
  loft([[329, 0.036, 88, 95.6, 0.02, 0.02], [331, 0.044, 86.6, 96.2, 0.016, 0.016], [337, 0.06, 84.8, 97.8, 0.014, 0.014], [337.6, 0.06, 84.6, 97.9, 0.014, 0.014]]),
  slab([[337, 84.6], [340, 84], [345.4, 84], [345.4, 89.8], [341, 90.2], [337, 90.6]], 0.062, 0.006),
  slab([[337, 96.8], [345.4, 96.8], [345.4, 98.8], [340, 98.6], [337, 98]], 0.062, 0.006),
  rail(box(0.068, 84, 98.8, 0.014), 344.6, 351.6, 0.004, [[AXIS, BORE + 0.006]]),
];

/** 총열 위의 가는 관을 덮은 판과 앞 마디 */
const buildGasCover = () => [
  slab([[208.6, 75.6], [240, 75.6], [246, 73.6], [256, 73.6], [261.6, 75], [261.6, 83.6], [256, 84.6], [208.6, 84.6]], 0.046, 0.01),
];
const buildGas = () => [
  tube([[260, 0], [260, 0.034], [261.6, 0.037], [270, 0.037], [270.6, 0.028], [276, 0.028], [276.4, 0.024], [276.4, 0.014], [275, 0.012], [275, 0]], Y(GAS)),
];
const buildGasDark = () => [
  ...sides((side) => [screw(257.6, 79.4, side * 0.04, 0.026)]),
  ...plate(rect(209.6, 82.2, 255, 83), 0.0475),
];
const buildGasTrim = () => [
  ...Array.from({ length: 14 }, (_, i) => 214.6 + i * 2.8).flatMap((px) => plate(rect(px, 79, px + 1.7, 80.2), 0.0475)),
  ...sides((side) => [screw(257.6, 78.6, side * 0.044, 0.014)]),
];

/** 총열 밑 손받침 */
const buildForegrip = () => [
  loft([[207.4, GUARD - 0.03, 103, 116, 0.02, 0.03], [209, GUARD - 0.01, 101, 119, 0.02, 0.04], [213, GUARD, 100.6, 121, 0.02, 0.045], [240, GUARD, 100.6, 121, 0.02, 0.045], [252, GUARD, 100.6, 120.4, 0.02, 0.045], [256, GUARD - 0.01, 100.6, 119, 0.02, 0.04], [257.6, GUARD - 0.024, 101.4, 115, 0.02, 0.03]]),
  slab([[250, 100], [269.6, 100], [269.8, 109], [266, 107.4], [262, 107.4], [259, 109.6], [256.6, 114], [250, 114]], 0.056, 0.008),
];
/** 손받침 옆면에 덧댄 밝은 판과 그늘진 홈 */
const buildForegripPlate = () => plate([[213.6, 102.4], [217.4, 102.4], [219.6, 107.6], [246, 107.6], [252.6, 102.2], [250, 101.2], [236.6, 101.2], [234, 103.2], [219.6, 103.2], [217.6, 101.4]], GUARD + 0.004, 0.02, 0.004);
const buildForegripDark = () => plate([[215, 111.4], [250, 110.4], [253, 107.6], [253.6, 110], [250, 113.6], [220, 116], [215, 115.4]], GUARD + 0.0015);

/** 앞으로 내려 접은 두 다리 받침 */
const LEG = [[262.8, 110.6], [265, 109.8], [280, 112.8], [286, 115.4], [317, 124.2], [320.6, 124.2], [321.6, 126], [320.8, 134.8], [316.4, 134.8], [315.2, 129.2], [312, 127.4], [282, 120.2], [272, 119.8], [263.4, 118.6]];
const HOLES = [[289.4, 117.6], [294, 118.8], [298.6, 120], [303.2, 121.3], [307.8, 122.5], [312.4, 123.8]];
const buildBipod = () => sides((side) => [slab(LEG, 0.012, 0.004, HOLES.map(([px, py]) => rect(px - 1, py - 0.5, px + 1, py + 0.6))).translate(0, 0, side * 0.052)]);
const buildBipodDark = () => [
  slab([[258, 110], [266, 109.6], [270, 113], [268, 117.6], [260, 118]], 0.041, 0.006),
  ...sides((side) => [bar([276, 118, side * 0.034], [318, 129.4, side * 0.034], 0.011), screw(266.6, 113.6, side * 0.058, 0.022), bar([304.6, 128.6, side * 0.052], [309, 130, side * 0.052], 0.013)]),
];
const buildBipodTrim = () => [
  ...sides((side) => [screw(266.6, 113.6, side * 0.061, 0.012),
    // 바닥에 닿는 발
    slab([[327.4, 124], [330.2, 122.4], [330, 126], [327.6, 133], [324.6, 134.6], [324.2, 133], [326, 130]], 0.032, 0.005).translate(0, 0, side * 0.05),
    bar([319, 126.6, side * 0.05], [327.6, 127.4, side * 0.05], 0.014)]),
];

/** 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 붙일 면] */
const DEFAULT_DECALS = [
  ['name', 0.2, 0.05, 260.6, 63.6, 0.0476],
  ['ammo', 0.24, 0.12, 184.6, 117, BOX + 0.0014],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {{ surfaces?: Record<string, string>, decals?: [string, ...number[]][], sheet?: Record<string, number[]> }} [options]
 * @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]}
 */
export function buildMa70Parts({ surfaces = {}, decals = DEFAULT_DECALS, sheet = DECALS } = {}) {
  return assemble([
    ['butt', 'dark', buildButt(), 0.4],
    ['rods', 'steel', buildRods(), 0.4],
    ['sleeves', 'gunmetal', buildSleeves(), 0.4],
    ['rear', 'bronze', buildRear(), 0.5],
    ['frame', 'frame', buildFrame(), 0.32],
    ['side-plate', 'frame', buildSidePlate(), 0.32],
    ['cover', 'polymer', buildCover(), 0.32],
    ['cover-plate', 'frame', buildCoverPlate(), 0.32],
    ['rear-sight', 'polymer', buildRearSight(), 0.32],
    ['handle-frame', 'dark', buildHandleFrame(), 0.3],
    ['handle', 'polymer', buildHandle(), 0.32],
    ['bolt', 'steel', buildBolt(), 0.4],
    ['grip', 'polymer', buildGrip(), 0.32],
    ['guard', 'dark', [...buildGuard(), ...buildTrigger()], 0.3],
    ['chamber', 'chamber', buildChamber(), 0.6],
    ['box', 'box', buildBox(), 0.6],
    ['box-edge', 'box', buildBoxEdge(), 0.6],
    ['shroud', 'bronze', buildShroud(), 0.5, AXIS],
    ['jacket', 'gunmetal', buildJacket(), 0.5, AXIS],
    ['collar', 'gunmetal', buildCollar(), 0.4],
    ['barrel', 'gunmetal', buildBarrel(), 0.5, AXIS],
    ['muzzle', 'gunmetal', buildMuzzle(), 0.4],
    ['gas-cover', 'frame', buildGasCover(), 0.32],
    ['gas', 'gunmetal', buildGas(), 0.4],
    ['foregrip', 'polymer', buildForegrip(), 0.32],
    ['foregrip-plate', 'frame', buildForegripPlate(), 0.32],
    ['bipod', 'leg', buildBipod(), 0.5],
    ['trim', 'steel', [...buildRearTrim(), ...buildFrameTrim(), ...buildCoverTrim(), ...buildShroudTrim(), ...buildGasTrim(), ...buildBipodTrim()], 0.3],
    ['details', 'dark', [...buildButtDark(), ...buildRearDark(), ...buildFrameDark(), ...buildCoverDark(), ...buildHandleDark(), ...buildGripDark(), ...buildChamberDark(), ...buildGasDark(), ...buildForegripDark(), ...buildBipodDark()], 0.3],
  ], { surfaces, plugs: [plug(337.8, 0.05, BARREL_Y)], decals, sheet });
}

export async function writeMa70(outputPath) {
  const { decal, ...surfaces } = await buildMa70Textures();
  await writeModel(outputPath, 'ma70-hb', buildMa70Parts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/ma70-hb.glb');
  await writeMa70(output);
  const { size } = await stat(output);
  console.log(`models/ma70-hb.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
