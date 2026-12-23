// 쓰메토기 모델 만들기: 카타나와 같은 몸체에 색만 다르다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:tsumetogi 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeKatanaVariant } from './make-katana.mjs';

/** 노란 손잡이와 숯빛 칼날. 손잡이에 붉은 글자가 찍혀 있다 */
const LOOK = { handle: [0.46, 0.3, 0.014], collar: [0.045, 0.045, 0.047], blade: [0.045, 0.046, 0.05], keen: [0.2, 0.205, 0.21], seal: '#c2371c', marked: true, seed: 57 };

export const writeTsumetogi = (outputPath) => writeKatanaVariant(outputPath, 'tsumetogi', { mark: 'seal' }, LOOK);

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/tsumetogi.glb');
  await writeTsumetogi(output);
  const { size } = await stat(output);
  console.log(`models/tsumetogi.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
