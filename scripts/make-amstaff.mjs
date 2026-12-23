// 아메리칸 스태퍼드셔 테리어 모델 만들기: 밀리테크 크러셔와 같은 몸체에 붉은 칠과 검은 탄창
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:amstaff 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildAmstaffTextures } from './amstaff-textures.mjs';
import { buildCrusherParts } from './make-crusher.mjs';
import { writeModel } from './model-tools.mjs';

const PAINTED = ['receiver', 'panel', 'bars', 'well', 'collar', 'cover', 'hood', 'grip'];

export const buildAmstaffParts = () => buildCrusherParts({
  coat: 'coat',
  surfaces: { ...Object.fromEntries(PAINTED.map((name) => [name, 'coat'])), latch: 'maroon', 'guard-front': 'grip' },
});

export async function writeAmstaff(outputPath) {
  const { decal, ...surfaces } = await buildAmstaffTextures();
  await writeModel(outputPath, 'amstaff', buildAmstaffParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/amstaff.glb');
  await writeAmstaff(output);
  const { size } = await stat(output);
  console.log(`models/amstaff.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
