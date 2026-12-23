// 프로블럼 솔버 모델 만들기: 사라토가와 같은 모양에 청록 칠과 붓 표식을 입혀 models/problem-solver.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:problem-solver 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildProblemSolverTextures, DECALS } from './problem-solver-textures.mjs';
import { buildSaratogaParts } from './make-saratoga.mjs';
import { writeModel } from './model-tools.mjs';

export const buildProblemSolverParts = () => buildSaratogaParts({
  body: 'teal', sheet: DECALS,
  decals: [['mark', 0.22, 0.25, 2650, 665, 0.129]],
});

export async function writeProblemSolver(outputPath) {
  const { decal, ...surfaces } = await buildProblemSolverTextures();
  await writeModel(outputPath, 'problem-solver', buildProblemSolverParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/problem-solver.glb');
  await writeProblemSolver(output);
  const { size } = await stat(output);
  console.log(`models/problem-solver.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
