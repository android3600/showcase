// 클로 X-MOD2 모델 만들기: 클로와 같은 몸체에 검붉은 칠, 닳아서 금빛이 도는 테두리를 입혀 models/claw-xmod2.glb 로 내보낸다
// 문서의 그림은 일반 클로와 같아서, 게임 화면 사진에 찍힌 색을 보고 칠을 정했다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:claw-xmod2 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { blend } from './axe-tools.mjs';
import { writeClawVariant } from './make-claw.mjs';
import { smooth } from './texture-tools.mjs';

const [WINE, OLIVE] = [[0.075, 0.027, 0.017], [0.04, 0.046, 0.021]];

export const writeClawXmod2 = (outputPath) => writeClawVariant(outputPath, 'claw-xmod2', {
  // 손잡이의 검붉은 칠이 머리 앞쪽으로 가며 어두운 올리브색으로 넘어간다
  paint: (px, py) => blend(WINE, OLIVE, smooth(px + 0.5 * (py - 90), 215, 335)),
  pocket: [0.05, 0.02, 0.016], rim: [0.42, 0.2, 0.045], band: [0.2, 0.095, 0.03], bare: [0.4, 0.34, 0.25], wear: 0.85, metal: 0.6, rough: 0.38, seed: 23,
});

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/claw-xmod2.glb');
  await writeClawXmod2(output);
  const { size } = await stat(output);
  console.log(`models/claw-xmod2.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
