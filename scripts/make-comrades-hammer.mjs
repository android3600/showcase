// 동무의 망치 모델 만들기: 부르야와 모양이 같고, 붉은 쇠와 얼룩진 칠, 손잡이의 여섯모 무늬만 다르다
// 수치를 바꾼 뒤 npm run make:hammer 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildHammerTextures } from './hammer-textures.mjs';
import { buildBuryaParts } from './make-burya.mjs';
import { writeModel } from './model-tools.mjs';

export const buildHammerParts = () => buildBuryaParts({ guard: 'guard' });

export async function writeHammer(outputPath) {
  const { decal, ...surfaces } = await buildHammerTextures();
  await writeModel(outputPath, 'comrades-hammer', buildHammerParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/comrades-hammer.glb');
  await writeHammer(output);
  const { size } = await stat(output);
  console.log(`models/comrades-hammer.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
