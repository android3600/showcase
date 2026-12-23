// 플랜 B 모델 만들기: 리버티와 같은 모양에 금색 부품과 DEX 상감을 넣어 models/plan-b.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:plan-b 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildPlanBTextures } from './liberty-textures.mjs';
import { buildPlanBParts } from './make-liberty.mjs';
import { writeModel } from './model-tools.mjs';

export async function writePlanB(outputPath) {
  const { decal, ...surfaces } = await buildPlanBTextures();
  await writeModel(outputPath, 'plan-b', buildPlanBParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/plan-b.glb');
  await writePlanB(output);
  const { size } = await stat(output);
  console.log(`models/plan-b.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
