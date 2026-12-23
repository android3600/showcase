// 데스 앤 택스 모델 만들기: 누에와 같은 모양에 보라 줄무늬를 입혀 models/death-and-taxes.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:taxes 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildTaxesTextures } from './taxes-textures.mjs';
import { buildTaxesParts } from './make-nue.mjs';
import { writeModel } from './model-tools.mjs';

export async function writeTaxes(outputPath) {
  const { decal, ...surfaces } = await buildTaxesTextures();
  await writeModel(outputPath, 'death-and-taxes', buildTaxesParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/death-and-taxes.glb');
  await writeTaxes(output);
  const { size } = await stat(output);
  console.log(`models/death-and-taxes.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
