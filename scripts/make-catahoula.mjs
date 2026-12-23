// 카타훌라 모델 만들기: 그리트와 같은 모양에 바랜 붉은 칠을 입혀 models/catahoula.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:catahoula 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildCatahoulaTextures } from './catahoula-textures.mjs';
import { buildGritParts } from './make-grit.mjs';
import { writeModel } from './model-tools.mjs';

export const buildCatahoulaParts = () => buildGritParts({ body: 'red', housing: 'faded', frame: 'faded', knob: 'faded' });

export async function writeCatahoula(outputPath) {
  const { decal, ...surfaces } = await buildCatahoulaTextures();
  await writeModel(outputPath, 'catahoula', buildCatahoulaParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/catahoula.glb');
  await writeCatahoula(output);
  const { size } = await stat(output);
  console.log(`models/catahoula.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
