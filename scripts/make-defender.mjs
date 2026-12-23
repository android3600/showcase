// 컨스티튜셔널 암즈 M2067 디펜더 모델 만들기: 도형을 조립해 models/defender.glb 로 내보낸다
// 나무위키의 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:defender 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildDefenderTextures, DECALS } from './defender-textures.mjs';
import { createKit } from './machinegun-tools.mjs';
import { rect } from './make-shigure.mjs';
import { smoothOutline, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const AXIS = 87; // 총열
const TUBE = 85; // 몸통이 되는 굵은 통
const DRUM = 111.6; // 통 모양 탄창
export const BARREL_Y = Y(AXIS);
const BORE = 0.026;
const TUBE_R = 0.112;
const DRUM_R = 0.143;
const HOUSING = 0.082; // 통 위에 얹은 몸체 두께의 절반
const FORE = 0.062; // 총열 밑 앞덮개
const SIDE = [0.15, 0.226]; // 오른쪽 옆에 매단 손잡이 뭉치의 z 범위

const { sides, slab, layer, plate, loft, bar, bentTube, drum, tube, screw, pipe, plug, trigger, assemble } = createKit(X, Y);

/** 어깨판과 뒤의 끈 고리 */
const buildButt = () => [
  slab(smoothOutline([[33.4, 67.4], [35.4, 66.4], [40, 66.6], [41.4, 68.6], [41, 80], [41.2, 92], [41.4, 102], [40, 106.4], [37, 107.8], [34, 106], [32.6, 101], [32.8, 84], [32.8, 71]], 60), 0.075, 0.016),
];
const buildButtTrim = () => [
  ...sides((side) => [73.6, 79, 84, 89, 98.6].map((py) => screw(35.4, py, side * 0.067, 0.008))),
  ...bentTube([[40.6, 93.6], [45, 95.4], [44, 101.6], [42.6, 102.6]], 0.009),
];
/** 개머리: 비스듬한 윗팔과 아래 덩어리 */
const buildStock = () => [
  slab([[42.6, 67.2], [57, 67.2], [70, 64.4], [84, 61.2], [99, 60.4], [99, 74], [57, 74], [55, 70.6], [42.6, 70.6]], 0.06, 0.014),
  slab([[56, 77.4], [99, 77.4], [99, 95], [85.4, 95], [76.4, 90], [56, 90]], 0.068, 0.012),
];
const buildStockRods = () => [
  ...sides((side) => [drum(39, 98, 0.013, 77, side * 0.045)]),
  slab(rect(39, 80, 57, 88.8), 0.045, 0.006),
];
const buildStockDark = () => [
  slab(rect(42, 70.4, 99, 78), 0.04, 0.004),
  ...plate(rect(86.4, 70, 90.6, 71.6), 0.0612),
  ...sides((side) => [44.6, 48.8, 53.6].map((px) => screw(px, 85, side * 0.037, 0.009))),
];
const buildStockTrim = () => sides((side) => [screw(89, 66.2, side * 0.053, 0.013)]);

/** 몸통이 되는 굵은 통과 앞 목 */
const buildTube = () => [
  tube([[97.6, 0], [97.6, TUBE_R - 0.014], [98.6, TUBE_R], [201, TUBE_R], [202, TUBE_R + 0.005], [206, TUBE_R + 0.005], [207, TUBE_R - 0.002], [214.6, TUBE_R - 0.002], [216, 0.09], [216, 0]], Y(TUBE)),
];
const buildCollar = () => [
  tube([[215, 0], [215, 0.089], [217, 0.092], [221, 0.092], [222, 0.083], [227, 0.076], [229.4, 0.066], [229.4, 0]], Y(AXIS)),
];
const buildTubeTrim = () => [
  ...sides((side) => [screw(111.6, 84, side * (TUBE_R - 0.004), 0.016), screw(219, 84, side * 0.086, 0.012), screw(210, 84, side * (TUBE_R - 0.01), 0.012)]),
  ...plate(rect(99, 72, 105.6, 75), 0.09, 0.03, 0.005),
];

/** 통 위에 얹은 몸체 */
const buildHousing = () => [
  slab([[98.6, 64.6], [101, 60.4], [106, 56.4], [111, 54.4], [137, 54.4], [200.6, 54.4], [201.6, 56], [201.6, 73.6], [180, 76], [98.6, 76]], HOUSING, 0.01),
];
/** 뒤쪽의 우묵한 창과 이음새 */
const buildHousingDark = () => [
  ...plate([[112.6, 60.4], [131, 60.4], [132, 64.6], [130, 66.8], [113.6, 66.8]], HOUSING + 0.0015),
  ...plate(rect(99.6, 72, 145, 73.6), HOUSING + 0.0015),
  ...plate(rect(101, 64.6, 112, 65.2), HOUSING + 0.0012),
  // 윗면 레일
  slab(rect(122, 52.6, 200, 55.4), 0.03, 0.004),
  // 뒤 가늠자
  slab([[111, 55], [111.8, 51.4], [113.4, 50], [115, 51.4], [116, 55]], 0.02, 0.005),
];
const buildHousingTrim = () => [
  ...plate(rect(113.6, 66, 131.6, 67.2), HOUSING + 0.003),
  ...plate(rect(117, 62.6, 128, 64), HOUSING + 0.003),
];
/** 오른쪽 옆으로 내민 선반과 손잡이 뭉치의 뼈대 */
const buildShelf = () => [
  layer([[137, 55.6], [201.6, 55.6], [202.4, 57], [202.4, 69.4], [137, 69.4], [135.6, 67.4], [135.6, 60]], 0.06, SIDE[1] - 0.012, 0.01),
  layer([[138.6, 61.6], [180, 61.6], [180, 68.6], [161, 68.6], [138.6, 67.6]], SIDE[1] - 0.03, SIDE[1] - 0.002, 0.004),
];
/** 앞쪽에서 통과 탄창을 감싸 내려오는 받침 */
const buildBracket = () => [
  layer([[180.4, 60], [202.6, 60], [202.6, 90.4], [199, 92], [198, 102.4], [196.4, 104.4], [187.4, 104.4], [186.2, 102.4], [186.2, 90.8], [180.4, 82.6]], SIDE[0] - 0.02, SIDE[1] + 0.006, 0.009),
];
const buildModuleDark = () => [
  layer(smoothOutline([[184.6, 71.6], [194, 71.2], [195, 73], [193.4, 76], [185.6, 76.4], [184.2, 74]], 36), SIDE[1], SIDE[1] + 0.0085, 0.002),
  layer([[168, 66], [173, 63.8], [177, 64.2], [177.4, 66.6], [172.6, 67.2]], SIDE[1] - 0.01, SIDE[1] + 0.004, 0.002),
  layer(rect(193, 67.6, 197.6, 68.8), SIDE[1], SIDE[1] + 0.0085, 0.002),
  ...[[158, 64.6], [139.6, 64.2]].map(([px, py]) => screw(px, py, SIDE[1] - 0.008, 0.014)),
  // 방아쇠가 매달린 밑판
  layer(rect(145, 68.8, 181, 71.6), SIDE[0] + 0.004, SIDE[1] - 0.012, 0.004),
];
const buildModuleTrim = () => [
  layer(rect(149, 62.4, 153, 64), SIDE[1] - 0.012, SIDE[1] + 0.002, 0.002),
  layer(rect(193, 60.8, 197, 62.6), SIDE[1], SIDE[1] + 0.0095, 0.002),
  ...[[196, 87.4], [187.6, 62.4], [184, 80]].map(([px, py]) => screw(px, py, SIDE[1] - 0.001, 0.009)),
  // 통에 붙은 은빛 방아쇠울
  ...bentTube([[164.6, 71], [165.6, 77.6], [168.6, 78.8], [180.6, 78.8]].map(([px, py]) => [px, py, (SIDE[0] + SIDE[1]) / 2]), 0.011),
];
const buildGrip = () => [
  layer(smoothOutline([[148.6, 70], [163.4, 70], [162.6, 74.6], [160, 78], [157.6, 79.4], [158.6, 81.4], [159, 84], [156.6, 86.4], [156.4, 88.6], [157.4, 91], [154.6, 94], [155.4, 97], [157, 100], [155.4, 102], [150, 100.8], [140.4, 97.4], [140.2, 95.6], [142.6, 91], [145.6, 82], [147.6, 74]], 110), SIDE[0], SIDE[1] - 0.004, 0.022),
];
const buildTrigger = () => [trigger([[166.4, 70.6, 3.4], [166.8, 72.6, 3], [168, 74.6, 2.3], [169.8, 76.4, 1.4]], 0.02).translate(0, 0, (SIDE[0] + SIDE[1]) / 2)];
/** 왼쪽 면: 장전 손잡이가 오가는 홈과 덮개 */
const buildLeft = () => [
  layer([[140, 57], [198, 57], [199, 58.4], [199, 70], [196, 72], [142, 72], [139, 69.6]], -HOUSING - 0.02, -HOUSING + 0.01, 0.006, [rect(150, 61, 188, 63.6)]),
];
const buildLeftTrim = () => [
  layer(rect(150, 61, 188, 63.6), -HOUSING - 0.004, -HOUSING + 0.006, 0.002),
  bar([182, 62.3, -HOUSING - 0.004], [182, 62.3, -HOUSING - 0.085], 0.017),
  ...[[144, 68.6], [194.6, 68.6], [144, 59.8]].map(([px, py]) => screw(px, py, -HOUSING - 0.013, 0.011)),
];

/** 통 모양 탄창: 앞뒤 마개와 걸쇠 */
const buildDrum = () => [drum(95.4, 205, DRUM_R, DRUM)];
const capNotches = (left, right) => Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * 2 * Math.PI + Math.PI / 8;
  return slab(rect(left, DRUM - 1.7, right, DRUM + 1.7), 0.011, 0.004)
    .translate(0, DRUM_R - 0.004 - Y(DRUM), 0).rotateX(angle).translate(0, Y(DRUM), 0);
});
const buildDrumCaps = () => [
  drum(94, 97.4, DRUM_R - 0.012, DRUM), drum(203.4, 206.4, DRUM_R - 0.012, DRUM),
  ...capNotches(93.6, 98), ...capNotches(202.8, 207),
];
const buildDrumTrim = () => [
  ...sides((side) => [122, 184.6].map((px) => slab(rect(px - 6.8, -0.7, px + 6.8, 0.7), 0.006, 0.003).translate(0, -Y(0) + DRUM_R + 0.001, 0).rotateX(side * 2.16).translate(0, Y(DRUM), 0))),
];
const buildDrumDark = () => [tube([[159, DRUM_R - 0.004], [159, DRUM_R + 0.001], [159.6, DRUM_R + 0.001], [159.6, DRUM_R - 0.004]], Y(DRUM))];
/** 통과 탄창을 잇는 걸쇠 */
const buildClasp = () => [
  ...sides((side) => [layer([[118.4, 92], [127.6, 92], [127.6, 98.6], [126, 102.6], [119.6, 102.6], [118.4, 98.6]], 0.085, 0.137, 0.006)].map((g) => (side > 0 ? g : g.rotateY(Math.PI).translate(2 * X(123), 0, 0)))),
  slab(rect(104, 92, 196, 100), 0.05, 0.006),
];
const buildClaspTrim = () => sides((side) => [slab(rect(119.4, 99, 126.6, 101.6), 0.008, 0.003).translate(0, 0, side * 0.139)]);

