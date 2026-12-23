// 타이간 모델 만들기: 메텔과 같은 모양에 주황 칠을 입혀 models/taigan.glb 로 내보낸다
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildMetelParts } from './make-metel.mjs';
import { writeModel } from './model-tools.mjs';
import { buildTaiganTextures } from './taigan-textures.mjs';
import { layered, mix, smooth } from './texture-tools.mjs';

/** 앞머리는 윗모서리가 붉게 달아올랐고, 총구 끝은 그을려 검다 */
function scorched(px, py) {
  const ragged = 50 * (layered(px / 24 + 9, py / 24 + 9, 3) - 0.5);
  const soot = smooth(px + ragged + 0.35 * Math.max(0, py - 270), 2032, 2058);
  const red = smooth(px, 1860, 1960) * smooth(230 - py, 0, 40);
  return [mix(1, 0.08, soot), mix(mix(1, 0.4, red), 0.32, soot), mix(mix(1, 0.8, red), 0.95, soot)];
}

export const buildTaiganParts = () => buildMetelParts({
  frame: 'paint', cover: 'paint', bezel: 'bezel', shroud: 'paint', lower: 'paint', base: 'worn', sleeve: 'worn', top: 'top', bracket: 'dark', detail: 'top',
  tints: { shroud: scorched },
});

export async function writeTaigan(outputPath) {
  const { decal, ...surfaces } = await buildTaiganTextures();
  await writeModel(outputPath, 'taigan', buildTaiganParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/taigan.glb');
  await writeTaigan(output);
  const { size } = await stat(output);
  console.log(`models/taigan.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
