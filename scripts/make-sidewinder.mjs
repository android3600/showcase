// 노코타 D5 사이드와인더 모델 만들기: 코퍼헤드 몸체에 짧은 앞부분, 조준 장치, 다른 탄창을 달아 models/sidewinder.glb 로 내보낸다
// 원본 그림을 코퍼헤드 그림의 크기로 맞춰 잰 화소 위치를 쓴다. 보이지 않는 면은 상상해서 채웠다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import {
  BARREL_Y, BODY_HALF, buildCopperheadParts, buildMagazineBase, buildPivot, buildPivotRing, FORE_HALF, GUARD_HALF, MAGAZINE_HALF, mirrored, plate, shapes, sides, X, Y,
} from './make-copperhead.mjs';
import { rect } from './make-senko.mjs';
import { bend, loft, stroke } from './make-shigure.mjs';
import { smoothOutline, writeModel } from './model-tools.mjs';
import { buildSidewinderTextures } from './sidewinder-textures.mjs';

const BORE_RADIUS = 0.02;
const SCANNER_HALF = 0.076; // 위에 얹은 조준 장치
const EYE = [274.6, 83]; // 총구 아래 둥근 감지기의 가운데

const { slab, screw, box, rail, ring, tube, pipe } = shapes;

/** 덮개 위로 이어지는 앞몸통과 둥글게 깎인 앞머리 */
const buildFrontBody = () => [
  rail(mirrored([[0.045, 60], [0.058, 60.3], [FORE_HALF, 63.4], [FORE_HALF, 69]]), 212, 262, 0.006),
  slab([[256, 61], [261, 58.6], [268, 58], [272, 59.8], [281.4, 60.2], [284, 62.6], [284.6, 65], [283, 67.6], [276, 68.6], [256, 70]], FORE_HALF - 0.002, 0.018),
];

/** 덮개: 옆으로 바람구멍이 난 윗단과 둥근 아랫단 */
const VENTS = [[232, 239.6], [243, 250.4], [254, 260.8]];
const buildHandguard = () => [
  slab(rect(217, 67.6, 264, 76), 0.112, 0.012, VENTS.map(([left, right]) => [[left, 68.9], [right - 0.6, 68.9], [right, 69.8], [right, 72.9], [left + 0.8, 72.9], [left, 72]])),
  loft([
    [216, 0.114, 74.6, 86.2, 0.01, 0.056], [217.4, GUARD_HALF, 74.4, 86.6, 0.012, 0.06], [252, GUARD_HALF, 74.4, 86.6, 0.012, 0.06], [258, GUARD_HALF, 74.4, 88.8, 0.012, 0.062],
    [264, 0.118, 74.4, 90, 0.014, 0.062], [267, 0.1, 75.4, 90.8, 0.02, 0.055], [270, 0.07, 77, 91, 0.03, 0.05], [274, 0.05, 80, 90.6, 0.03, 0.03],
  ]),
];
/** 덮개 앞뒤의 두꺼운 마감 */
const buildCollar = () => [
  slab([[262.6, 67.8], [274.8, 67.8], [275, 80], [262.6, 80]], 0.104, 0.014),
  slab([[213.4, 69], [218.4, 67.4], [218.8, 87], [217.6, 91], [214.8, 92], [213.6, 90]], GUARD_HALF + 0.008, 0.016),
];
/** 총구 아래의 둥근 감지기와 그 밑의 걸쇠 */
const buildEye = () => [
  slab([[273.4, 88], [280.8, 88.4], [280.6, 92.6], [278.6, 96.6], [276.4, 97.2], [273.8, 94.6]], 0.036, 0.01),
  new THREE.SphereGeometry(0.077, 48, 32).scale(1, 1, 1.3).translate(X(EYE[0]), Y(EYE[1]), 0),
  ...sides((side) => [ring(EYE[0] + 1, EYE[1], side * 0.079, 0.05, 0.006)]),
  // 앞을 보는 렌즈의 테
  tube([[279, 0.03], [282.4, 0.034], [283, 0.031], [283, 0.026], [281, 0.024]], Y(EYE[1])),
];
const buildGlass = () => [
  ...sides((side) => [screw(EYE[0] + 1, EYE[1], side * 0.074, 0.05)]),
  tube([[281, 0.027], [281.8, 0.02], [282.2, 0.01], [282.3, 0]], Y(EYE[1])),
  // 조준 장치 앞의 유리
  box(267, 48, 269, 52.4, 0.056, 0.004),
];

