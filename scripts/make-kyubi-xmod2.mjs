// 큐비 X-MOD2 모델 만들기: 큐비와 같은 몸체에 청록 덮개와 구리 전선을 더해 models/kyubi-xmod2.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:kyubi-xmod2 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildKyubiXmod2Textures } from './kyubi-xmod2-textures.mjs';
import { buildKyubiParts, COVER, MAKER } from './make-kyubi.mjs';
import { writeModel } from './model-tools.mjs';

export const buildKyubiXmod2Parts = () => buildKyubiParts({
  band: 'orange', mark: 'edge', laserMark: 'edge', led: 'edge', wires: true,
  decals: [MAKER, ['art', 0.2, 0.086, 288.6, 58.2, COVER + 0.0014, -0.13]],
});

export async function writeKyubiXmod2(outputPath) {
  const { decal, ...surfaces } = await buildKyubiXmod2Textures();
  await writeModel(outputPath, 'kyubi-xmod2', buildKyubiXmod2Parts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/kyubi-xmod2.glb');
  await writeKyubiXmod2(output);
  const { size } = await stat(output);
  console.log(`models/kyubi-xmod2.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
