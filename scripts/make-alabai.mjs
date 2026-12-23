// 알라바이 모델 만들기: 포자르와 같은 몸체에 주황 칠, 낮은 조준 장치, 골이 진 긴 앞덮개
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:alabai 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { buildAlabaiTextures } from './alabai-textures.mjs';
import { buildPozharParts, MAGAZINE_DECALS, plate, rect, shapes, sides, X, Y } from './make-pozhar.mjs';
import { writeModel } from './model-tools.mjs';

const { slab, screw, ring, tube, box } = shapes;
/** 알라바이 그림(400x200)에서 잰 위치를 포자르 그림의 위치로 옮긴다 */
const px = (x) => x * 0.977 - 3.5;
const py = (y) => y * 0.981 + 0.3;
const at = (outline) => outline.map(([x, y]) => [px(x), py(y)]);
const area = (left, top, right, bottom) => at(rect(left, top, right, bottom));

const SIGHT = 0.07; // 조준 장치 두께의 절반
const FORE = 0.09; // 앞덮개

/** 조준 장치: 뒤가 높고 앞으로 갈수록 낮아지는 덩어리 */
const buildSight = () => [
  slab(at([[212.6, 24], [215, 21.4], [218.6, 20], [241, 20], [281.6, 27.4], [284, 30], [284, 40], [241, 40], [240, 43.6], [212, 43.6], [210, 41], [210.4, 33]]), SIGHT, 0.012),
  // 앞으로 뻗은 받침과 가늠쇠
  slab(area(282, 34, 310, 40.6), 0.036, 0.005),
  slab(at([[301, 30.4], [305.4, 28], [310, 26.6], [320.6, 26.6], [324, 29], [324.4, 32], [320, 35], [310, 40], [306, 41], [301, 41]]), 0.045, 0.008),
];
/** 뒤쪽 테두리와 대안부 */
const buildSightFrame = () => [
  slab(at([[213.6, 22], [215.6, 24], [213, 32], [212.6, 42], [213, 46.6], [209, 48.4], [207.8, 45], [208.4, 42.4], [206.6, 40], [208, 35.6], [210.4, 32], [211.4, 26]]), 0.062, 0.01),
  slab(area(212, 42.6, 241, 48.6), 0.05, 0.005),
  ...sides((side) => [ring(px(222.4), py(31.8), side * (SIGHT - 0.001), 0.068, 0.008)]),
  ...plate(area(250, 36.6, 255.4, 38.6), SIGHT + 0.0015, 0.012, 0.001),
  ...plate(area(273.6, 36.6, 278.6, 38.6), SIGHT + 0.0015, 0.012, 0.001),
  ...[287, 295].flatMap((x) => plate(area(x, 36, x + 5, 38), 0.0375, 0.012, 0.001)),
  ...[309, 315.6].flatMap((x) => plate(area(x, 27.6, x + 1.2, 34), 0.0465, 0.012, 0.001)),
];
const DOTS = [25.2, 27.4, 29.6, 34.4].flatMap((y) => [232.6, 234.4, 236.2, 238, 239.8, 241.6].map((x) => [x, y]));
const buildSightTrim = () => [
  slab(at([[218.8, 19.4], [241.2, 19.4], [282, 26.8], [282, 28.2], [241, 21.2], [218.8, 21.2]]), 0.056, 0.004),
  ...sides((side) => [
    ...DOTS.map(([x, y]) => new THREE.CylinderGeometry(0.0048, 0.0048, 0.006, 8).rotateX(Math.PI / 2).translate(X(px(x)), Y(py(y)), side * (SIGHT + 0.001))),
    screw(px(252.6), py(38.3), side * (SIGHT - 0.007), 0.008), screw(px(276), py(38.3), side * (SIGHT - 0.007), 0.008),
  ]),
  slab(area(284, 33.4, 306, 34.6), 0.03, 0.003),
];
/** 옆면의 둥근 손잡이 */
const buildDial = () => sides((side) => [
  new THREE.CylinderGeometry(0.056, 0.062, 0.03, 40).rotateX((side * Math.PI) / 2).translate(X(px(222.4)), Y(py(31.8)), side * (SIGHT + 0.004)),
  box(px(217.4), py(31), px(227.4), py(32.8), 0.006, 0.003).translate(0, 0, side * (SIGHT + 0.021)),
]);
const buildLens = () => [
  slab(area(283.4, 30.6, 284.5, 34), 0.044, 0.003),
  slab(area(205.9, 36.6, 209, 41), 0.04, 0.003),
];

/** 골이 진 긴 앞덮개. 뒤쪽은 매끈하다 */
const RIBS = [[72.4, 75.8], [77.2, 82.6], [84.4, 88.2], [90, 92.8], [94.4, 99]];
const buildFore = () => [
  slab(at([[192, 79], [200, 72], [226.6, 72], [226.6, 99], [192, 99]]), FORE, 0.01),
  ...RIBS.map(([top, bottom], i) => slab(area(225, top, [327, 327, 326, 325, 323.4][i], bottom), FORE, 0.007)),
];
const buildForeDark = () => [
  slab(area(222, 73.4, 325.6, 97.6), FORE - 0.022, 0.004),
  slab(area(322, 80, 329.6, 90), 0.05, 0.006),
  ...sides((side) => [ring(px(206), py(84.6), side * (FORE - 0.0015), 0.034, 0.004)]),
  ...plate(area(202.4, 84, 209.6, 85.2), FORE + 0.0012, 0.01, 0.001),
];
const buildForeTrim = () => plate(at([[191.6, 75.4], [193, 74.2], [199.6, 73.6], [199.6, 75.8], [192, 77]]), 0.1, 0.03, 0.004);

/** 노리쇠 덮개 밑으로 보이는 은빛 이랑 */
const buildCoils = () => [142.6, 146.4, 150.2, 154, 157.8, 161.6, 165.2].map((x) =>
  tube([[px(x), 0.05], [px(x), 0.076], [px(x) + 0.5, 0.082], [px(x) + 1.7, 0.082], [px(x) + 2.2, 0.076], [px(x) + 2.2, 0.05]], Y(58.6)));

export const buildAlabaiParts = () => buildPozharParts({
  omit: ['carry', 'carry-dark', 'carry-screws', 'pump', 'pump-dark', 'pump-trim', 'tube', 'tube-front'],
  surfaces: { body: 'orange', collar: 'orange', neck: 'orange', shroud: 'orange', muzzle: 'orange', pins: 'silver', trim: 'silver', 'magazine-neck': 'magazine' },
  decals: [['maker', 0.18, 0.0299, 215.6, 54.9, 0.1072], ['safety', 0.12, 0.0257, 165, 82, 0.0992], ...MAGAZINE_DECALS],
  extra: [
    ['sight', 'sight', buildSight(), 0.3],
    ['sight-frame', 'dark', buildSightFrame(), 0.3],
    ['sight-trim', 'silver', buildSightTrim(), 0.3],
    ['dial', 'gunmetal', buildDial(), 0.2],
    ['lens', 'lens', buildLens(), 0.3],
    ['fore', 'fore', buildFore(), 0.3],
    ['fore-dark', 'dark', buildForeDark(), 0.3],
    ['fore-trim', 'silver', buildForeTrim(), 0.3],
    ['coils', 'silver', buildCoils(), 0.3],
  ],
});

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { decal, ...surfaces } = await buildAlabaiTextures();
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/alabai.glb');
  await writeModel(output, 'alabai', buildAlabaiParts(), surfaces, decal);
  const { size } = await stat(output);
  console.log(`models/alabai.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