/** 위에 얹은 조준 장치 */
const buildScanner = () => [
  slab([[239.6, 46], [261.4, 45.2], [263, 45.4], [263.5, 47.6], [264.4, 46.7], [267, 47.4], [268.2, 51], [268.4, 53.4], [234, 53.4]], SCANNER_HALF, 0.016),
  ...plate(rect(230, 55.2, 262, 56.8), 0.062, 0.008),
];
const buildScannerDark = () => [
  slab([[224.4, 48], [226.6, 46.6], [240, 46.4], [240, 53.6], [226.8, 53.6], [224.2, 51.8]], SCANNER_HALF - 0.006, 0.014),
  slab([[222.8, 53], [269.6, 53], [268.6, 55.8], [262.4, 56.4], [262, 61.6], [226, 62], [225, 57], [222.8, 55.8]], 0.062, 0.01),
  box(236, 44.6, 248, 47, 0.024, 0.006),
];

const buildDark = () => [
  // 바람구멍 속과 총구 뒤의 검은 통
  rail(mirrored([[0.06, 68.4], [0.06, 74]]), 220, 264, 0.004),
  tube([[272, 0.036], [272, 0.05], [283.2, 0.05], [283.8, 0.044], [283.8, 0.036]], BARREL_Y),
  // 덮개에 난 이음 선
  ...plate(stroke([[223, 78.6], [255.4, 78.6], [262, 83.4]], 0.45), GUARD_HALF, 0.001, 0.0005),
  ...plate(rect(222, 64, 252, 64.8), FORE_HALF, 0.0015, 0.0005),
  // 덮개 아래로 반쯤 가린 둥근 자리
  ...sides((side) => [screw(180.6, 60.8, side * (BODY_HALF - 0.004), 0.022)]),
];

const buildSteel = () => [
  ...plate(rect(222.6, 73.9, 263.2, 75.2), 0.112, 0.012),
  ...plate([[263.6, 68.4], [274.4, 68.4], [274.4, 71.4], [264.4, 71.4]], 0.104, 0.006),
  ...sides((side) => [
    screw(180.6, 60.8, side * (BODY_HALF + 0.001), 0.013), screw(267, 63.8, side * FORE_HALF, 0.007), screw(EYE[0] + 1.2, EYE[1], side * 0.0765, 0.007),
    ...[[229.2, 77.6], [263, 77.6]].flatMap(([px, py]) => [ring(px, py, side * GUARD_HALF, 0.017, 0.004), screw(px, py, side * (GUARD_HALF - 0.006), 0.01)]),
  ]),
  pipe(277, 288, 0.037, BORE_RADIUS, BARREL_Y),
];
const buildLamp = () => sides((side) => [box(254, 64.8, 256.2, 68.2, 0.006, 0.003).translate(0, 0, side * (FORE_HALF + 0.004))]);

/** 뒤로 눕힌 가늠자와 앞으로 눕힌 가늠쇠 */
const buildSights = () => [
  slab([[140.4, 60.2], [143, 57.6], [148.8, 55], [153, 54.2], [155.6, 54.8], [157, 57], [153.8, 61.4], [149, 63.8], [145, 64.2], [142, 62.8]], 0.03, 0.007,
    [[[143.8, 59.8], [149, 57], [150.4, 58.4], [146, 61.8]]]),
  slab([[143.4, 64.4], [148, 60], [157, 57.4], [158, 60], [152, 63]], 0.054, 0.01),
  slab([[266.6, 57], [270.4, 54.6], [273.4, 54.6], [279.4, 57.6], [283.8, 61.6], [282, 62.4], [268, 62]], 0.03, 0.007, [[[273.8, 60.2], [275.6, 57.4], [280.2, 60.2]]]),
];

const buildFront = ({ collar, eye, lamp }) => ({ body, handguard, sights, steel, dark }) => ({
  bore: { px: 277.4, radius: BORE_RADIUS },
  parts: [
    ['front-body', body, buildFrontBody(), 0.7],
    ['handguard', handguard, buildHandguard(), 0.6],
    ['collar', collar, buildCollar(), 0.6],
    ['eye', eye, buildEye(), 0.5],
    ['glass', 'glass', buildGlass(), 0.4],
    ['scanner', 'silver', buildScanner(), 0.6],
    ['scanner-dark', dark, buildScannerDark(), 0.5],
    ['front-dark', dark, buildDark(), 0.5],
    ['front-steel', steel, buildSteel(), 0.4],
    ['lamp', lamp, buildLamp(), 0.3],
    ['pivot', dark, buildPivot(265.6, 61.6), 0.4],
    ['pivot-ring', steel, buildPivotRing(265.6, 61.6), 0.4],
    ['sights', sights, buildSights(), 0.5],
  ],
});