/** 몸체 앞으로 나온 두 관 */
const buildPorts = () => [
  drum(196, 212, 0.034, 60), tube([[196, 0], [196, 0.044], [213, 0.044], [217.8, 0.038], [217.8, 0.022], [215.6, 0.02], [215.6, 0]], Y(68.6)),
];
const buildPortsDark = () => [drum(211, 213, 0.028, 60), drum(200, 204, 0.05, 68.6)];
/** 접어 둔 앞 가늠쇠 막대 */
const buildFlipSight = () => [
  slab([[206, 74.6], [233, 74.6], [234, 77], [246, 76], [249, 75.6], [251, 73.4], [253.6, 72.6], [256, 74], [257.6, 77], [257.6, 79], [206, 79]], 0.02, 0.005, [rect(238, 77, 243, 78), rect(246, 77, 250, 78)]),
];

const buildBarrel = () => [
  tube([[228, 0.03], [228, 0.05], [306, 0.05], [306, 0.03]], BARREL_Y),
  tube([[308, 0.04], [308, 0.062], [309, 0.066], [334, 0.062], [336, 0.054], [336, 0.03]], BARREL_Y),
  slab(rect(310, 79.6, 328, 83), 0.036, 0.007),
];
/** 총구: 옆으로 트인 소염기 */
const buildMuzzle = () => [
  pipe(335.6, 340.8, 0.05, BORE, BARREL_Y), pipe(344.6, 351.8, 0.055, BORE, BARREL_Y),
  slab([[340, 81.8], [345.4, 81.6], [345.4, 84], [340, 84]], 0.034, 0.006), slab([[340, 90], [345.4, 90], [345.4, 92.4], [340, 92.2]], 0.034, 0.006),
];
const buildBarrelDark = () => [
  slab(rect(306, 82, 311, 95), 0.046, 0.005),
  ...plate(rect(311.6, 83, 328, 83.7), 0.0605, 0.03, 0.002),
];
/** 총열 밑 칠한 앞덮개 */
const buildFore = () => [
  loft([[214, FORE, 93.4, 114, 0.012, 0.03], [320, FORE, 93.4, 114, 0.012, 0.03], [326, FORE - 0.002, 93.4, 112, 0.012, 0.03], [331, FORE - 0.006, 93.4, 104, 0.012, 0.024], [333.4, FORE - 0.012, 93.4, 99, 0.012, 0.02]]),
];
const buildForeDark = () => [
  slab([[214, 88], [334, 88], [333.4, 94.6], [214, 94.6]], 0.042, 0.005),
];
const buildForeLine = () => [...sides((side) => [drum(230, 333, 0.006, 91.4, side * 0.043)])];
/** 옆면에 덧댄 검은 판. 세 쌍의 긴 홈이 있다 */
const PANEL = [[205, 103.6], [264, 103.6], [264, 118.4], [229.4, 118.4], [221, 121.2], [205, 121.2]];
const buildPanel = () => [slab(PANEL, FORE + 0.018, 0.009)];
const buildPanelTrim = () => [
  ...[215.8, 230, 244.4].flatMap((px) => [108.4, 111.2].flatMap((py) => plate(rect(px, py - 0.4, px + 9.4, py + 0.4), FORE + 0.0192))),
  ...sides((side) => [[209.6, 109.6], [259.6, 109.2]].map(([px, py]) => screw(px, py, side * (FORE + 0.011), 0.01))),
];

