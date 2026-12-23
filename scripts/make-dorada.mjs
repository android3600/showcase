// 라 칭고나 도라다 모델 만들기: 누에 몸체에 금빛 덩굴무늬 슬라이드와 총구 보정기를 달아 models/la-chingona-dorada.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:dorada 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildDoradaTextures } from './dorada-textures.mjs';
import { buildDoradaParts } from './make-nue.mjs';
import { writeModel } from './model-tools.mjs';

export async function writeDorada(outputPath) {
  const { decal, ...surfaces } = await buildDoradaTextures();
  await writeModel(outputPath, 'la-chingona-dorada', buildDoradaParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/la-chingona-dorada.glb');
  await writeDorada(output);
  const { size } = await stat(output);
  console.log(`models/la-chingona-dorada.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
