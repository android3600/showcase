// 포자르 X-MOD2 모델 만들기: 포자르와 같은 모양에 이름 각인과 놋쇠빛 핀만 다르다
// 받은 그림이 포자르와 같아 모양과 색은 그대로 두었다. 각인과 놋쇠빛은 두 총을 구별하려고 지어냈다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildPozharParts } from './make-pozhar.mjs';
import { writeModel } from './model-tools.mjs';
import { buildPozharXmod2Textures } from './pozhar-xmod2-textures.mjs';

const BRASS = ['pins', 'handle', 'carry-screws'];

export const buildPozharXmod2Parts = () => buildPozharParts({ surfaces: Object.fromEntries(BRASS.map((name) => [name, 'brass'])) });

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { decal, ...surfaces } = await buildPozharXmod2Textures();
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/pozhar-xmod2.glb');
  await writeModel(output, 'pozhar-xmod2', buildPozharXmod2Parts(), surfaces, decal);
  const { size } = await stat(output);
  console.log(`models/pozhar-xmod2.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
