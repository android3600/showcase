// 진추-마루 모델 만들기: 홈이 뚫린 손잡이 끝과 위아래로 길게 뻗은 코등이, 검은 칼날을 models/jinchu-maru.glb 로 내보낸다
// 문서의 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:jinchu-maru 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildJinchuTextures } from './jinchu-maru-textures.mjs';
import { bladeLines, cleanBlade, createSword, TILE } from './katana-tools.mjs';
import { both, finish, shade, writeModel } from './model-tools.mjs';

const sword = createSword();
export const { X, Y } = sword;

export const LINES = bladeLines({
  left: 117, right: 352,
  back: [[120, 95.26], [200, 94.76], [280, 91.5], [352, 85.53]],
  belly: [[120, 104.72], [200, 103.05], [280, 98.3], [352, 91.21]],
});
/** 칼날 질감 반 장이 덮는 범위 (화소) */
export const REGION = { left: 116, right: 353, top: 84, bottom: 106 };

/** 손잡이 끝: 옆으로 길쭉한 홈이 뚫려 있다 */
const buildPommel = () => finish(sword.slab(
  [[32.2, 97.2], [33.2, 95.6], [35, 95], [58, 95], [58, 105.5], [35, 105.5], [33.2, 104.8], [32.2, 103.2]], 0.036, 0.012,
  [[[34.8, 97.7], [57.6, 97.7], [57.6, 103.1], [34.8, 103.1]]], // 모서리를 둥글린 만큼 좁아지므로 넓혀 뚫는다
), TILE);
/** 홈 끝에 끼운 밝은 쇠 */
const buildStud = () => finish(sword.slab([[32.8, 99], [36, 98.4], [36, 102.4], [32.8, 101.8]], 0.0385, 0.004), TILE);

/** 고무 손잡이: 아래쪽에 앞뒤로 긴 홈이 한 줄 지나간다 */
const buildGrip = () => mergeGeometries([
  sword.loft([[57.6, 95.4, 102.4, 3.6, 4.4], [58.2, 94.9, 102.7, 4, 4.4], [104.6, 94.9, 102.7, 4, 4.4], [105.2, 95.3, 102.4, 3.7, 4.4]]),
  sword.loft([[57.6, 103.4, 105.5, 3.1, 3.4], [58.2, 103.1, 105.9, 3.5, 3.4], [109, 103.1, 105.9, 3.5, 3.4], [109.6, 103.4, 105.6, 3.1, 3.4]]),
]);
const buildCore = () => sword.loft([[56, 95.6, 105.2, 3.2, 4], [108, 95.6, 105.2, 3.2, 4]]);
/** 손잡이와 코등이 사이의 목 */
const buildNeck = () => sword.loft([[104.8, 96, 104.6, 3.6, 5], [105.4, 95.7, 105, 3.9, 5], [109.8, 95.7, 105, 3.9, 5], [110.2, 96.2, 104.6, 3.4, 5], [111, 96.2, 104.6, 3.4, 5], [111.4, 95.8, 105.7, 3.9, 5], [116.2, 95.8, 105.7, 3.9, 5]]);
/** 손잡이 앞쪽의 은빛 걸쇠 */
const buildLatch = () => finish(sword.slab([[105.7, 94.3], [107, 94.5], [107.2, 97.2], [108.8, 98.6], [107.8, 99.2], [105.9, 98]], 0.0415, 0.004), TILE);

/** 십자 코등이: 위아래로 길고 옆으로 짧은 얇은 판 */
const buildGuard = () => mergeGeometries([
  sword.box(115.8, 78, 117.8, 114, 0.034, 0.005),
  sword.box(115.8, 97.2, 117.8, 104, 0.105, 0.005),
].map((g) => finish(g, TILE)));
const buildCollar = () => sword.loft([[117.6, 94.9, 105.3, 2.7, 5], [121.2, 94.9, 105.3, 2.7, 5], [121.8, 95.3, 104.9, 2.1, 5]]);

export function buildJinchuParts() {
  const parts = [
    ['blade', 'blade', sword.blade(LINES, REGION, 1.2)],
    ['pommel', 'black', buildPommel()],
    ['stud', 'silver', buildStud()],
    ['grip', 'rubber', buildGrip()],
    ['core', 'black', buildCore()],
    ['neck', 'black', buildNeck()],
    ['latch', 'silver', buildLatch()],
    ['guard', 'black', buildGuard()],
    ['collar', 'black', buildCollar()],
    ['pins', 'silver', mergeGeometries(both((side) => finish(sword.screw(113.6, 100.6, side * 0.0305, 0.011), TILE)))],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.1, strength: 1.3 });
  cleanBlade(parts[0].geometry, X, 121.5);
  return parts;
}

export async function writeJinchuMaru(outputPath) {
  await writeModel(outputPath, 'jinchu-maru', buildJinchuParts(), await buildJinchuTextures({ lines: LINES, region: REGION }));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/jinchu-maru.glb');
  await writeJinchuMaru(output);
  const { size } = await stat(output);
  console.log(`models/jinchu-maru.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
