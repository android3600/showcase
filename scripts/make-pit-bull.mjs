// 핏불 모델 만들기: 아약스와 같은 몸체에 붉은 칠을 하고 가늠자를 떼어 models/pit-bull.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:pit-bull 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildAjaxParts } from './make-ajax.mjs';
import { writeModel } from './model-tools.mjs';
import { buildPitBullTextures } from './pit-bull-textures.mjs';

export const buildPitBullParts = () => buildAjaxParts({
  sight: false, coat: ['rear', 'upper', 'lower', 'grip', 'grip-cap', 'handguard', 'under-rail', 'top', 'top-rail', 'barrel'],
});

export async function writePitBull(outputPath) {
  const { decal, ...surfaces } = await buildPitBullTextures();
  await writeModel(outputPath, 'pit-bull', buildPitBullParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/pit-bull.glb');
  await writePitBull(output);
  const { size } = await stat(output);
  console.log(`models/pit-bull.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
