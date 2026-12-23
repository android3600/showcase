// 금도금 야구 방망이 모델 만들기: 야구 방망이를 금으로 입히고 굵은 볼트를 박아 models/gold-plated-bat.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:gold-plated-bat 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { batAt, buildBatParts } from './make-baseball-bat.mjs';
import { buildGoldPlatedBatTextures } from './gold-plated-bat-textures.mjs';
import { writeModel } from './model-tools.mjs';

const BOLT = { nut: 5, height: 3.6, rodRadius: 2.7, washer: 6.4 };
// 그림에서 보이는 볼트 다섯 개와, 뒷면에 지어낸 세 개. 각도는 앞이 0도, 위가 90도
export const BOLTS = [
  { ...BOLT, px: 294, angle: 0, rod: 5, lean: -0.1, twist: 0.2 },
  { ...BOLT, px: 339.6, angle: 3, rod: 6, lean: 0.16, twist: 0.4 },
  { ...BOLT, px: 303.4, angle: 98, rod: 7.6, lean: -0.42, twist: 0.1 },
  { ...BOLT, px: 320.4, angle: 57, rod: 10.5, lean: 0.24, twist: 0.3 },
  { ...BOLT, px: 306.4, angle: -64, rod: 7.6, lean: 0.2, twist: 0.5 },
  { ...BOLT, px: 298.5, angle: 180, rod: 6, lean: 0.1, twist: 0.3 },
  { ...BOLT, px: 334, angle: 172, rod: 7, lean: 0.14, twist: 0.1 },
  { ...BOLT, px: 319, angle: 233, rod: 8.5, lean: -0.2, twist: 0.2 },
];

export async function writeGoldPlatedBat(outputPath) {
  await writeModel(outputPath, 'gold-plated-bat', buildBatParts({ bolts: BOLTS }), await buildGoldPlatedBatTextures(batAt));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/gold-plated-bat.glb');
  await writeGoldPlatedBat(output);
  const { size } = await stat(output);
  console.log(`models/gold-plated-bat.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
