// 보르자야 모델 만들기: 그라드와 같은 몸체에 접이식 가늠자를 달고 구릿빛으로 칠해 models/borzaya.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:borzaya 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildGradParts, foldedSight } from './make-grad.mjs';
import { writeModel } from './model-tools.mjs';
import { buildBorzayaTextures } from './borzaya-textures.mjs';

export const buildBorzayaParts = () => buildGradParts({ frame: 'frame', receiver: 'frame', neck: 'body', sight: foldedSight() });

export async function writeBorzaya(outputPath) {
  const { decal, ...surfaces } = await buildBorzayaTextures();
  await writeModel(outputPath, 'borzaya', buildBorzayaParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/borzaya.glb');
  await writeBorzaya(output);
  const { size } = await stat(output);
  console.log(`models/borzaya.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
