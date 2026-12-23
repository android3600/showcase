// 시편 11:6 모델 만들기: 코퍼헤드와 같은 몸체에 불길 칠과 새김 손잡이를 입혀 models/psalm-11-6.glb 로 내보낸다
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildCopperheadParts, GRIP_HALF, GUARD_ART, X, Y } from './make-copperhead.mjs';
import { createShapes, writeModel } from './model-tools.mjs';
import { buildPsalmTextures, DECALS } from './psalm-textures.mjs';

const { slab } = createShapes(X, Y);

/** 손잡이 아래쪽을 감싼 새김 껍데기 */
const buildSleeve = () => [
  slab([[121, 100], [124.4, 97.2], [130.4, 95.4], [134, 92.4], [138, 92.6], [140.6, 97], [141, 105.6], [138.8, 109.8], [139, 113.2], [137.4, 115.2], [122.8, 115.2], [121, 113.2]], GRIP_HALF + 0.005, 0.026),
];

export const buildPsalmParts = () => buildCopperheadParts({
  body: 'fire', stock: 'fire', base: 'fire', hinge: 'polymer', sheet: DECALS, decals: [['verse', ...GUARD_ART]],
  extra: [['sleeve', 'etched', buildSleeve(), 0.5]],
});

export async function writePsalm(outputPath) {
  const { decal, ...surfaces } = await buildPsalmTextures();
  await writeModel(outputPath, 'psalm-11-6', buildPsalmParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/psalm-11-6.glb');
  await writePsalm(output);
  const { size } = await stat(output);
  console.log(`models/psalm-11-6.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
