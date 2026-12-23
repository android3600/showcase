// 소베린 모델 만들기: 이글라와 같은 몸체에 붉은 나무와 쇠 띠
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:sovereign 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildIglaParts } from './make-igla.mjs';
import { writeModel } from './model-tools.mjs';
import { buildSovereignTextures } from './sovereign-textures.mjs';

const SURFACES = { stock: 'wood', 'stock-cap': 'band', 'stock-band': 'band', pocket: 'carved', fore: 'fore-wood' };

/** 손잡이까지 한 덩어리의 나무라서 이글라의 어두운 손잡이 판은 뺀다 */
export const buildSovereignParts = () => buildIglaParts({ surfaces: SURFACES }).filter(({ name }) => name !== 'grip-panel');

export async function writeSovereign(outputPath) {
  const { decal, ...surfaces } = await buildSovereignTextures();
  await writeModel(outputPath, 'sovereign', buildSovereignParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/sovereign.glb');
  await writeSovereign(output);
  const { size } = await stat(output);
  console.log(`models/sovereign.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
