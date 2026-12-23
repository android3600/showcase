// 사스콰치의 해머 모델 만들기: 해머와 같은 몸체에 검붉은 칠을 입혀 models/sasquatchs-hammer.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:sasquatchs-hammer 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeSledge } from './make-hammer.mjs';

export const SASQUATCH = { lamp: false, label: false };

export const writeSasquatchsHammer = (outputPath) =>
  writeSledge(outputPath, 'sasquatchs-hammer', SASQUATCH, { paint: [0.155, 0.015, 0.016], rubber: [0.05, 0.052, 0.045], seed: 23 });

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/sasquatchs-hammer.glb');
  await writeSasquatchsHammer(output);
  const { size } = await stat(output);
  console.log(`models/sasquatchs-hammer.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
