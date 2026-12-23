// 오더 모델 만들기: 사타라와 같은 몸체에 나무 개머리판과 놋쇠 총열
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:order 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildSataraParts } from './make-satara.mjs';
import { writeModel } from './model-tools.mjs';
import { buildOrderTextures } from './order-textures.mjs';

const SURFACES = {
  stock: 'wood', 'stock-cap': 'band', 'stock-band': 'band', 'grip-panel': 'grip', pocket: 'grip', receiver: 'brass', chamber: 'barrel', guard: 'guard', catch: 'copper', red: 'copper',
  'wires-blue': 'wire-gray', 'wires-warm': 'wire-dark',
};

export const buildOrderParts = () => buildSataraParts({ surfaces: SURFACES });

export async function writeOrder(outputPath) {
  const { decal, ...surfaces } = await buildOrderTextures();
  await writeModel(outputPath, 'order', buildOrderParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/order.glb');
  await writeOrder(output);
  const { size } = await stat(output);
  console.log(`models/order.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
