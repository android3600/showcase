// 둠 둠 모델 만들기: 노바와 같은 모양에 핏빛 손잡이와 갱단 글씨를 입혀 models/doom-doom.glb 로 내보낸다
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildDoomDoomTextures, DOOM_DECALS } from './doom-doom-textures.mjs';
import { buildHoops, buildNovaParts, wrapBarrel } from './make-nova.mjs';
import { writeModel } from './model-tools.mjs';
import { layered, mix, smooth } from './texture-tools.mjs';

/** 손잡이 뒤쪽과 아래로 갈수록 붉게 물든다. 손가락이 닿는 앞쪽과 윗몸 위는 잿빛으로 남는다 */
function bloodStain(px, py) {
  const front = 590 - Math.max(0, py - 560) * 0.45; // 손가락 홈이 있는 앞쪽 선
  const low = smooth(py, 260, 720);
  const back = smooth(front - px, 40, 230);
  const blotch = layered(px / 90 + 20, py / 90 + 20, 3) - 0.5;
  const red = Math.min(1, Math.max(0, back * (0.35 + 0.75 * low) + 0.7 * blotch));
  return [mix(0.62, 1, red), mix(0.55, 0.2, red), mix(0.54, 0.26, red)];
}

export const buildDoomDoomParts = () => buildNovaParts({
  panel: 'panel',
  trigger: 'blood',
  tint: bloodStain,
  sheet: DOOM_DECALS,
  paint: wrapBarrel(DOOM_DECALS, 'gang', 1640, 162, 2136, 472),
  extra: [['hoops', 'barrel', buildHoops(1800, 1830, 1860, 1890, 1920, 1950, 1980, 2010, 2040, 2070), 0.3]],
});

export async function writeDoomDoom(outputPath) {
  const { decal, ...surfaces } = await buildDoomDoomTextures();
  await writeModel(outputPath, 'doom-doom', buildDoomDoomParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/doom-doom.glb');
  await writeDoomDoom(output);
  const { size } = await stat(output);
  console.log(`models/doom-doom.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
