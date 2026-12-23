// 리지 모델 만들기: 오마하와 같은 모양에 자줏빛 칠과 둥근 스티커를 입혀 models/lizzie.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:lizzie 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildLizzieTextures, DECALS } from './lizzie-textures.mjs';
import { buildOmahaParts } from './make-omaha.mjs';
import { writeModel } from './model-tools.mjs';

const COVER = 0.179; // 뒤쪽 덮개 겉면

export const buildLizzieParts = () => buildOmahaParts({
  frame: 'paint', bright: 'paint', flank: 'paint', magazine: 'slide', trim: 'steel', sheet: DECALS,
  decals: [
    ['sticker', 0.72, 0.72, 1335, 1146, 0.1665],
    ['marks', 0.48, 0.24, 1246, 452, COVER],
    ['stamp', 0.075, 0.075, 1482, 272, COVER],
    ['maker', 0.36, 0.06, 1190, 1556, 0.1745, 0.35],
    ['arrow', 0.115, 0.115, 2800, 570, 0.171],
  ],
});

export async function writeLizzie(outputPath) {
  const { decal, ...surfaces } = await buildLizzieTextures();
  await writeModel(outputPath, 'lizzie', buildLizzieParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/lizzie.glb');
  await writeLizzie(output);
  const { size } = await stat(output);
  console.log(`models/lizzie.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
