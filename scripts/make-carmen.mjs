// 카르멘 모델 만들기: 움브라 X-MOD2 와 같은 긴 손받침 몸체에 연두색을 칠해 models/carmen.glb 로 내보낸다
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildCarmenTextures } from './carmen-textures.mjs';
import { buildStraps, buildUmbraParts } from './make-umbra.mjs';
import { writeModel } from './model-tools.mjs';
import { layered, mix, smooth } from './texture-tools.mjs';

const PAINTED = new Set(['stock', 'frame', 'base', 'links', 'barrel', 'trim']);

/** 개머리판 모서리, 틀의 앞뒤 끝, 손잡이 밑동, 총구는 칠이 타서 검다 */
function soot(px, py, name) {
  if (!PAINTED.has(name)) return 1;
  const ragged = (layered(px * 0.16 + 40, py * 0.16 + 40, 3) - 0.5) * 7;
  const black = Math.max(
    name === 'barrel' ? smooth(px + ragged * 0.3, 324, 328) : 0,
    name === 'base' ? smooth(py + ragged, 110, 118) : 0,
    name === 'links' ? smooth(px, 104, 110) : 0,
    name === 'frame' ? smooth(px - (py - 58) * 0.5 + ragged, 135, 129) : 0,
    name === 'frame' ? smooth(px + Math.abs(py - 68) * 0.4 + ragged * 0.6, 311, 315) : 0,
    // 개머리판의 뒤쪽 가장자리. 위아래 모서리에서 더 넓다
    ['stock', 'trim'].includes(name) ? smooth(px + ragged - Math.max(0, Math.abs(py - 92) - 14) * 0.45, 43, 39) : 0,
  );
  return mix(1, 0.05, black);
}

export const buildCarmenParts = () => buildUmbraParts({
  frame: 'paint', body: 'paint', cover: 'paint', front: 'paint', grip: 'paint', core: 'paint', barrel: 'paint', trim: 'gloss',
  latch: 'dark', guard: 'guard', guardEnd: 282.6, groove: false, soot,
  extra: [['straps', 'leather', buildStraps(), 0.4]],
});

export async function writeCarmen(outputPath) {
  await writeModel(outputPath, 'carmen', buildCarmenParts(), await buildCarmenTextures());
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/carmen.glb');
  await writeCarmen(output);
  const { size } = await stat(output);
  console.log(`models/carmen.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
