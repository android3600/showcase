// MA70 HB X-MOD2 모델 만들기: MA70 HB 와 같은 몸체에 달궈진 금빛 쇠와 검은 탄약 상자
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:ma70-xmod2 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildMa70Xmod2Textures } from './ma70-xmod2-textures.mjs';
import { buildMa70Parts } from './make-ma70.mjs';
import { writeModel } from './model-tools.mjs';

const GOLD = ['rear', 'bolt', 'shroud', 'jacket', 'collar', 'barrel', 'muzzle', 'gas'];

export const buildMa70Xmod2Parts = () => buildMa70Parts({ surfaces: Object.fromEntries(GOLD.map((name) => [name, 'gold'])) });

export async function writeMa70Xmod2(outputPath) {
  const { decal, ...surfaces } = await buildMa70Xmod2Textures();
  await writeModel(outputPath, 'ma70-hb-xmod2', buildMa70Xmod2Parts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/ma70-hb-xmod2.glb');
  await writeMa70Xmod2(output);
  const { size } = await stat(output);
  console.log(`models/ma70-hb-xmod2.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
