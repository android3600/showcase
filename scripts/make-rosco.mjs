// 로스코 모델 만들기: 오버추어와 같은 모양에 검은 칠과 국방색 손잡이를 입혀 models/rosco.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:rosco 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildOvertureParts } from './make-overture.mjs';
import { writeModel } from './model-tools.mjs';
import { buildRoscoTextures } from './rosco-textures.mjs';

export const buildRoscoParts = () => buildOvertureParts({
  surfaces: { upper: 'upper', cap: 'upper', cylinder: 'chrome', 'sight-base': 'frame', hammer: 'frame', trigger: 'frame' },
});

export async function writeRosco(outputPath) {
  const { decal, ...surfaces } = await buildRoscoTextures();
  await writeModel(outputPath, 'rosco', buildRoscoParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/rosco.glb');
  await writeRosco(output);
  const { size } = await stat(output);
  console.log(`models/rosco.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
