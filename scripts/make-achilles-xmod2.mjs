// 아킬레스 X-MOD2 모델 만들기: 아킬레스와 같은 모양에 금빛 개머리판과 구릿빛 띠. 아킬레스의 변형이다
// 모양을 고치려면 make-achilles.mjs 를, 질감을 고치려면 achilles-xmod2-textures.mjs 를 바꾼 뒤 npm run make:achilles-xmod2 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildAchillesXmod2Textures } from './achilles-xmod2-textures.mjs';
import { buildAchillesParts, LABELS } from './make-achilles.mjs';
import { writeModel } from './model-tools.mjs';

/** 개머리판에는 제조사 이름이 없다 */
const labels = LABELS.filter(([name]) => !['maker', 'emblem'].includes(name));

export const buildAchillesXmod2Parts = () => buildAchillesParts({
  stock: 'gold', line: 'paleGold', breech: 'gold', breechEdge: 'paleGold', band: 'bronze', frontTop: 'paleGold', frontBand: 'steel', namePlate: 'plate', rack: 'rack', labels,
});

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { decal, ...surfaces } = await buildAchillesXmod2Textures();
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/achilles-xmod2.glb');
  await writeModel(output, 'achilles-xmod2', buildAchillesXmod2Parts(), surfaces, decal);
  const { size } = await stat(output);
  console.log(`models/achilles-xmod2.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
