// 야구 방망이 XMOD2 모델 만들기: 야구 방망이에 검은 볼트를 박아 models/baseball-bat-xmod2.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:baseball-bat-xmod2 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { batAt, buildBatParts } from './make-baseball-bat.mjs';
import { buildBatXmod2Textures } from './baseball-bat-xmod2-textures.mjs';
import { writeModel } from './model-tools.mjs';

// 그림에서 보이는 볼트 열한 개와, 뒷면에 지어낸 다섯 개. 각도는 앞이 0도, 위가 90도
export const BOLTS = [
  { px: 275.8, angle: 96, nut: 4.3, height: 1.7, twist: 0.2 },
  { px: 289.5, angle: 62, nut: 4.5, height: 4, rod: 1.6, lean: -0.12, twist: 0.5 },
  { px: 298.4, angle: 104, nut: 4, height: 4, rod: 4.6, lean: -0.14, twist: 0.1 },
  { px: 311.8, angle: 41, nut: 4, height: 3.2, rod: 1.4, lean: 0.1, twist: 0.3 },
  { px: 298, angle: -7, nut: 4.2, height: 3.6, rod: 4, washer: 6.4, lean: 0.3 },
  { px: 319.2, angle: -30, nut: 4.4, height: 3.6, rod: 1.8, lean: 0.12, twist: 0.4 },
  { px: 339.6, angle: 1, nut: 4.6, height: 3.4, rod: 2.6, washer: 8, twist: 0.2 },
  { px: 322.3, angle: 90, nut: 4.4, height: 5, rod: 6.8, twist: 0.5 },
  { px: 282, angle: -58, nut: 4.5, height: 4, rod: 6.4, lean: 0.24, twist: 0.1 },
  { px: 301.4, angle: -112, nut: 3, height: 2.4, rod: 2.2, rodRadius: 1.5, lean: -0.1 },
  { px: 321.2, angle: -94, nut: 4.6, height: 4.4, washer: 5.8, twist: 0.3 },
  { px: 286, angle: 168, nut: 4.4, height: 3.6, rod: 3.2, washer: 6.2, lean: -0.1 },
  { px: 307, angle: 199, nut: 4.2, height: 3.8, rod: 5.4, lean: 0.2, twist: 0.3 },
  { px: 315.5, angle: 146, nut: 4, height: 3.2, rod: 1.6, twist: 0.1 },
  { px: 333.5, angle: 176, nut: 4.6, height: 3.6, rod: 2.4, washer: 7.4, twist: 0.4 },
  { px: 336, angle: 228, nut: 4.2, height: 4, rod: 3.8, lean: 0.1, twist: 0.2 },
];

export async function writeBatXmod2(outputPath) {
  await writeModel(outputPath, 'baseball-bat-xmod2', buildBatParts({ bolts: BOLTS }), await buildBatXmod2Textures(batAt, BOLTS));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/baseball-bat-xmod2.glb');
  await writeBatXmod2(output);
  const { size } = await stat(output);
  console.log(`models/baseball-bat-xmod2.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
