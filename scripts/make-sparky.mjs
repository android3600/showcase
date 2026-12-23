// 스파키 모델 만들기: 그라드와 같은 몸체에 청록색 조준경을 얹고 허연 칠과 전선을 둘러 models/sparky.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:sparky 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildGradParts, cables, flaredScope } from './make-grad.mjs';
import { writeModel } from './model-tools.mjs';
import { buildSparkyTextures } from './sparky-textures.mjs';

export const buildSparkyParts = () => buildGradParts({
  frame: 'frame', receiver: 'frame', bipod: 'frame', fittings: 'frame', collar: 'collar', sight: flaredScope(), wraps: [],
  extra: [['cables', 'rubber', cables(), 0.2]],
});

export async function writeSparky(outputPath) {
  const surfaces = await buildSparkyTextures();
  await writeModel(outputPath, 'sparky', buildSparkyParts(), surfaces);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/sparky.glb');
  await writeSparky(output);
  const { size } = await stat(output);
  console.log(`models/sparky.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
