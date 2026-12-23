// 펜리르 모델 만들기: 사라토가와 같은 모양에 붉은 칠과 글씨를 입혀 models/fenrir.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:fenrir 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildFenrirTextures, DECALS } from './fenrir-textures.mjs';
import { buildSaratogaParts } from './make-saratoga.mjs';
import { writeModel } from './model-tools.mjs';

export const buildFenrirParts = () => buildSaratogaParts({
  body: 'red', sheet: DECALS,
  decals: [['name', 0.56, 0.0875, 2326, 594, 0.1275], ['fang', 0.08, 0.08, 1945, 578, 0.1145]],
});

export async function writeFenrir(outputPath) {
  const { decal, ...surfaces } = await buildFenrirTextures();
  await writeModel(outputPath, 'fenrir', buildFenrirParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/fenrir.glb');
  await writeFenrir(output);
  const { size } = await stat(output);
  console.log(`models/fenrir.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
