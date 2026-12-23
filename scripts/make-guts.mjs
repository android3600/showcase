// 거츠 모델 만들기: 카니지와 같은 몸체에 초록 칠을 하고 분홍 띠를 둘렀다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:guts 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildGutsTextures } from './guts-textures.mjs';
import { buildCarnageParts } from './make-carnage.mjs';
import { writeModel } from './model-tools.mjs';

export const buildGutsParts = () => buildCarnageParts({
  surfaces: { trigger: 'plum', guard: 'plum', 'rear-sight': 'pink' },
  coat: ['stock', 'upper', 'receiver', 'belly', 'barrel', 'rib', 'hood', 'pump', 'front-sight'],
  decals: [],
});

export async function writeGuts(outputPath) {
  const { decal, ...surfaces } = await buildGutsTextures();
  await writeModel(outputPath, 'guts', buildGutsParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/guts.glb');
  await writeGuts(output);
  const { size } = await stat(output);
  console.log(`models/guts.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
