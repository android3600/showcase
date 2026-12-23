// 밀리테크 MK. 31 HMG 모델 만들기: 도형을 조립해 models/mk31-hmg.glb 로 내보낸다
// 나무위키의 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:mk31 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createKit } from './machinegun-tools.mjs';
import { rect } from './make-shigure.mjs';
import { buildMk31Textures, DECALS } from './mk31-textures.mjs';
import { smoothOutline, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const AXIS = 89.6; // 총열
export const BARREL_Y = Y(AXIS);
const BORE = 0.024;
const TRAY = 0.125; // 아래쪽 긴 몸체 두께의 절반
const REAR = 0.1; // 뒤쪽 윗몸체
const FEED = 0.15; // 탄이 들어가는 노란 틀
const TOP = 0.095; // 총열 위의 큰 상자
const CAGE = 0.2; // 손잡이를 두른 노란 틀의 z

const { sides, slab, layer, plate, loft, wire, bar, bentTube, tube, screw, ring, pipe, plug, trigger, assemble } = createKit(X, Y);

/** 아래쪽 긴 몸체. 윗모서리를 비스듬히 깎았다 */
const buildTray = () => [
  loft([[41, TRAY - 0.012, 98, 114, 0.02, 0.02], [42.4, TRAY, 98, 115.4, 0.03, 0.02], [88, TRAY, 98, 115.4, 0.03, 0.02], [98, TRAY, 98, 120.6, 0.03, 0.02], [130, TRAY, 98, 121.4, 0.03, 0.02]]),
  loft([[128, TRAY, 98, 121, 0.03, 0.02], [131, TRAY, 98, 114.6, 0.035, 0.02], [176, TRAY, 97.4, 114.6, 0.045, 0.02], [180, TRAY, 97.4, 117.6, 0.045, 0.02], [264, TRAY, 97.4, 117.6, 0.045, 0.02], [266, TRAY - 0.006, 98, 117, 0.045, 0.02]]),
  slab([[262, 97.6], [270, 97.6], [273.4, 94], [276, 91.4], [280, 91.4], [280.6, 100], [277, 103], [275.4, 108], [271, 113], [262, 116.6]], 0.08, 0.009),
];
const buildTrayDark = () => [
  slab(rect(277, 100, 282.4, 114), 0.075, 0.006),
  ...plate(rect(229, 100.4, 244.6, 101.6), TRAY + 0.001, 0.05),
  ...plate(rect(228.8, 102, 229.8, 116.4), TRAY + 0.0014), ...plate(rect(243.8, 102, 244.8, 116.4), TRAY + 0.0014),
  ...plate(rect(92, 113.4, 128, 114.4), TRAY + 0.0014),
  // 배 밑의 둥근 돌기
  slab(smoothOutline([[50, 114], [51, 119], [54.4, 121.4], [59, 120.6], [62, 117], [62, 114]], 40), 0.05, 0.008),
];
const buildTrayTrim = () => [
  ...sides((side) => [bar([42, 98.8, side * 0.112], [122, 98.8, side * 0.112], 0.007)]),
  ...sides((side) => [[231.6, 112.6], [242, 112.6]].map(([px, py]) => screw(px, py, side * (TRAY - 0.007), 0.012))),
  // 앞 끝에서 돌아 올라가는 은빛 관
  ...sides((side) => [wire([[256, 114.4, side * 0.1], [264, 114.6, side * 0.1], [270.6, 113, side * 0.098], [274, 110, side * 0.094], [275.4, 106.6, side * 0.088]], 0.013)]),
];
/** 거치대에 물리는 아래 고리 */
const buildLug = () => [slab([[176, 113], [212, 113], [212, 121], [209.6, 124.4], [185.4, 124.4], [181.6, 121.4]], 0.07, 0.009)];
const buildLugTrim = () => sides((side) => [187.4, 204].flatMap((px) => [slab([[px - 1.2, 118], [px + 0.8, 118], [px + 1.4, 123], [px - 1.4, 123]], 0.006, 0.002).translate(0, 0, side * 0.071)]));

/** 뒤쪽 윗몸체와 비스듬한 덮개 */
const buildRear = () => [
  slab([[41.2, 79.4], [98, 79.4], [98, 99], [41.2, 99]], REAR, 0.01),
  slab([[99, 75], [101, 74], [114.6, 74], [129, 82], [129, 85], [99, 85]], 0.085, 0.01),
];
const buildRearDark = () => [
  ...plate([[46, 84.6], [62, 82], [82, 82], [82, 96.6], [46, 96.6]], REAR + 0.0015),
  ...sides((side) => [screw(122, 89.4, side * 0.062, 0.05), slab(rect(98, 95, 130, 99.4), 0.02, 0.004).translate(0, 0, side * 0.06)]),
  // 접이식 손잡이의 축
  slab([[92, 68], [97.4, 66], [101, 69], [106, 73.4], [106, 76], [98, 76]], 0.05, 0.006),
];
const buildRearTrim = () => [
  ...plate(rect(54, 90.6, 62, 91.8), REAR + 0.0065), ...plate(rect(52, 88.8, 76, 89.6), REAR + 0.0045),
  ...plate([[101, 74.2], [114.6, 74.2], [128.8, 82], [128.8, 83], [114.4, 75.4], [101, 75.4]], 0.0865),
  ...sides((side) => [[115, 85.6], [115, 92.6]].map(([px, py]) => screw(px, py, side * 0.052, 0.009))),
];
/** 위로 젖혀진 뒤 손잡이 */
const buildLever = () => [
  slab(smoothOutline([[71.2, 68.4], [72.4, 62.6], [74.6, 60], [78, 59.4], [85.6, 62.6], [93, 67], [100.6, 72.4], [102, 78], [99, 80.4], [93.6, 78.4], [86, 73.6], [78, 70.6]], 70), 0.052, 0.016),
];

/** 오른쪽 손잡이와 그것을 두른 노란 관 */
const CAGE_PATH = [[36.6, 95, CAGE], [62, 80.6, CAGE], [85, 80.4, CAGE], [95.4, 83.4, CAGE], [97, 88, CAGE], [97, 98, CAGE], [87, 114.4, CAGE], [81.4, 116, CAGE], [75, 112.4, CAGE]];
const buildCage = () => [
  ...bentTube(CAGE_PATH, 0.02),
  ...bentTube([[36.6, 95, CAGE], [37.6, 110.6, CAGE], [42.4, 115.4, CAGE], [58.6, 115.4, CAGE]], 0.02),
  // 몸체와 잇는 가로대
  ...[[37, 100], [62, 80.6], [95.4, 83.4], [44, 115.4]].map(([px, py]) => bar([px, py, 0.07], [px, py, CAGE], 0.018)),
  layer(rect(66, 79.4, 73, 84), CAGE - 0.018, CAGE + 0.012, 0.005),
  // 어깨 쪽 뒤 끝을 가로지르는 관
  bar([36.6, 95, CAGE], [36.6, 95, -0.13], 0.02), bar([37.6, 110.6, CAGE], [37.6, 110.6, -0.13], 0.02), bar([36.6, 95, -0.13], [37.6, 110.6, -0.13], 0.02),
];
const buildGrip = () => [
  bar([86.4, 82.6, CAGE - 0.006], [68.6, 109, CAGE - 0.006], 0.044, 0.05, 32),
  bar([88.6, 81.4, CAGE - 0.006], [86.4, 84, CAGE - 0.006], 0.036, 0.05, 32),
];
const buildGripDark = () => [
  // 손잡이 밑 마디와 방아쇠 뭉치
  bar([69.4, 107.8, CAGE - 0.006], [66, 112.8, CAGE - 0.006], 0.056, 0.046, 32),
  ...bentTube([[59, 113, CAGE], [66, 116, CAGE], [73, 117, CAGE], [79, 118, CAGE]], 0.024),
  ...bentTube([[73, 116, CAGE], [71, 121, CAGE]], 0.02),
];
const buildGripTrim = () => [
  bar([60, 113.4, CAGE + 0.02], [64.6, 115.4, CAGE + 0.02], 0.011), bar([66, 115.4, CAGE + 0.02], [71.4, 116.8, CAGE + 0.02], 0.011),
];
const buildTrigger = () => [trigger([[80, 91.6, 3.4], [82.4, 93.4, 3], [83.6, 96, 2.4], [83.6, 98.4, 1.5]], 0.02).translate(0, 0, CAGE - 0.006)];

/** 총열을 따라 이어지는 굵기가 다른 통들 */
const buildCore = () => [
  tube([[96, 0], [96, 0.064], [130, 0.064], [130, 0.072], [198, 0.072], [198.8, 0.064], [206, 0.064], [206.8, 0.056], [214, 0.056], [214.8, 0.063], [226, 0.063], [226, 0]], BARREL_Y),
];
const buildShroud = () => [
  tube([[226, 0], [226, 0.06], [236, 0.06], [237, 0.066], [286, 0.066], [288, 0.056], [299, 0.056], [299, 0]], BARREL_Y),
];
/** 덮개 둘레의 식힘 골 */
const buildShroudRings = () => [
  ...Array.from({ length: 9 }, (_, i) => 246.4 + i * 3.3).map((px) => tube([[px, 0.06], [px, 0.072], [px + 1.5, 0.072], [px + 1.5, 0.06]], BARREL_Y)),
  ...Array.from({ length: 8 }, (_, i) => 246 + i * 3.4).map((px) => slab([[px, 83], [px + 0.8, 80.6], [px + 2, 80.6], [px + 2.4, 83]], 0.02, 0.003)),
];
const buildCoreTrim = () => sides((side) => [[176, 84.6], [196.6, 84.6]].map(([px, py]) => screw(px, py, side * 0.045, 0.009)));
const buildBarrel = () => [tube([[298, 0.02], [298, 0.045], [336, 0.045], [337.4, 0.038], [337.4, 0.02]], BARREL_Y)];
/** 총구: 고리 세 개가 이어진 소염기 */
const buildMuzzle = () => [
  pipe(337, 340.4, 0.046, BORE, BARREL_Y), pipe(342.6, 345.8, 0.05, BORE, BARREL_Y), pipe(348, 351.6, 0.052, BORE, BARREL_Y),
  ...[-1, 1].flatMap((side) => [bar([339.6, AXIS - 3.4, side * 0.012], [349, AXIS - 3.6, side * 0.012], 0.009), bar([339.6, AXIS + 3.4, side * 0.012], [349, AXIS + 3.6, side * 0.012], 0.009)]),
];
/** 총열에 물린 노란 조임쇠 */
const buildClamps = () => [
  slab([[223.4, 76.4], [233.8, 76.4], [233.8, 97.4], [227.6, 97.4], [227.6, 80.4]], 0.078, 0.009),
  tube([[236.4, 0.05], [236.4, 0.07], [237, 0.078], [239, 0.078], [239.6, 0.07], [240.2, 0.07], [240.8, 0.078], [242.8, 0.078], [243.4, 0.07], [243.4, 0.05]], BARREL_Y),
];
const buildClampTrim = () => [
  ...plate(rect(228.8, 83.8, 233, 85.2), 0.0795), tube([[234.4, 0.05], [234.4, 0.069], [236.2, 0.069], [236.2, 0.05]], BARREL_Y),
];

/** 탄이 지나는 노란 틀. 창으로 탄피가 보인다 */
const WINDOW = rect(136.4, 84.4, 163, 96.4);
const buildFeed = () => [
  ...sides((side) => [slab([[128.8, 80.6], [168.6, 80.6], [168.6, 99.6], [128.8, 99.6]], 0.02, 0.006, [WINDOW]).translate(0, 0, side * (FEED - 0.02))]),
  slab(rect(128.8, 80, 135, 99.6), FEED, 0.006), slab(rect(162.4, 80, 168.6, 99.6), FEED, 0.006),
  ...sides((side) => [rect(129.6, 100, 132.6, 136.6), rect(164.8, 100, 167.8, 136.6)].map((outline) => slab(outline, 0.02, 0.005).translate(0, 0, side * (FEED - 0.03)))),
];
const buildFeedDark = () => [slab(rect(134, 82, 164, 99), 0.09, 0.004)];
/** 창 안에 나란히 누운 탄 */
const ROUNDS = Array.from({ length: 7 }, (_, i) => 138.4 + i * 3.8);
const buildRounds = () => [
  ...sides((side) => ROUNDS.flatMap((px) => [bar([px, 91.8, side * 0.106], [px, 87, side * 0.106], 0.015), bar([px, 87, side * 0.106], [px, 85, side * 0.106], 0.015, 0.006)])),
  ...plate(rect(136.8, 92.8, 162.6, 94.6), 0.128, 0.03, 0.004),
];
const buildFeedTrim = () => [
  slab(rect(129.6, 78.8, 133.6, 81.4), FEED - 0.02, 0.005), slab(rect(164.4, 78.8, 168.4, 81.4), FEED - 0.02, 0.005),
  slab(rect(136, 79, 163, 81.4), FEED - 0.03, 0.005),
  ...sides((side) => [131, 166.4].flatMap((px) => [screw(px, 101.4, side * (FEED - 0.016), 0.009), screw(px, 104.4, side * (FEED - 0.016), 0.009)])),
];
/** 탄약 상자 */
const buildBox = () => [slab([[133.6, 99], [164, 99], [164, 137], [163, 140.4], [134.6, 140.4], [133.6, 137]], 0.13, 0.01)];
const buildBoxPanel = () => plate([[137, 101.6], [161.6, 101.6], [161.6, 121.4], [137, 121.4]], 0.137, 0.014, 0.005);
const buildBoxBase = () => plate([[133.8, 134], [164, 134], [163, 140], [134.8, 140]], 0.135, 0.02, 0.004);
const buildBoxTrim = () => [
  ...plate(rect(137, 122, 161.6, 123.4), 0.134), ...plate(rect(143, 102.8, 154.6, 103.8), 0.1385),
  ...plate(rect(136, 100, 143, 101.6), 0.1385), ...plate(rect(155, 100, 162.6, 101.6), 0.1385),
];

/** 급탄부 윗덮개 */
const buildCover = () => [
  slab([[122.6, 73], [124.6, 70.4], [128, 70.4], [129, 72], [166, 74], [172, 74], [172, 82], [128, 82], [123, 77]], 0.075, 0.008),
  slab([[168, 72], [174, 74], [182, 72], [240, 72], [240, 82], [170, 82]], 0.058, 0.007),
];
const buildCoverTrim = () => [
  ...plate([[130, 71.2], [156, 71.2], [166, 73.4], [165, 76], [152, 76], [147, 74], [137, 75]], 0.079, 0.02, 0.003),
  ...sides((side) => [screw(123.8, 72.6, side * 0.068, 0.013), screw(170, 76.6, side * 0.068, 0.016)]),
];

/** 총열 위에 얹힌 큰 상자. 옆에 검은 통이 드러난다 */
const NICHE = rect(215.6, 60.6, 265.6, 71.4);
const buildTop = () => [
  ...sides((side) => [slab([[181.6, 53.4], [298.4, 53.4], [298.4, 70.4], [271, 71], [271, 78], [212, 78], [208, 71], [187, 71], [187, 68], [181.6, 66]], 0.02, 0.006, [NICHE]).translate(0, 0, side * (TOP - 0.02))]),
  slab([[181.6, 53.4], [298.4, 53.4], [298.4, 61], [181.6, 61]], TOP - 0.008, 0.006),
  slab(rect(187, 59, 216, 71), TOP - 0.008, 0.004), slab(rect(265, 59, 298, 70.4), TOP - 0.008, 0.004),
  slab(rect(213, 71, 271, 78), TOP - 0.03, 0.005),
];
const buildCanister = () => [
  ...sides((side) => [tube([[216, 0], [216, 0.042], [252, 0.042], [253, 0.047], [256, 0.047], [257, 0.042], [259.4, 0.042], [260.4, 0.047], [264.6, 0.047], [265, 0]], Y(66), side * 0.045)]),
];
const buildTopDark = () => [
  ...[[205.4, 214], [268.6, 277]].map(([left, right]) => slab([[left, 56], [right, 56], [right, 62], [(left + right) / 2 + 2, 64], [(left + right) / 2 + 2, 77], [(left + right) / 2 - 2, 77], [(left + right) / 2 - 2, 64], [left, 62]], TOP + 0.006, 0.005)),
  slab(rect(279, 51.8, 289, 54.4), 0.04, 0.006),
  // 앞쪽에서 총열로 내려오는 판
  slab([[271, 70], [299, 70], [299, 101.6], [290, 101.6], [290, 98.6], [294.4, 96.6], [294.4, 94], [282, 94], [280, 84], [277, 80], [271, 79]], 0.052, 0.006),
];
const buildTopTrim = () => [
  ...[[205.4, 214], [268.6, 277]].flatMap(([left, right]) => [slab(rect(left + 0.4, 53, right - 0.4, 55.6), TOP + 0.004, 0.005), slab(rect(left + 0.4, 59, right - 0.4, 61), TOP + 0.01, 0.004),
    ...plate(rect((left + right) / 2 - 1.8, 73.6, (left + right) / 2 + 1.8, 75), TOP + 0.0085)]),
  ...plate(rect(183, 53.6, 204.6, 54.8), TOP + 0.001),
  ...sides((side) => [wire([[277, 79, side * 0.054], [281, 81, side * 0.056], [284, 85, side * 0.056], [288, 86.6, side * 0.056]], 0.006), wire([[293, 72, side * 0.054], [290.4, 76, side * 0.056], [289.6, 82, side * 0.056]], 0.006)]),
];
/** 상자에서 몸체로 내려오는 굵은 전선 두 가닥 */
const buildCables = () => [
  wire([[187, 62.6, 0.09], [181, 61.4, 0.112], [178, 64, 0.118], [178.4, 72, 0.118], [181.4, 80, 0.12], [182.4, 87, 0.12], [178.4, 94, 0.12], [175, 101, 0.106]], 0.02, 90),
  wire([[188, 66, 0.09], [184.4, 66.4, 0.11], [182.6, 71, 0.124], [184.6, 78, 0.128], [185.8, 86, 0.126], [184, 93, 0.122], [181, 101, 0.106]], 0.02, 90),
  ring(184.6, 61.6, 0.1, 0.03, 0.01),
];
const buildCableEnds = () => [
  bar([186, 62.6, 0.09], [189, 63, 0.09], 0.03), bar([187, 66.4, 0.09], [190, 66.6, 0.09], 0.028),
  bar([175.4, 100, 0.112], [174.4, 102, 0.1], 0.027), bar([181.4, 100, 0.112], [180.4, 102, 0.1], 0.027),
];

/** 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 붙일 면] */
const DEFAULT_DECALS = [
  ['maker', 0.14, 0.05, 196.6, 66.4, TOP + 0.0014],
  ['model', 0.34, 0.11, 208, 108.4, TRAY + 0.0014],
  ['warning', 0.09, 0.09, 155, 112, 0.1384],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {{ surfaces?: Record<string, string>, decals?: [string, ...number[]][], sheet?: Record<string, number[]> }} [options]
 * @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]}
 */
