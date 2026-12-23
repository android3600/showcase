// 클로 모델 만들기: 쇠판 한 장에 테두리를 돋우고 톱날을 세운 버짓 암즈 도끼를 models/claw.glb 로 내보낸다
// 사용자가 고른 무기의 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:claw 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createAxe } from './axe-tools.mjs';
import { clearShade, columnsBetween, createBlade } from './blade-tools.mjs';
import { buildClawTextures } from './claw-textures.mjs';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 손잡이가 -X, 머리가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const { slab } = createShapes(X, Y);
const { coat, stud } = createAxe(X, Y);

/** 질감 한 장이 덮는 범위 (화소) */
export const REGION = { left: 28, right: 356, top: 52, bottom: 140 };
const { facets } = createBlade(X, Y, REGION);

const RIB = 4.6; // 돋운 테두리 두께의 절반 (화소)
const WEB = 2.5; // 가운데 얇은 판
const GRIND = 116; // 날을 갈기 시작하는 높이 (화소 y)

/** 돋운 테두리의 바깥 윤곽. 날 윗부분까지 한 덩어리다 */
export const FRAME = [[31.9, 94], [33.4, 91.9], [40, 90.3], [46, 89.1], [153.2, 88.9], [188.8, 64.5], [330.2, 64.5], [335.6, 55.5], [351.2, 55.5], [351, GRIND], [195.7, GRIND], [194.5, 105.8],
  [198.8, 102.6], [198.8, 84.4], [163.2, 107.2], [158.2, 110], [59.6, 110], [40, 119.3], [31.9, 111.4]];
/** 테두리 사이로 움푹 들어간 자리 */
export const POCKETS = [
  [[38.8, 97.4], [42, 95], [68.6, 95], [72, 104.2], [55.4, 104.2], [44.6, 110.8], [38.8, 104.4]],
  [[77.4, 95], [144.4, 95], [144.4, 103.8], [80.8, 103.8]],
  [[153.8, 94.4], [190.8, 70], [198, 70], [198, 78.6], [192.4, 79.2], [155.4, 104]],
  [[203.6, 70], [237, 70], [233.2, 79.4], [214.6, 79.4], [210.4, 83.6], [206, 83.6], [203.6, 80]],
  [[245.4, 70], [334, 70], [339.6, 67.4], [341.2, 62], [345.2, 62], [345.2, 80], [342, 83.6], [336, 83], [332, 79.4], [241.6, 79.4]],
];
/** 날 위의 긴 창 */
export const WINDOW = [[215.3, 85.5], [321.6, 85.5], [315, 102.4], [233, 102.4], [228, 102.1], [224, 100.9], [220, 98.8], [217, 95.6], [215.6, 91.4]];
/** 대갈못 자리 */
export const RIVETS = [[117.2, 91.7], [76, 106.4], [148.8, 106.4], [201.7, 65.6], [237.7, 81.8], [335.6, 66], [345.6, 81]];

const TEETH = { left: 195.8, count: 20, pitch: 7.76, tip: 136.4, root: 133 };
/** 톱니의 아래 선: 왼쪽이 곧게 서고 오른쪽으로 비스듬히 올라간다 */
export function toothAt(px) {
  const at = (((px - TEETH.left) / TEETH.pitch + 1e-6) % 1 + 1) % 1;
  return at < 0.42 ? TEETH.tip : TEETH.tip - ((at - 0.42) / 0.58) * (TEETH.tip - TEETH.root);
}

/** 톱날: 아래로 갈수록 얇아지고 끝에 톱니가 있다 */
function buildEdge() {
  const right = TEETH.left + TEETH.count * TEETH.pitch;
  const corners = Array.from({ length: TEETH.count }, (_, i) => TEETH.left + i * TEETH.pitch).flatMap((px) => [px - 0.12, px, px + 0.42 * TEETH.pitch]);
  const g = facets(columnsBetween(TEETH.left, right, 2.6, corners), [
    () => [GRIND - 1.4, RIB + 0.02],
    () => [GRIND, RIB + 0.02],
    () => [131, 1.1],
    (px) => [toothAt(px), 0.12],
  ]);
  g.deleteAttribute('uv');
  return coat(g, REGION);
}

/** 테두리 안쪽을 막은 얇은 판. 손잡이와 날 사이의 세모난 자리도 메운다 */
const buildWeb = () => coat(slab([[36, 95], [150, 92], [190, 67], [334, 67], [338, 59], [348, 59], [348, 84], [200, 84], [200, 106.5], [163.6, 106.5], [157, 107], [58, 107], [40.4, 115], [35, 110]], WEB / SCALE, 0.003), REGION);

const buildFrame = () => coat(slab(FRAME, RIB / SCALE, 0.01, [...POCKETS, WINDOW]), REGION);

const ring = (side) => RIVETS.map(([px, py]) => stud(px, py, [[RIB + 0.5, 1.5], [RIB + 0.9, 1.8], [RIB + 0.9, 2.7], [RIB + 0.4, 3.3], [RIB - 2.6, 3.3]].toReversed(), side));
const pin = (side) => RIVETS.map(([px, py]) => stud(px, py, [[RIB - 0.6, 1.8], [RIB - 0.2, 1.5], [RIB + 0.15, 0.9], [RIB + 0.15, 0]], side));
const buildRivets = () => mergeGeometries(both(ring).flat().map((g) => coat(g, REGION)));
const buildPins = () => mergeGeometries(both(pin).flat().map((g) => finish(g, 0.5)));

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildClawParts() {
  const parts = [
    ['frame', 'paint', buildFrame()],
    ['web', 'paint', buildWeb()],
    ['edge', 'paint', buildEdge()],
    ['rivets', 'paint', buildRivets()],
    ['pins', 'steel', buildPins()],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.1, strength: 1.5 });
  // 얇은 판과 날은 제 몸에 가려진 것처럼 얼룩진다. 움푹한 자리의 그늘은 질감에 있다
  for (const part of parts.slice(1, 3)) clearShade(part.geometry, X(20), X(21));
  return parts;
}

/** 클로 계열을 파일로 쓴다. look 은 `buildClawTextures` 에 넘기는 칠 */
export async function writeClawVariant(outputPath, name, look) {
  await writeModel(outputPath, name, buildClawParts(), await buildClawTextures({ region: REGION, frame: FRAME, pockets: POCKETS, window: WINDOW, rivets: RIVETS }, look));
}

export const writeClaw = (outputPath) => writeClawVariant(outputPath, 'claw', {
  // 초록 칠 아래로 노란 밑칠이 번지고 날 끝은 맨 쇠다
  paint: () => [0.036, 0.135, 0.043], pocket: [0.03, 0.082, 0.036], rim: [0.05, 0.17, 0.058], band: [0.36, 0.27, 0.035], bare: [0.36, 0.37, 0.33], wear: 0.55, metal: 0.25, rough: 0.42, seed: 7,
});

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/claw.glb');
  await writeClaw(output);
  const { size } = await stat(output);
  console.log(`models/claw.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
