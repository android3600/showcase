// 치누크 모델 만들기: 큐비와 같은 몸체에 붉은 칠을 하고 models/chinook.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:chinook 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildChinookTextures } from './chinook-textures.mjs';
import { buildKyubiParts, COVER, MAKER } from './make-kyubi.mjs';
import { writeModel } from './model-tools.mjs';

export const buildChinookParts = () => buildKyubiParts({
  laser: 'red', laserMark: 'red', mark: 'red', led: 'edge',
  coat: ['butt', 'pad', 'butt-base', 'rod', 'grip', 'grip-cap', 'cover', 'cover-inside'],
  decals: [MAKER, ['art', 0.23, 0.099, 219.4, 63.2, COVER + 0.0012]],
});

export async function writeChinook(outputPath) {
  const { decal, ...surfaces } = await buildChinookTextures();
  await writeModel(outputPath, 'chinook', buildChinookParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/chinook.glb');
  await writeChinook(output);
  const { size } = await stat(output);
  console.log(`models/chinook.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
