// 프라이드 모델 만들기: 리버티와 같은 모양에 남색 강철 질감과 은빛 부품을 입혀 models/pride.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:pride 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildPrideTextures } from './liberty-textures.mjs';
import { buildPrideParts } from './make-liberty.mjs';
import { writeModel } from './model-tools.mjs';

export async function writePride(outputPath) {
  const { decal, ...surfaces } = await buildPrideTextures();
  await writeModel(outputPath, 'pride', buildPrideParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/pride.glb');
  await writePride(output);
  const { size } = await stat(output);
  console.log(`models/pride.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
