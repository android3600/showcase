// 볼코다프 모델 만들기: 레이저와 같은 몸체에 붉은 칠
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:volkodav 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildRazorParts, SHEET } from './make-razor.mjs';
import { writeModel } from './model-tools.mjs';
import { buildRazorTextures } from './razor-textures.mjs';

/** 붉은 칠. 날에는 누런 기가 돈다 */
const LOOK = { tint: [0.27, 0.012, 0.018], edge: [0.5, 0.4, 0.22], seed: 37 };

export async function writeVolkodav(outputPath) {
  await writeModel(outputPath, 'volkodav', buildRazorParts(), await buildRazorTextures(LOOK, SHEET));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/volkodav.glb');
  await writeVolkodav(output);
  const { size } = await stat(output);
  console.log(`models/volkodav.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
