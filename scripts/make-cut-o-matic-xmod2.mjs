// 컷오매틱 X-MOD2 모델 만들기: 컷-오-매틱과 같은 몸체에 초록과 붉은 칠, 불꽃 무늬
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:cut-o-matic-xmod2 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildCutOMaticXmod2Textures } from './cut-o-matic-xmod2-textures.mjs';
import { buildCutOMaticParts } from './make-cut-o-matic.mjs';
import { writeModel } from './model-tools.mjs';

export async function writeCutOMaticXmod2(outputPath) {
  const { decal, ...surfaces } = await buildCutOMaticXmod2Textures();
  await writeModel(outputPath, 'cut-o-matic-xmod2', buildCutOMaticParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/cut-o-matic-xmod2.glb');
  await writeCutOMaticXmod2(output);
  const { size } = await stat(output);
  console.log(`models/cut-o-matic-xmod2.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
