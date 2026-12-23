// 잉롱 모델 만들기: 디안과 같은 모양에 은빛 몸체와 붉은 경고 표지를 입혀 models/yinglong.glb 로 내보낸다
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DECALS } from './dian-textures.mjs';
import { buildDianParts, label } from './make-dian.mjs';
import { writeModel } from './model-tools.mjs';
import { buildYinglongTextures } from './yinglong-textures.mjs';

export const buildYinglongParts = () => buildDianParts({
  bar: 'steel', joint: 'steel', receiver: 'frame', base: 'frame',
  labels: label(DECALS, 'warning', 0.34, 0.141, 201, 49, 0.009),
});

export async function writeYinglong(outputPath) {
  const { decal, ...surfaces } = await buildYinglongTextures();
  await writeModel(outputPath, 'yinglong', buildYinglongParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/yinglong.glb');
  await writeYinglong(output);
  const { size } = await stat(output);
  console.log(`models/yinglong.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
