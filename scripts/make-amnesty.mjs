// 앰네스티 모델 만들기: 아크엔젤과 같은 모양에 나무 손잡이와 금빛 덮개를 입혀 models/amnesty.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:amnesty 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildAmnestyTextures } from './archangel-textures.mjs';
import { buildOvertureParts, LOWER_SHEET, UPPER_SHEET } from './make-overture.mjs';
import { writeModel } from './model-tools.mjs';

export const buildAmnestyParts = () => buildOvertureParts({
  surfaces: {
    upper: 'upper', lower: 'lower', under: 'under', fittings: 'under', 'guard-tip': 'tip', 'sight-base': 'gold', hammer: 'frame', trigger: 'under',
  },
  sheets: { upper: UPPER_SHEET, lower: LOWER_SHEET },
});

export async function writeAmnesty(outputPath) {
  const { decal, ...surfaces } = await buildAmnestyTextures();
  await writeModel(outputPath, 'amnesty', buildAmnestyParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/amnesty.glb');
  await writeAmnesty(output);
  const { size } = await stat(output);
  console.log(`models/amnesty.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
