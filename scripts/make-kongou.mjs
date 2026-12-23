// 콩고 모델 만들기: 리버티와 같은 모양에 검은 광택과 한자 각인을 입혀 models/kongou.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:kongou 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildKongouTextures } from './liberty-textures.mjs';
import { buildKongouParts } from './make-liberty.mjs';
import { writeModel } from './model-tools.mjs';

export async function writeKongou(outputPath) {
  const { decal, ...surfaces } = await buildKongouTextures();
  await writeModel(outputPath, 'kongou', buildKongouParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/kongou.glb');
  await writeKongou(output);
  const { size } = await stat(output);
  console.log(`models/kongou.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
