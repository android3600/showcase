// 헤즈맨 모델 만들기: 택티션과 같은 모양에 이름 각인만 다르다 (원본 그림도 두 총의 겉모습이 같다)
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:headsman 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildTacticianParts } from './make-tactician.mjs';
import { writeModel } from './model-tools.mjs';
import { buildTacticianTextures } from './tactician-textures.mjs';

export const buildHeadsmanParts = () => buildTacticianParts();

export async function writeHeadsman(outputPath) {
  const { decal, ...surfaces } = await buildTacticianTextures('HEADSMAN', 'M2038  SLUG');
  await writeModel(outputPath, 'headsman', buildHeadsmanParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/headsman.glb');
  await writeHeadsman(output);
  const { size } = await stat(output);
  console.log(`models/headsman.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