/** 총열 위에 세운 기둥과 뒤로 뻗은 운반 손잡이 */
const buildPost = () => [
  slab([[285.4, 61], [289, 58.4], [301.4, 58.4], [301.8, 60], [301.8, 79.6], [286.6, 79.6], [286.6, 67]], 0.05, 0.007),
  slab([[283, 79], [304.4, 79], [304, 82.6], [302, 84], [285, 84], [282.6, 82]], 0.062, 0.006),
];
const buildPostDark = () => [
  slab(rect(284.6, 65, 288, 79), 0.036, 0.004),
  slab(rect(282, 59, 288, 65.6), 0.03, 0.005),
  // 가늠쇠
  slab([[291, 59], [291.6, 54], [293.4, 53], [293.4, 48.4], [297, 48.4], [297.4, 53], [298, 59]], 0.026, 0.005),
];
const buildPostTrim = () => [
  ...plate([[286, 60], [288, 60], [301.6, 63.4], [301.6, 65], [288, 61.8]], 0.0515),
  ...sides((side) => [screw(299.6, 69, side * 0.043, 0.009)]),
  slab(rect(293.6, 48, 297, 49.6), 0.02, 0.004),
];
const buildHandle = () => [
  loft([[232.6, 0.036, 57.2, 66, 0.02, 0.02], [234.4, 0.046, 55.8, 67, 0.024, 0.024], [283, 0.046, 55.8, 67, 0.024, 0.024], [285, 0.036, 57.4, 65.6, 0.02, 0.02]]),
];

