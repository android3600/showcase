// 아크엔젤 모델 만들기: 오버추어와 같은 모양에 덩굴무늬와 붉은 손잡이, 금빛 부품을 입혀 models/archangel.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:archangel 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildArchangelTextures } from './archangel-textures.mjs';
import { buildOvertureParts, SHROUD_HALF, FRAME_HALF, UPPER_SHEET } from './make-overture.mjs';
import { writeModel } from './model-tools.mjs';

export const buildArchangelParts = () => buildOvertureParts({
  surfaces: {
    upper: 'upper', cap: 'shroud', under: 'red', cylinder: 'chrome', hammer: 'gold', trigger: 'gold', 'guard-tip': 'shroud', 'sight-base': 'frame',
  },
  sheets: { upper: UPPER_SHEET },
  decals: [
    ['name', 0.463, 0.0738, 1673, 430, SHROUD_HALF + 0.002],
    ['model', 0.27, 0.0253, 926, 520, FRAME_HALF + 0.014],
  ],
});

export async function writeArchangel(outputPath) {
  const { decal, ...surfaces } = await buildArchangelTextures();
  await writeModel(outputPath, 'archangel', buildArchangelParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/archangel.glb');
  await writeArchangel(output);
  const { size } = await stat(output);
  console.log(`models/archangel.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
