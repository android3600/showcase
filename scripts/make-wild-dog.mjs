// 와일드 도그 모델 만들기: 디펜더와 같은 몸체에 초록 칠과 검은 통, 선명한 노란 표식
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:wild-dog 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildDefenderParts } from './make-defender.mjs';
import { writeModel } from './model-tools.mjs';
import { buildWildDogTextures } from './wild-dog-textures.mjs';

export const buildWildDogParts = () => buildDefenderParts({
  surfaces: { shelf: 'green', bracket: 'green', fore: 'green', collar: 'green', 'flip-sight': 'green', 'stock-rods': 'leg', handle: 'shell' },
});

export async function writeWildDog(outputPath) {
  const { decal, ...surfaces } = await buildWildDogTextures();
  await writeModel(outputPath, 'wild-dog', buildWildDogParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/wild-dog.glb');
  await writeWildDog(output);
  const { size } = await stat(output);
  console.log(`models/wild-dog.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
