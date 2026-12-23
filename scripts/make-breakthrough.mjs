// 브레이크스루 모델 만들기: 네코마타와 같은 몸체에 검은 칠, 붉은 표시, 매끈한 탄창
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:breakthrough 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildBreakthroughTextures } from './breakthrough-textures.mjs';
import { buildNekomataParts, FORE, MAGAZINE, slab } from './make-nekomata.mjs';
import { writeModel } from './model-tools.mjs';

/** 앞판 마개의 뒤쪽 비탈만 검붉다 */
const buildCapSlope = () => [slab([[341.4, 75], [343.2, 72.2], [346, 70.9], [346.4, 73], [344.6, 77.5], [343, 77.5]], 0.0395, 0.006)];

const LABELS = [
  ['maker', 0.26, 0.0406, 224, 95.6, FORE + 0.0012],
  ['name', 0.19, 0.0241, 296.4, 95.6, 0.0512],
  ['serial', 0.09, 0.0203, 73, 97.4, 0.0472],
  ['maker', 0.1, 0.0156, 169.6, 101, MAGAZINE + 0.0012],
];

export const buildBreakthroughParts = () => buildNekomataParts({
  cells: 'canister', pack: 'box', coils: 'coil', eyepiece: 'eyepiece', magazine: 'box', ribs: false, cap: 'polymer', accent: 'red',
  decals: LABELS, extra: [['cap-slope', 'maroon', buildCapSlope(), 0.2]],
});

export async function writeBreakthrough(outputPath) {
  const { decal, ...surfaces } = await buildBreakthroughTextures();
  await writeModel(outputPath, 'breakthrough', buildBreakthroughParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/breakthrough.glb');
  await writeBreakthrough(output);
  const { size } = await stat(output);
  console.log(`models/breakthrough.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