/** 접어 올린 두 다리 받침 */
const LEG = [[330.4, 103.6], [333, 101.6], [338.4, 102], [341.4, 105.4], [345, 111], [344.4, 113], [324.4, 121.8], [319, 121.2], [283.8, 135.6], [286, 138.6], [280.8, 140.2], [275, 128.6], [279.4, 126.4], [282.6, 129.6], [318, 114.6], [327.4, 110.4]];
const buildBipod = () => [
  ...sides((side) => [slab(LEG, 0.013, 0.004).translate(0, 0, side * 0.058)]),
  slab([[330, 100], [336, 100], [341, 106], [341, 110], [335, 111], [329, 106]], 0.046, 0.006),
];
const buildBipodDark = () => [
  ...sides((side) => [bar([279, 127.6, side * 0.032], [326, 109.4, side * 0.032], 0.01), bar([277, 125, side * 0.022], [320, 109, side * 0.022], 0.008), screw(338, 108.6, side * 0.066, 0.024),
    slab([[268.6, 124.4], [272, 122.6], [276.4, 134], [274.6, 137], [272.4, 136]], 0.022, 0.006).translate(0, 0, side * 0.035)]),
];
const buildBipodTrim = () => [
  ...sides((side) => [slab([[322.6, 114.4], [329.6, 111.6], [330.6, 113.6], [323.6, 116.6]], 0.004, 0.002).translate(0, 0, side * 0.0715)]),
];

