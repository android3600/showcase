// 대머리 독수리 모델 만들기: 메텔과 같은 모양에 모래색 손잡이와 은빛 방아쇠울을 달아 models/bald-eagle.glb 로 내보낸다
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildBaldEagleTextures } from './bald-eagle-textures.mjs';
import { blush, buildGripStud, buildMetelParts, buildSlotTeeth } from './make-metel.mjs';
import { writeModel } from './model-tools.mjs';
import { smooth } from './texture-tools.mjs';

/** 아래 막대도 앞머리처럼 끝이 붉게 물들었다 */
function warmTip(px, py) {
  const red = smooth(px, 1960, 2070) * smooth(478 - py, 0, 40);
  return [0.16 + 0.2 * red, 0.16 - 0.06 * red, 0.15 - 0.04 * red];
}

export const buildBaldEagleParts = () => buildMetelParts({
  guard: 'steel', top: 'cover', cap: 'cover', lower: 'shroud', tints: { shroud: blush, lower: warmTip },
  extra: [['stud', 'dark', buildGripStud(635, 352, 0.042), 0.3], ['teeth', 'steel', buildSlotTeeth(), 0.3]],
});

export async function writeBaldEagle(outputPath) {
  const { decal, ...surfaces } = await buildBaldEagleTextures();
  await writeModel(outputPath, 'bald-eagle', buildBaldEagleParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/bald-eagle.glb');
  await writeBaldEagle(output);
  const { size } = await stat(output);
  console.log(`models/bald-eagle.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
