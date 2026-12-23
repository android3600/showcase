// 테크트로니카 VST-37 포자르 모델 만들기: 도형을 조립해 models/pozhar.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:pozhar 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, finish, roll, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildPozharTextures, DECALS } from './pozhar-textures.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const AXIS = 60.8;
export const BARREL_Y = Y(AXIS);
const TUBE = 80.7; // 총열 밑 통의 축
const BORE = 0.058;
const BODY = 0.098; // 몸체 두께의 절반
const SHROUD = 0.106; // 총열 덮개
const PUMP = 0.09; // 앞손잡이
const MAGAZINE = 0.072;

export const shapes = createShapes(X, Y);
const { slab, screw, box, rail, place, tube, ring, pipe, plug, trigger } = shapes;
export const sides = (make) => both((side) => make(side)).flat();
export const rect = (left, top, right, bottom) => [[left, top], [right, top], [right, bottom], [left, bottom]];
/** 오른쪽 절반의 단면 [z, 화소 y] 을 좌우로 펼친다 */
export const mirrored = (half) => [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
/** 옆면에만 얇게 덧댄 판. z 는 바깥 면의 위치 */
export const plate = (outline, z, thickness = 0.02, bevel = 0.003) =>
  sides((side) => [slab(outline, thickness / 2, bevel).translate(0, 0, side * (z - thickness / 2))]);
/** 축을 따라 두른 고리 */
const band = (left, right, radius, py) =>
  tube([[left, radius - 0.012], [left, radius - 0.003], [left + 0.4, radius], [right - 0.4, radius], [right, radius - 0.003], [right, radius - 0.012]], Y(py));

/** 기관부: 뒤가 비스듬히 깎이고 앞 아래가 둥글게 내려온 판 */
const buildBody = () => [
  slab([[80, 71.6], [91.5, 63.6], [94.8, 60.4], [189, 60.4], [189.4, 71], [183.6, 72], [183, 84], [181.2, 89.6], [179, 93.4], [175.8, 95.4], [167.4, 95.4], [160.6, 93.6],
    [150, 89.6], [140, 85.8], [133, 83.6], [95.6, 83.6], [89, 74], [86, 72.4]], BODY, 0.012),
];
/** 기관부 앞 위쪽의 둥근 목 */
const buildCollar = () => [tube([[179.6, 0.09], [179.6, 0.118], [180.4, 0.123], [188.6, 0.123], [189.4, 0.118], [189.4, 0.09]], BARREL_Y)];
const buildNeck = () => [
  tube([[191.8, 0.09], [191.8, 0.12], [192.4, 0.124], [197, 0.124], [200, 0.118], [203, 0.104], [203, 0.09]], BARREL_Y),
];
/** 노리쇠 덮개와 그 앞의 둥근 노리쇠 */
const buildCover = () => [
  slab([[110, 58.4], [110.4, 55], [111.8, 54.6], [112, 51.2], [118, 50.2], [127, 49], [159.8, 49], [160.6, 50], [160.6, 55], [128, 54.2], [111.6, 57.4]], 0.082, 0.016),
  tube([[159, 0], [159, 0.082], [160, 0.087], [180, 0.087], [180, 0]], Y(58.4)),
  slab(rect(148.6, 48.5, 152.4, 50), 0.03, 0.004),
];
const buildCoverDark = () => [
  slab([[111, 57], [128, 53.6], [161, 54.4], [161, 62], [111, 62]], 0.074, 0.006),
  ...plate([[134.4, 55.4], [158.4, 55.6], [158.4, 60], [134.4, 60]], 0.0785, 0.014, 0.003),
  ...sides((side) => [screw(108.4, 58.6, side * 0.03, 0.009)]),
  band(167.1, 167.9, 0.0885, 58.4),
];
const buildBodyDark = () => [
  // 뒤쪽의 우묵한 홈과 노리쇠 손잡이가 지나는 틈
  ...plate([[112.2, 60.6], [125.4, 60.6], [125.4, 65.8], [124.6, 66.6], [113.2, 66.6], [112.2, 65.6]], BODY + 0.002, 0.014, 0.002),
  ...plate(rect(132.6, 66.6, 178.6, 69.4), BODY + 0.0015, 0.012, 0.001),
  ...plate(rect(140, 69, 172, 72), BODY + 0.0015, 0.012, 0.001),
  ...plate(rect(158.4, 64.6, 178.6, 66.8), BODY + 0.0018, 0.012, 0.001),
  tube([[189, 0.112], [192, 0.112]], BARREL_Y),
  ...sides((side) => [ring(94.6, 68, side * (BODY - 0.002), 0.04, 0.008), ring(125.8, 79.2, side * (BODY - 0.002), 0.036, 0.008)]),
];
const buildBodyTrim = () => [
  ...plate(rect(132.8, 67.2, 163, 68.2), BODY + 0.006, 0.02, 0.002),
  ...plate(rect(140.4, 69.4, 166, 70.8), BODY + 0.006, 0.02, 0.002),
  ...plate(rect(126.6, 71.8, 150.8, 73.2), BODY + 0.006, 0.02, 0.002),
  ...plate([[151, 71.2], [172, 71.2], [172, 74.4], [150.6, 74.4]], BODY + 0.005, 0.02, 0.003),
  ...sides((side) => [screw(107.4, 79, side * (BODY - 0.002), 0.012)]),
];
/** 노리쇠 손잡이 */
const buildHandle = () => sides((side) => [
  new THREE.CylinderGeometry(0.036, 0.041, 0.05, 32).rotateX(side * Math.PI / 2).translate(X(167.4), Y(68.4), side * (BODY + 0.012)),
]);
const buildPins = () => sides((side) => [screw(94.6, 68, side * (BODY - 0.002), 0.031), screw(125.8, 79.2, side * (BODY - 0.002), 0.027)]);

/** 여덟모에 가까운 총열 덮개. 아래쪽 면이 안으로 비스듬히 들어간다 */
const buildShroud = () => [
  rail(mirrored([[0.058, 48.6], [SHROUD, 52], [SHROUD, 63.2], [0.052, 73.4]]), 204.4, 320.6, 0.01, [[AXIS, BORE + 0.004]]),
  // 뒤쪽이 좁아지는 목
  rail(mirrored([[0.056, 50], [0.095, 53.4], [0.095, 61.6], [0.05, 71.4]]), 200.6, 206, 0.01),
];
const buildMuzzle = () => [
  tube([[318, 0.1], [320.8, 0.104], [322.4, 0.1], [323.4, 0.09], [323.8, 0.076], [323.6, 0.066], [323, BORE + 0.002], [323, BORE]], BARREL_Y),
];
const buildMuzzleDark = () => [pipe(286, 323.2, BORE + 0.008, BORE, BARREL_Y)];

/** 덮개 위의 레일 */
const buildRail = () => [
  rail(mirrored([[0.044, 40.9], [0.05, 41.6], [0.05, 43.6], [0.042, 44.6], [0.062, 46], [0.062, 53]]), 234, 298, 0.005),
  slab([[225, 43.6], [232.4, 43.6], [233.4, 45], [233.4, 51], [225, 51]], 0.044, 0.005),
  slab([[297.4, 43.2], [301.2, 43.2], [302, 45], [302, 50.6], [297.4, 50.6]], 0.044, 0.005),
];
const buildRailDark = () => [
  ...plate([[239.6, 45.8], [260, 45.8], [260, 50], [241.6, 50], [239.6, 48.4]], 0.0635, 0.012, 0.001),
  ...plate([[273.6, 45.8], [291.6, 45.8], [291.6, 48.4], [289.6, 50], [273.6, 50]], 0.0635, 0.012, 0.001),
  ...plate(rect(261.6, 47.2, 272, 49.6), 0.0635, 0.012, 0.001),
  ...Array.from({ length: 9 }, (_, i) => box(239 + i * 6.4, 40.6, 241 + i * 6.4, 42, 0.036, 0.003)),
];
const buildRailTrim = () => [
  ...plate(rect(261.6, 45.6, 272, 46.8), 0.067, 0.016, 0.002),
  ...plate(rect(236, 52, 299.6, 52.8), 0.068, 0.02, 0.002),
  ...sides((side) => [screw(242.8, 47.4, side * 0.06, 0.013), screw(289, 47.4, side * 0.06, 0.013)]),
];

/** 운반 손잡이: 앞뒤 다리로 덮개 위에 선다 */
const buildCarry = () => [
  slab([[202.4, 49.4], [203, 42], [205, 32], [206.6, 21], [208, 18], [211, 16.4], [240, 17.4], [270, 19], [314.6, 20.6], [316.4, 21.6], [318, 28.6], [319.6, 37], [321.4, 43],
    [321, 48], [318.4, 49.6], [302.4, 49.6], [299.4, 45], [299.2, 35], [298, 32.8], [294.6, 31.6], [262, 30.4], [235, 29.6], [229.4, 29.4], [227, 30.6], [226.2, 33.4], [225, 43], [224.4, 49.4]], 0.052, 0.014),
];
const buildCarryDark = () => [
  slab([[204.6, 41.4], [224.8, 41.4], [224.4, 46.4], [204, 46.4]], 0.0545, 0.004),
  slab([[303.8, 41.4], [320.4, 41.4], [320.8, 46], [303.8, 46]], 0.0545, 0.004),
  ...sides((side) => [ring(214.6, 23.4, side * 0.05, 0.022, 0.006), ring(312.4, 27.4, side * 0.05, 0.022, 0.006)]),
  // 손이 닿는 아래쪽의 홈
  ...plate([[231, 26.8], [292, 28.8], [292, 29.8], [231, 27.8]], 0.0535, 0.012, 0.001),
];
const buildCarryScrews = () => sides((side) => [screw(214.6, 23.4, side * 0.05, 0.016), screw(312.4, 27.4, side * 0.05, 0.016)]);

/** 총열 밑의 굵은 통 */
const buildTube = () => [
  tube([[183, 0], [183, 0.06], [184, 0.075], [187.4, 0.075], [188.4, 0.066], [189, 0.066], [189.4, 0.08], [218, 0.083], [218, 0]], Y(TUBE)),
];
const buildTubeFront = () => [
  tube([[300, 0], [300, 0.052], [314, 0.052], [314, 0]], Y(TUBE)),
  slab([[189, 86.4], [218, 86.4], [218, 92.6], [207, 92.6], [205.6, 91.6], [189.6, 91.6], [188.4, 90]], 0.05, 0.008),
  slab(rect(298, 87.4, 314, 92), 0.034, 0.005),
];
const buildCap = () => [
  tube([[312.6, 0], [312.6, 0.055], [313.4, 0.06], [318, 0.06], [319, 0.054], [319, 0]], Y(TUBE)),
  slab(smoothOutline([[313, 87], [317.6, 86.6], [320, 89], [320.4, 95], [319, 98], [314.6, 97.8], [313, 94]], 40), 0.026, 0.008),
];
const buildTubeDark = () => [band(315.6, 316.4, 0.0615, TUBE)];

/** 앞손잡이: 아래에 세모 홈을 판 두툼한 틀 */
const NOTCHES = [229.4, 248.4, 267.4, 285.6];
const buildPump = () => [
  slab([[215, 96.8], [214.8, 93], [217.4, 89.6], [217.8, 75], [219.4, 73], [226, 70.2], [231, 69.4], [262, 70.4], [286, 72], [296, 73], [300.4, 74.4], [304, 76.6], [304.6, 84], [301.6, 91.6], [298.4, 95.6], [296, 96.8],
    ...NOTCHES.toReversed().flatMap((px) => [[px + 5.8, 96.8], [px + 1.6, 89.8], [px - 1.6, 89.8], [px - 5.8, 96.8]])], PUMP, 0.012),
];
const buildPumpDark = () => [
  slab(rect(218, 74, 298, 95.6), PUMP - 0.022, 0.006),
  ...plate(rect(221, 79.2, 268, 80.8), PUMP + 0.0015, 0.012, 0.001),
  ...plate(rect(221, 82.2, 268, 83.2), PUMP + 0.0015, 0.012, 0.001),
  ...plate(rect(269.6, 77, 291.6, 84.8), PUMP + 0.0015, 0.012, 0.001),
];
const buildPumpTrim = () => [
  ...plate(rect(221, 77.8, 268, 79.2), PUMP + 0.005, 0.016, 0.002),
  ...plate(rect(221, 80.8, 268, 82.2), PUMP + 0.005, 0.016, 0.002),
  ...plate(rect(270.6, 78, 290.8, 83.8), PUMP + 0.003, 0.014, 0.002),
];

/** 권총 손잡이와 가로 돌기 */
const buildGrip = () => [
  slab(smoothOutline([[73.6, 75.4], [76, 73.4], [80, 72], [86, 72], [88.6, 73.6], [91.4, 77.4], [95.4, 83.4], [97.6, 87], [97.6, 99], [96, 104], [94, 107.6], [93, 113], [89.2, 116.6], [87.8, 120.6], [87.4, 124.4],
    [80, 125], [70, 124], [62, 122.8], [60, 121], [60.2, 112.6], [62.8, 106.6], [67, 98.6], [71, 94.4], [74.6, 90], [76, 86], [76.2, 82], [74.8, 78.4]], 130), 0.064, 0.024),
];
const RIDGES = [[84, 77, 93], [90, 75.4, 91], [95.4, 71.6, 89], [101, 68.6, 87], [107, 65, 85.4], [113, 63, 82.6]];
const buildGripRidges = () => RIDGES.flatMap(([py, left, right]) => plate(rect(left, py - 1.2, right, py + 0.9), 0.069, 0.03, 0.005));
const buildGripDark = () => RIDGES.flatMap(([py, left, right]) => plate(rect(left, py + 0.9, right, py + 2.6), 0.0652, 0.02, 0.001));

/** 방아쇠울. 구멍은 모서리가 둥글다 */
const buildGuard = () => [
  slab([[94, 82.6], [130.6, 82.6], [129, 92], [128, 98.6], [125.4, 102.8], [122, 104.6], [101, 104.6], [97, 103.4], [94, 101]], 0.036, 0.006,
    [smoothOutline([[99.4, 88], [101, 85.8], [104, 85.4], [122, 85.4], [125, 87], [126, 90], [125.6, 97], [124.4, 100.8], [121.4, 102.8], [103.4, 102.9], [100, 101.4], [99.2, 98]], 56).reverse()]),
];
const buildTrigger = () => [
  trigger([[107.4, 83, 6], [107.8, 89, 6], [108, 95, 5.6], [108.4, 101.6, 4.4]], 0.034),
];

/** 휘어 내려온 탄창 */
const FRONT_EDGE = [[190.6, 155.6], [187, 150], [185.8, 145], [184, 141.6], [181.8, 140.6], [182.4, 137], [180.4, 130], [177.8, 128.4], [177.4, 123], [175.4, 116.8], [173.4, 115.4], [174.4, 110], [173.4, 102], [170.6, 96], [170, 90]];
const buildMagazine = () => [
  slab([[134, 82], [130.2, 85], [130.2, 104], [132.2, 114], [135.6, 126], [140.2, 139], [146.2, 155], [153.4, 172.6], [154.8, 175.4], [158, 175], [170, 169.4], [180, 163.6], [190, 157.2], ...FRONT_EDGE], MAGAZINE, 0.014),
];
const buildMagazinePanel = () => [
  ...plate([[136, 104.6], [161.6, 104.6], [163.6, 120], [168.4, 137], [176.4, 158], [178, 162.4], [157.4, 172.4], [149, 153], [143, 137], [138, 119]], MAGAZINE + 0.006, 0.03, 0.006),
  ...plate([[165, 100], [167.4, 118], [172.4, 136], [180.4, 157], [182, 160], [183.8, 159], [176, 137], [170.6, 118], [168.8, 100]], MAGAZINE + 0.005, 0.024, 0.005),
];
/** 몸체 바로 밑의 밝은 목 */
const buildMagazineNeck = () => plate([[134.6, 84.8], [147, 89.6], [161, 95], [161.2, 103.4], [135, 103.4]], MAGAZINE + 0.004, 0.024, 0.004);
const CATCHES = [[138, 122.8], [143.4, 140], [149.4, 156.4]];
const buildMagazineDark = () => CATCHES.flatMap(([px, py]) => plate([[px - 3, py - 5], [px + 1.6, py - 4.4], [px + 2.8, py], [px - 1.4, py]], MAGAZINE + 0.0075, 0.02, 0.002));
const buildMagazineTrim = () => [
  ...CATCHES.flatMap(([px, py]) => plate(rect(px - 1.8, py - 0.1, px + 2.8, py + 1), MAGAZINE + 0.011, 0.02, 0.002)),
  ...[[172.6, 116], [176, 129.4], [181.2, 142]].flatMap(([px, py]) => plate(rect(px - 1.6, py - 0.2, px + 1.2, py + 0.9), MAGAZINE + 0.003, 0.02, 0.002)),
  // 바닥판
  slab([[153.8, 173.4], [157.6, 173.4], [170, 167.8], [180, 162], [190.2, 155.4], [191.4, 156.8], [180, 164.4], [170, 170.2], [158, 176], [154.4, 176.2]], MAGAZINE + 0.003, 0.004),
];

/** 질감을 돌려 감을 부품과 그 축 */
const ROUND = { collar: AXIS, neck: AXIS, muzzle: AXIS, tube: TUBE };
const DEFAULT_DECALS = [
  ['maker', 0.2, 0.0332, 215.6, 54.6, SHROUD + 0.0012],
  ['model', 0.15, 0.0321, 149, 79.8, BODY + 0.0012],
  ['safety', 0.12, 0.0257, 166, 81, BODY + 0.0012],
];
/** 앞손잡이와 탄창의 표지 */
export const PUMP_DECALS = [['pump', 0.19, 0.0348, 280.6, 80.9, PUMP + 0.0042]];
export const MAGAZINE_DECALS = [['warning', 0.15, 0.15, 167, 155.6, MAGAZINE + 0.0072, -0.44]];

/**
 * 변형 모델은 뺄 부품, 바꿀 표면, 각인, 덧붙일 부품만 넘긴다
 * @param {object} [options]
 * @param {string[]} [options.omit] 넣지 않을 부품 이름
 * @param {Record<string, string>} [options.surfaces] 부품 표면 { 부품 이름: 표면 }
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildPozharParts({ omit = [], surfaces = {}, decals = [...DEFAULT_DECALS, ...PUMP_DECALS, ...MAGAZINE_DECALS], extra = [] } = {}) {
  const parts = [
    ['body', 'body', buildBody(), 0.3],
    ['collar', 'gunmetal', buildCollar(), 0.4],
    ['neck', 'gunmetal', buildNeck(), 0.4],
    ['cover', 'silver', buildCover(), 0.4],
    ['handle', 'gunmetal', buildHandle(), 0.2],
    ['pins', 'gunmetal', buildPins(), 0.2],
    ['shroud', 'shell', buildShroud(), 0.35],
    ['muzzle', 'shell', buildMuzzle(), 0.35],
    ['rail', 'gunmetal', buildRail(), 0.3],
    ['carry', 'body', buildCarry(), 0.25],
    ['carry-dark', 'dark', buildCarryDark(), 0.3],
    ['carry-screws', 'silver', buildCarryScrews(), 0.2],
    ['tube', 'gunmetal', buildTube(), 0.4],
    ['tube-front', 'polymer', buildTubeFront(), 0.3],
    ['cap', 'silver', buildCap(), 0.3],
    ['pump', 'polymer', buildPump(), 0.25],
    ['pump-dark', 'dark', buildPumpDark(), 0.3],
    ['pump-trim', 'body', buildPumpTrim(), 0.3],
    ['grip', 'grip', buildGrip(), 0.18],
    ['grip-ridges', 'grip', buildGripRidges(), 0.18],
    ['guard', 'body', buildGuard(), 0.25],
    ['trigger', 'shell', buildTrigger(), 0.2],
    ['magazine', 'magazine', buildMagazine(), 0.3],
    ['magazine-panel', 'magazine', buildMagazinePanel(), 0.3],
    ['magazine-neck', 'shell', buildMagazineNeck(), 0.3],
    ['magazine-trim', 'gunmetal', buildMagazineTrim(), 0.3],
    ['trim', 'gunmetal', [...buildBodyTrim(), ...buildRailTrim()], 0.3],
    ['dark', 'dark', [...buildCoverDark(), ...buildBodyDark(), ...buildMuzzleDark(), ...buildRailDark(), ...buildTubeDark(), ...buildGripDark(), ...buildMagazineDark()], 0.3],
    ...extra,
  ].filter(([name]) => !omit.includes(name)).map(([name, surface, pieces, tile]) => ({
    name,
    geometry: mergeGeometries(pieces.map((g) => (name in ROUND ? roll(finish(g, tile), tile, Y(ROUND[name])) : finish(g, tile)))),
    material: { surface: surfaces[name] ?? surface },
  }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.15, strength: 1.5 });

  parts.push({ name: 'void', geometry: finish(plug(290, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => place(DECALS, ...item))).toNonIndexed(), material: { surface: 'decal' } });
  return parts;
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { decal, ...surfaces } = await buildPozharTextures();
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/pozhar.glb');
  await writeModel(output, 'pozhar', buildPozharParts(), surfaces, decal);
  const { size } = await stat(output);
  console.log(`models/pozhar.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
