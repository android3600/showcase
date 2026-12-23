// 세라프 모델 만들기: 리버티와 같은 모양에 금빛 슬라이드와 수녀 그림 손잡이를 입혀 models/seraph.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:seraph 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildSeraphTextures } from './seraph-textures.mjs';
import { buildSeraphParts } from './make-liberty.mjs';
import { writeModel } from './model-tools.mjs';

export async function writeSeraph(outputPath) {
  const { decal, ...surfaces } = await buildSeraphTextures();
  await writeModel(outputPath, 'seraph', buildSeraphParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/seraph.glb');
  await writeSeraph(output);
  const { size } = await stat(output);
  console.log(`models/seraph.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
