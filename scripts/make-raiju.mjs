// 라이쥬 모델 만들기: 센코 LX 와 같은 몸체에 앞손잡이, 탄창, 세우는 가늠자를 갈아 끼운다
// 수치를 바꾼 뒤 npm run make:raiju 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BAND_HALF, buildSenkoParts, CAP_HALF, FORE_HALF, FORE_HOLE, plate, REAR_HALF, rect, shapes, smoothRect } from './make-senko.mjs';
import { stroke } from './make-shigure.mjs';
import { both, writeModel } from './model-tools.mjs';
import { buildRaijuTextures, DECALS } from './raiju-textures.mjs';

const { X, Y, slab, screw, ring, block, place } = shapes;
const sides = (make) => both((side) => make(side)).flat();
const FORE_CORE = FORE_HALF - 0.03; // 구멍 둘레의 우묵한 바닥

/** 앞손잡이의 바깥 윤곽 */
const FORE = [
  [220, 65], [226, 61.4], [318.4, 61.4], [318.4, 134], [317.4, 142], [313.4, 151], [307, 159], [299, 164.6], [290, 168], [283, 168.6], [225.4, 168.6], [224.4, 167], [224.4, 90], [220, 86],
];
const SLOT = smoothRect(262, 149.4, 284.6, 154.6, 2);

/** 앞손잡이: 우묵한 바닥이 보이도록 두께를 달리해 겹친다 */
const buildFore = () => [
  slab(FORE, FORE_CORE, 0.012, [FORE_HOLE, SLOT]),
  slab(FORE, FORE_HALF, 0.02, [
    // 구멍의 오른쪽 위는 넓게, 왼쪽 아래는 좁게 파인다
    [[257, 67.4], [281, 67.4], [313, 100], [313, 105], [306, 107], [303, 113], [298, 118], [309, 128], [309, 131], [297.4, 131], [257, 92]],
    smoothRect(244.6, 147.4, 291, 157.4, 4.6),
  ]),
  // 아래쪽 턱
  ...plate([[257, 130.4], [310, 130.4], [313, 132.4], [310, 134.6], [259, 134.6]], FORE_HALF + 0.012, 0.03, 0.01),
];

const buildForeDark = () => [
  ...plate(rect(258, 136, 300, 136.9), FORE_HALF + 0.0015, 0.012, 0.001),
  ...plate(stroke([[303, 137], [309, 143]], 2), FORE_HALF + 0.0015, 0.012, 0.001),
  ...sides((side) => [screw(251, 152.6, side * (FORE_CORE + 0.012), 0.044)]),
];
const buildForeBright = () => [
  ...plate([[226, 83.4], [238, 83.4], [242, 87], [241, 88.6], [229.6, 88.6]], FORE_HALF + 0.004, 0.02, 0.005),
  ...sides((side) => [
    screw(251, 152.6, side * (FORE_CORE + 0.016), 0.014), ring(251, 152.6, side * (FORE_CORE + 0.022), 0.034, 0.003),
  ]),
];

/** 뒤쪽 몸체의 도드라진 판과 둥근 축 */
const buildRearTrim = () => [
  ...plate([[65.6, 32.8], [65.6, 27.6], [104, 27.6], [105.6, 29.4], [105.6, 32.8]], REAR_HALF + 0.007, 0.03, 0.006),
  ...plate([[132, 60], [137, 57.6], [146, 60], [142.8, 72], [120.6, 125.6], [104, 120], [128, 66]], REAR_HALF + 0.004, 0.02, 0.006),
];

/** 손잡이의 미끄럼 방지 돌기. 손잡이를 따라 비스듬히 어긋나게 놓는다 */
const buildStuds = () => sides((side) => Array.from({ length: 17 }, (_, row) => {
  const py = 63.5 + row * 3.5;
  const middle = 137.4 - 0.415 * (py - 62);
  return [-1.5, -0.5, 0.5, 1.5].map((column) => {
    const g = new THREE.CylinderGeometry(0.0065, 0.0125, 0.014, 8);
    g.rotateX((side * Math.PI) / 2);
    return g.translate(X(middle + (column + (row % 2 ? 0.25 : -0.25)) * 3.7), Y(py + column * 1.4), side * (REAR_HALF + 0.009));
  });
}).flat());

const buildRearDark = () => [
  ...plate(rect(66, 26, 105, 27.2), REAR_HALF - 0.004, 0.03, 0.001),
  ...plate(stroke([[143.6, 42.6], [154, 47]], 2.6), REAR_HALF + 0.0015, 0.012, 0.001),
  ...sides((side) => [ring(120, 37.4, side * (REAR_HALF - 0.003), 0.115, 0.0045)]),
  // 탄창을 가로지르는 골
  ...plate(stroke([[93, 144.6], [129.4, 160.4]], 1.6), CAP_HALF + 0.0015, 0.012, 0.001),
  ...plate(stroke([[113, 166.4], [121, 169.6]], 1.4), CAP_HALF + 0.0015, 0.012, 0.001),
];

