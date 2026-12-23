// 리스크잇 모델 만들기: 누에 몸체를 초록색으로 바꾸고 옆면을 매끈하게 다듬어 models/riskit.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:riskit 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildRiskitTextures } from './riskit-textures.mjs';
import { buildRiskitParts } from './make-nue.mjs';
import { writeModel } from './model-tools.mjs';

export async function writeRiskit(outputPath) {
  const { decal, ...surfaces } = await buildRiskitTextures();
  await writeModel(outputPath, 'riskit', buildRiskitParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/riskit.glb');
  await writeRiskit(output);
  const { size } = await stat(output);
  console.log(`models/riskit.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
