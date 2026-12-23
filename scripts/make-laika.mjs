// 라이카 모델 만들기: 부르야와 모양이 같고, 덮개부터 방아쇠울까지 주황색으로 칠했다
// 수치를 바꾼 뒤 npm run make:laika 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildLaikaTextures } from './laika-textures.mjs';
import { buildBuryaParts } from './make-burya.mjs';
import { writeModel } from './model-tools.mjs';

export const buildLaikaParts = () => buildBuryaParts({
  cover: 'shell', guard: 'shell', studs: 'shell', muzzle: 'shell', trigger: 'strap', steel: 'strap',
});

export async function writeLaika(outputPath) {
  const { decal, ...surfaces } = await buildLaikaTextures();
  await writeModel(outputPath, 'laika', buildLaikaParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/laika.glb');
  await writeLaika(output);
  const { size } = await stat(output);
  console.log(`models/laika.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