/** 손잡이 밑으로 나온 탄창 */
const buildMagazine = () => [slab([[95.4, 135], [133.4, 151.4], [120.4, 181], [82, 164]], CAP_HALF, 0.012)];

/** 붉은 칠의 잔 부품: 윗몸 끝, 손잡이 밑 띠, 다리의 고리 */
const buildRedTrim = () => [
  // 윗몸의 앞쪽 끝
  ...plate(rect(302, 48, 316.8, 59.6), 0.149, 0.04, 0.004),
  slab([[96, 128], [131, 143.6], [131, 149], [95, 133.4]], CAP_HALF + 0.006, 0.01),
  ...plate([[128.6, 131.6], [133.4, 131.6], [135, 136.4], [128.6, 135.4]], BAND_HALF - 0.008, 0.05, 0.006),
  ...plate([[145, 98.4], [149.6, 98.4], [151, 103], [146, 102]], BAND_HALF - 0.008, 0.05, 0.006),
];

/** 세워 둔 가늠자와 가늠쇠 */
const buildSights = () => [
  slab([[163, 23.4], [164, 21.2], [242, 21.2], [246, 23.4]], 0.05, 0.005),
  slab([[63.4, 23], [66, 18.6], [71.4, 18.6], [73.6, 23]], 0.05, 0.006),
  // 가늠자: 구멍 뚫린 판
  ...sides((side) => [block(X(69), Y(6.4), side * 0.034, 0.042, 0.27, 0.014, 0.005)]),
  block(X(69), Y(-6.2), 0, 0.042, 0.02, 0.08, 0.005),
  block(X(69), Y(12.6), 0, 0.036, 0.13, 0.066, 0.005),
  slab([[306, 24], [310.6, 19.6], [322.4, 19.6], [322.6, 24]], 0.05, 0.006),
  ...sides((side) => [block(X(313.2), Y(12.4), side * 0.034, 0.022, 0.16, 0.012, 0.004)]),
  block(X(313.2), Y(13), 0, 0.02, 0.13, 0.012, 0.004),
];

/** 방아쇠 옆의 은빛 점 */
const buildDots = () => sides((side) => [71, 77, 83].map((py) => screw(184, py, side * 0.044, 0.01)));

const EXTRA = [
  ['raiju-fore', 'polymer', buildFore(), 1],
  ['raiju-fore-dark', 'dark', buildForeDark(), 0.6],
  ['raiju-fore-bright', 'bright', buildForeBright(), 0.4],
  ['rear-trim', 'polymer', buildRearTrim(), 1],
  ['studs', 'polymer', buildStuds(), 1],
  ['rear-dark', 'dark', buildRearDark(), 0.6],
  ['magazine', 'polymer', buildMagazine(), 1],
  ['red-trim', 'lacquer', buildRedTrim(), 1],
  ['raiju-sights', 'frame', buildSights(), 0.6],
  ['dots', 'bright', buildDots(), 0.4],
];
/** 센코 LX 에만 있는 부품 */
const OMIT = ['fore', 'fore-dark', 'button', 'catch', 'cap', 'cap-edge', 'cap-seam', 'trim', 'accent', 'sights', 'panel', 'grooves', 'ridges'];

/** 각인과 딱지. [이름, 폭, 높이, 화소 x, 화소 y, 옆면까지의 거리] */
const PLATES = [
  ['maker', 0.86, 0.131, 230, 41, BAND_HALF + 0.001],
  ['emblem', 0.11, 0.11, 287, 41, BAND_HALF + 0.001],
  ['label', 0.156, 0.219, 243, 108.6, FORE_HALF + 0.0015],
];

export function buildRaijuParts() {
  const parts = buildSenkoParts({ rear: 'polymer', head: 'polymer', frame: 'lacquer', butt: 'lacquer', trigger: 'frame', barrel: 'frame', bright: 'edge', omit: OMIT, extra: EXTRA });
  const geometry = mergeGeometries(PLATES.flatMap((item) => place(DECALS, ...item))).toNonIndexed();
  return [...parts, { name: 'decal', geometry, material: { surface: 'decal' } }];
}

export async function writeRaiju(outputPath) {
  const { decal, ...surfaces } = await buildRaijuTextures();
  await writeModel(outputPath, 'raiju', buildRaijuParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/raiju.glb');
  await writeRaiju(output);
  const { size } = await stat(output);
  console.log(`models/raiju.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
