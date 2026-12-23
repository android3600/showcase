// 오버워치 모델 만들기: 그라드와 같은 몸체에 굵은 소음기를 끼우고 모래빛 칠과 덩굴 새김을 넣어 models/overwatch.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:overwatch 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildGradParts, silencer } from './make-grad.mjs';
import { writeModel } from './model-tools.mjs';
import { buildOverwatchTextures, DECALS } from './overwatch-textures.mjs';

export const buildOverwatchParts = () => buildGradParts({
  frame: 'frame', receiver: 'frame', barrel: 'barrel', muzzle: 'can', tip: silencer(), sheet: DECALS,
  decals: [['sticker', 0.074, 0.09, 57.4, 99.4, 0.0802]],
  wraps: [['engraving', 0.48, 0.125, 113, 0.32, 0.071], ['scrawl', 0.13, 0.078, 194, 0.42, 0.068]],
});

export async function writeOverwatch(outputPath) {
  const { decal, ...surfaces } = await buildOverwatchTextures();
  await writeModel(outputPath, 'overwatch', buildOverwatchParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/overwatch.glb');
  await writeOverwatch(output);
  const { size } = await stat(output);
  console.log(`models/overwatch.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
