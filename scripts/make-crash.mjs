// 크래시 모델 만들기: 오버추어와 같은 모양에 이빨 무늬와 잿빛 손잡이를 입혀 models/crash.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:crash 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildCrashTextures } from './crash-textures.mjs';
import { buildOvertureParts, UPPER_SHEET } from './make-overture.mjs';
import { writeModel } from './model-tools.mjs';

export const buildCrashParts = () => buildOvertureParts({
  surfaces: { upper: 'upper', cap: 'shroud', rib: 'rib', 'guard-tip': 'tip', hammer: 'frame', trigger: 'frame', 'sight-base': 'frame' },
  sheets: { upper: UPPER_SHEET },
});

export async function writeCrash(outputPath) {
  const { decal, ...surfaces } = await buildCrashTextures();
  await writeModel(outputPath, 'crash', buildCrashParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/crash.glb');
  await writeCrash(output);
  const { size } = await stat(output);
  console.log(`models/crash.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
