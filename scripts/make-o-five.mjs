// 오’파이브 모델 만들기: 그라드와 같은 몸체에 짧은 조준경을 얹고 검은 강철로 바꿔 models/o-five.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:o-five 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildGradParts, compactScope } from './make-grad.mjs';
import { writeModel } from './model-tools.mjs';
import { buildOFiveTextures } from './o-five-textures.mjs';

export const buildOFiveParts = () => buildGradParts({
  frame: 'frame', receiver: 'frame', barrel: 'barrel', bipod: 'frame', sight: compactScope(), wraps: [],
});

export async function writeOFive(outputPath) {
  const surfaces = await buildOFiveTextures();
  await writeModel(outputPath, 'o-five', buildOFiveParts(), surfaces);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/o-five.glb');
  await writeOFive(output);
  const { size } = await stat(output);
  console.log(`models/o-five.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
