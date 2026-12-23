// 베이비 부머 모델 만들기: 야구 방망이에 보랏빛 소용돌이 칠을 입혀 models/baby-boomer.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:baby-boomer 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { batAt, buildBatParts } from './make-baseball-bat.mjs';
import { buildBabyBoomerTextures } from './baby-boomer-textures.mjs';
import { writeModel } from './model-tools.mjs';

export async function writeBabyBoomer(outputPath) {
  await writeModel(outputPath, 'baby-boomer', buildBatParts(), await buildBabyBoomerTextures(batAt));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/baby-boomer.glb');
  await writeBabyBoomer(output);
  const { size } = await stat(output);
  console.log(`models/baby-boomer.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
