// 프로토타입: 신겐 마크 V 모델 만들기: 신겐 모양에 흰 몸체와 붉은 띠를 입혀 models/shingen-mk5.glb 로 내보낸다
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildShingenParts, MAGAZINE_LABELS } from './make-shingen.mjs';
import { writeModel } from './model-tools.mjs';
import { buildShingenMk5Textures, DECALS } from './shingen-mk5-textures.mjs';

/** 신겐과 다른 점: 색, 매끈한 손잡이, 검은 핀과 단추, 옆면의 띠, 딱지가 없는 조준경 */
export const buildShingenMk5Parts = () => buildShingenParts({
  upper: 'white', grip: 'frame', latch: 'latch', pins: 'dark', button: 'dark', accent: 'dark',
  labels: {
    sheet: DECALS,
    sloped: [['banner', 67, 8.2, 235, 58.6]],
    flat: [...MAGAZINE_LABELS, ['relief', 9.6, 9.6, 154.6, 132.6, 0.1565]],
  },
});

export async function writeShingenMk5(outputPath) {
  const { decal, ...surfaces } = await buildShingenMk5Textures();
  await writeModel(outputPath, 'shingen-mk5', buildShingenMk5Parts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/shingen-mk5.glb');
  await writeShingenMk5(output);
  const { size } = await stat(output);
  console.log(`models/shingen-mk5.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
