// 기요틴 X-MOD2 모델 만들기: 기요틴과 같은 모양에 초록 칠을 하고 은빛 이음 띠를 둘러 models/guillotine-xmod2.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:guillotine-xmod2 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildGuillotineXmod2Textures } from './guillotine-xmod2-textures.mjs';
import { band, buildGuillotineParts, HANDLE_BEVEL, HANDLE_HALF, HANDLE_TOP, LOOP_HALF, plate } from './make-guillotine.mjs';
import { smoothOutline, writeModel } from './model-tools.mjs';

/** 부품을 갈아 끼운 자리에 두른 은빛 띠 */
const buildSeams = () => [
  band([185, 70.6], [201, 78.2], LOOP_HALF, 0.036),
  band([221.3, 89.9], [233.2, 94.6], LOOP_HALF, 0.036),
  band([282, 31.6], [282, HANDLE_TOP], HANDLE_HALF, HANDLE_BEVEL),
];

export const buildGuillotineXmod2Parts = () => buildGuillotineParts({
  magazine: 'magazine',
  extra: [
    ['seams', 'steel', buildSeams(), 0.4],
    ['seams-dark', 'dark', [
      band([227, 36.2], [227, HANDLE_TOP], HANDLE_HALF, HANDLE_BEVEL, 0.6, 0.001),
      // 가늠자 아래의 둥근 덧판
      ...plate(smoothOutline([[193, 40], [195, 42.4], [198.6, 44.2], [203, 44.5], [203, 43.9], [198.8, 43.6], [195.8, 41.8], [193.9, 40]], 50), 0.1235, 0.02, 0.0005),
    ], 0.4],
  ],
});

export async function writeGuillotineXmod2(outputPath) {
  const { decal, ...surfaces } = await buildGuillotineXmod2Textures();
  await writeModel(outputPath, 'guillotine-xmod2', buildGuillotineXmod2Parts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/guillotine-xmod2.glb');
  await writeGuillotineXmod2(output);
  const { size } = await stat(output);
  console.log(`models/guillotine-xmod2.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
