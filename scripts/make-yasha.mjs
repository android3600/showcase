// 야샤 모델 만들기: 쓰나미 아슈라와 같은 몸체에 붉은 칠과 얼룩진 앞 총열
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:yasha 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildAshuraParts } from './make-ashura.mjs';
import { writeModel } from './model-tools.mjs';
import { buildYashaTextures } from './yasha-textures.mjs';

const RED = ['sleeve', 'body', 'collar', 'label', 'barrel', 'sensor', 'housing'];

export const buildYashaParts = () => buildAshuraParts({
  surfaces: { ...Object.fromEntries(RED.map((name) => [name, 'red'])), coupling: 'silver', 'barrel-trim': 'silver', 'barrel-front': 'mottle', muzzle: 'polymer' },
});

export async function writeYasha(outputPath) {
  const { decal, ...surfaces } = await buildYashaTextures();
  await writeModel(outputPath, 'yasha', buildYashaParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/yasha.glb');
  await writeYasha(output);
  const { size } = await stat(output);
  console.log(`models/yasha.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
