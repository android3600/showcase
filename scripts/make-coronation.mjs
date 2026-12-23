// 코로네이션 모델 만들기: 부르야 몸체의 총열을 길게 늘이고 금빛 덮개와 손잡이, 흰 표지판을 붙였다
// 수치를 바꾼 뒤 npm run make:coronation 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildCoronationTextures, CORONATION_DECALS } from './coronation-textures.mjs';
import { buildBuryaParts } from './make-burya.mjs';
import { writeModel } from './model-tools.mjs';

export const buildCoronationParts = () => buildBuryaParts({
  stretch: 1008,
  groove: 2590,
  lowPosts: false,
  cover: null,
  posts: 'shell',
  sheet: CORONATION_DECALS,
  decals: [
    ['plate', 535, 203, 2222, 594], ['warning', 172, 32, 1760, 412], ['serial', 270, 34, 3830, 560], ['type', 130, 24, 4080, 1080],
  ],
});

export async function writeCoronation(outputPath) {
  const { decal, ...surfaces } = await buildCoronationTextures();
  await writeModel(outputPath, 'coronation', buildCoronationParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/coronation.glb');
  await writeCoronation(output);
  const { size } = await stat(output);
  console.log(`models/coronation.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