/** 곧은 탄창. 양 옆으로 휜 살과 움푹한 자리가 층층이 났다 */
const POCKETS = [
  [[175.6, 99], [178, 101.6], [178, 104.6], [174.6, 106], [170.6, 106]], [[168.4, 111], [170.2, 114], [170, 117.6], [167, 119], [163, 119]], [[161, 124], [163, 127], [162.6, 130.6], [159, 132], [155.4, 132]],
  [[187.2, 101], [193, 99], [186.6, 109], [186.4, 105]], [[180.4, 114], [186, 112], [180, 122], [180, 118]], [[173.2, 127], [178, 125], [174.4, 131.6], [172.4, 131]],
];
const RIBS = [
  [[169.4, 106.6], [173, 107.6], [177.8, 105.8]], [[161.8, 119.8], [165.6, 120.8], [170.6, 118.8]], [[154.4, 132.8], [158, 133.6], [162.8, 131.6]],
  [[187.4, 100.2], [190, 99], [193.6, 97.6]], [[180.2, 113], [183, 111.8], [186.4, 110.8]], [[172.8, 126], [175.8, 124.8], [178.8, 123.8]],
];
const buildMagazine = () => [
  slab([[171, 96], [186, 96], [190, 87], [200, 87], [200.6, 90.2], [177.6, 128.4], [174.6, 134.6], [174.6, 137.4], [152, 137.4], [150.6, 134]], MAGAZINE_HALF, 0.014),
  slab(smoothOutline([[176, 126], [179.2, 126.6], [180, 130], [179.4, 134], [176, 134.4], [172, 134]], 40), MAGAZINE_HALF - 0.012, 0.012),
  ...plate([[171.8, 97.6], [175, 97.6], [154.4, 132.4], [151.6, 132.4]], MAGAZINE_HALF, 0.008),
];
const buildMagazineDark = () => [
  ...POCKETS.flatMap((pocket) => plate(pocket, MAGAZINE_HALF, 0.0015, 0.0005)),
  // 앞쪽 모서리를 타고 내려오는 검은 띠
  slab(stroke([[199.4, 89.6], [175, 131]], 1.8), MAGAZINE_HALF + 0.003, 0.004),
];
const buildMagazineWorn = () => [
  ...RIBS.flatMap((rib) => plate(stroke(bend(rib, 8), 0.9), MAGAZINE_HALF, 0.012)),
  ...plate(stroke([[167.6, 126.2], [165.1, 130.4], [170.1, 130.4], [167.6, 126.2]], 0.5), MAGAZINE_HALF, 0.003, 0.001),
  ...plate(stroke([[186.4, 97.4], [190.2, 89.6], [198.6, 89.6]], 0.7), MAGAZINE_HALF, 0.012, 0.002),
  ...plate(rect(153, 134.4, 174, 135.2), MAGAZINE_HALF, 0.006, 0.002),
];

/** 탄창 옆면을 덮는 그림의 자리. 뒤쪽 띠는 한 단 높다 */
export const MAGAZINE_ART = [[149, 87, 202, 137.4], (px, py) => MAGAZINE_HALF + (px < 175 - (py - 97.6) * 0.592 ? 0.0095 : 0.003)];

/**
 * 변형 모델은 바꿀 표면 이름과 그림만 넘긴다. 여기에 없는 옵션은 buildCopperheadParts 로 그대로 간다
 * @param {object} [options]
 * @param {string} [options.collar] 덮개 앞뒤의 두꺼운 마감
 * @param {string} [options.eye] 총구 아래의 둥근 감지기
 * @param {string} [options.lamp] 앞몸통의 작은 등
 */
export const buildSidewinderParts = ({ collar = 'body', eye = 'polymer', lamp = 'lamp', ...options } = {}) => buildCopperheadParts({
  handguard: 'polymer', front: buildFront({ collar, eye, lamp }),
  magazineParts: ({ magazine, base, worn, dark }) => [
    ['magazine', magazine, buildMagazine(), 0.7], ['magazine-base', base, buildMagazineBase(), 0.7],
    ['magazine-dark', dark, buildMagazineDark(), 0.5], ['magazine-worn', worn, buildMagazineWorn(), 0.4],
  ],
  decals: [['label', [168, 63.7, 188.4, 67.3], () => BODY_HALF + 0.003]],
  ...options,
});

export async function writeSidewinder(outputPath) {
  const { decal, ...surfaces } = await buildSidewinderTextures();
  await writeModel(outputPath, 'sidewinder', buildSidewinderParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/sidewinder.glb');
  await writeSidewinder(output);
  const { size } = await stat(output);
  console.log(`models/sidewinder.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
