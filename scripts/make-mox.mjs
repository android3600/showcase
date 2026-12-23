// 목스 모델 만들기: 카니지와 같은 몸체에 검푸른 칠을 하고, 왼쪽 면에 갱단 그림을 그렸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:mox 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildCarnageParts } from './make-carnage.mjs';
import { writeModel } from './model-tools.mjs';
import { buildMoxTextures, DECALS } from './mox-textures.mjs';

/** 문서에 왼쪽 면에만 그림이 있다고 적혀 있어 뒤로 돌렸을 때만 보인다 */
const LEFT = -1;

export const buildMoxParts = () => buildCarnageParts({
  surfaces: { cover: 'frame' },
  coat: ['pump'],
  sheet: DECALS,
  decals: [
    ['name', 0.76, 0.155, 303, 74.4, 0.1016, LEFT],
    ['heart', 0.13, 0.1218, 60, 84.4, 0.0676, LEFT],
    ['scrawl', 0.34, 0.0797, 122, 90.8, 0.0676, LEFT],
    ['kiss', 0.17, 0.1148, 195, 86.8, 0.0876, LEFT],
  ],
});

export async function writeMox(outputPath) {
  const { decal, ...surfaces } = await buildMoxTextures();
  await writeModel(outputPath, 'mox', buildMoxParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/mox.glb');
  await writeMox(output);
  const { size } = await stat(output);
  console.log(`models/mox.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
