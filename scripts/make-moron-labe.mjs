// 모론 라베 모델 만들기: 아약스와 같은 모양에 해골 그림과 낙서를 입혀 models/moron-labe.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:moron-labe 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildAjaxParts } from './make-ajax.mjs';
import { writeModel } from './model-tools.mjs';
import { buildMoronLabeTextures, DECALS } from './moron-labe-textures.mjs';

export const buildMoronLabeParts = () => buildAjaxParts({
  accent: 'block', sheet: DECALS, wrap: 'wrap',
  decals: [['maker', 0.335, 0.036, 201, 42.4, 0.0572], ['warning', 0.034, 0.031, 211.6, 65.6, 0.1072], ['face', 0.32, 0.16, 190, 72, 0.1072]],
});

export async function writeMoronLabe(outputPath) {
  const { decal, ...surfaces } = await buildMoronLabeTextures();
  await writeModel(outputPath, 'moron-labe', buildMoronLabeParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/moron-labe.glb');
  await writeMoronLabe(output);
  const { size } = await stat(output);
  console.log(`models/moron-labe.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
