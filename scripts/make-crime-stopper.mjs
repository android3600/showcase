// 크라임 스토퍼 모델 만들기: 카파와 같은 모양에 붉은 육각 덮개와 검은 등판을 입혀 models/crime-stopper.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:crime-stopper 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildCrimeStopperTextures } from './crime-stopper-textures.mjs';
import { buildKappaParts } from './make-kappa.mjs';
import { writeModel } from './model-tools.mjs';

export const buildCrimeStopperParts = () => buildKappaParts({ badge: 'red', badgeTop: 'red' });

export async function writeCrimeStopper(outputPath) {
  const { decal, ...surfaces } = await buildCrimeStopperTextures();
  await writeModel(outputPath, 'crime-stopper', buildCrimeStopperParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/crime-stopper.glb');
  await writeCrimeStopper(output);
  const { size } = await stat(output);
  console.log(`models/crime-stopper.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