export function buildMk31Parts({ surfaces = {}, decals = DEFAULT_DECALS, sheet = DECALS } = {}) {
  return assemble([
    ['tray', 'body', buildTray(), 0.7],
    ['lug', 'body', buildLug(), 0.5],
    ['rear', 'body', buildRear(), 0.7],
    ['lever', 'polymer', buildLever(), 0.32],
    ['cage', 'yellow', buildCage(), 0.5],
    ['grip', 'polymer', buildGrip(), 0.32],
    ['trigger', 'dark', buildTrigger(), 0.3],
    ['core', 'gunmetal', buildCore(), 0.5, AXIS],
    ['shroud', 'dark', buildShroud(), 0.4, AXIS],
    ['shroud-rings', 'gunmetal', buildShroudRings(), 0.4],
    ['barrel', 'gunmetal', buildBarrel(), 0.5, AXIS],
    ['muzzle', 'gunmetal', buildMuzzle(), 0.4],
    ['clamps', 'yellow', buildClamps(), 0.5],
    ['feed', 'yellow', buildFeed(), 0.5],
    ['rounds', 'brass', buildRounds(), 0.3],
    ['box', 'dark', buildBox(), 0.4],
    ['box-panel', 'body', buildBoxPanel(), 0.5],
    ['box-base', 'navy', buildBoxBase(), 0.4],
    ['cover', 'polymer', buildCover(), 0.32],
    ['top', 'body', buildTop(), 0.7],
    ['canister', 'dark', buildCanister(), 0.4],
    ['cables', 'dark', buildCables(), 0.3],
    ['trim', 'steel', [...buildTrayTrim(), ...buildLugTrim(), ...buildRearTrim(), ...buildGripTrim(), ...buildCoreTrim(), ...buildClampTrim(), ...buildFeedTrim(), ...buildBoxTrim(), ...buildCoverTrim(), ...buildTopTrim(), ...buildCableEnds()], 0.3],
    ['details', 'dark', [...buildTrayDark(), ...buildRearDark(), ...buildGripDark(), ...buildFeedDark(), ...buildTopDark()], 0.3],
  ], { surfaces, plugs: [plug(338, BORE + 0.001, BARREL_Y)], decals, sheet });
}

export async function writeMk31(outputPath) {
  const { decal, ...surfaces } = await buildMk31Textures();
  await writeModel(outputPath, 'mk31-hmg', buildMk31Parts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/mk31-hmg.glb');
  await writeMk31(output);
  const { size } = await stat(output);
  console.log(`models/mk31-hmg.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