/** 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 붙일 면]. 이음새 없이 앞덮개와 개머리에 붙는다 */
const DEFAULT_DECALS = [
  ['mark', 0.44, 0.11, 285.4, 103, FORE + 0.0014],
  ['tag', 0.05, 0.026, 78.6, 70.4, 0.0614],
  ['tag', 0.07, 0.034, 223.6, 100.6, FORE + 0.0014],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {{ surfaces?: Record<string, string>, decals?: [string, ...number[]][], sheet?: Record<string, number[]> }} [options]
 * @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]}
 */
export function buildDefenderParts({ surfaces = {}, decals = DEFAULT_DECALS, sheet = DECALS } = {}) {
  return assemble([
    ['butt', 'dark', buildButt(), 0.4],
    ['stock', 'olive', buildStock(), 0.32],
    ['stock-rods', 'gunmetal', buildStockRods(), 0.4],
    ['tube', 'shell', buildTube(), 0.8, TUBE],
    ['collar', 'shell', buildCollar(), 0.6, AXIS],
    ['housing', 'olive', buildHousing(), 0.32],
    ['shelf', 'olive', [...buildShelf(), ...buildLeft()], 0.32],
    ['bracket', 'olive', buildBracket(), 0.32],
    ['grip', 'polymer', buildGrip(), 0.32],
    ['trigger', 'steel', buildTrigger(), 0.3],
    ['drum', 'shell', buildDrum(), 0.8, DRUM],
    ['drum-caps', 'shell', buildDrumCaps(), 0.5],
    ['clasp', 'polymer', buildClasp(), 0.32],
    ['ports', 'gunmetal', buildPorts(), 0.4],
    ['flip-sight', 'olive', buildFlipSight(), 0.32],
    ['barrel', 'gunmetal', buildBarrel(), 0.5, AXIS],
    ['muzzle', 'dark', buildMuzzle(), 0.4],
    ['fore', 'olive', buildFore(), 0.32],
    ['panel', 'polymer', buildPanel(), 0.32],
    ['post', 'polymer', buildPost(), 0.32],
    ['handle', 'olive', buildHandle(), 0.32],
    ['bipod', 'leg', buildBipod(), 0.5],
    ['trim', 'steel', [...buildButtTrim(), ...buildStockTrim(), ...buildTubeTrim(), ...buildHousingTrim(), ...buildModuleTrim(), ...buildLeftTrim(), ...buildDrumTrim(), ...buildClaspTrim(), ...buildForeLine(), ...buildPanelTrim(), ...buildPostTrim(), ...buildBipodTrim()], 0.3],
    ['details', 'dark', [...buildStockDark(), ...buildHousingDark(), ...buildModuleDark(), ...buildDrumDark(), ...buildPortsDark(), ...buildBarrelDark(), ...buildForeDark(), ...buildPostDark(), ...buildBipodDark()], 0.3],
  ], { surfaces, plugs: [plug(336.6, BORE + 0.001, BARREL_Y)], decals, sheet });
}

export async function writeDefender(outputPath) {
  const { decal, ...surfaces } = await buildDefenderTextures();
  await writeModel(outputPath, 'defender', buildDefenderParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/defender.glb');
  await writeDefender(output);
  const { size } = await stat(output);
  console.log(`models/defender.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
