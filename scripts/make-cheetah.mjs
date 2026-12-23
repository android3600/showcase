// 치타 모델 만들기: 유니티와 같은 모양에 표범 무늬를 입혀 models/cheetah.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:cheetah 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildCheetahTextures } from './cheetah-textures.mjs';
import { buildUnityParts } from './make-unity.mjs';
import { writeModel } from './model-tools.mjs';

/** 몸체와 슬라이드는 같은 무늬를 함께 쓰고, 레일과 핀은 검게 둔다 */
export function buildCheetahParts() {
  return buildUnityParts({ frameTile: 1.1, emblem: false, rail: 'dark', pin: 'dark' }).map((part) =>
    (['frame', 'slide'].includes(part.name) ? { ...part, material: { surface: 'paint' } } : part));
}

export async function writeCheetah(outputPath) {
  const { decal, ...surfaces } = await buildCheetahTextures();
  await writeModel(outputPath, 'cheetah', buildCheetahParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/cheetah.glb');
  await writeCheetah(output);
  const { size } = await stat(output);
  console.log(`models/cheetah.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
