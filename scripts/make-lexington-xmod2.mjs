// 렉싱턴 X-MOD2 모델 만들기: 렉싱턴과 같은 모양에 금빛 부품과 벗겨진 깃발 도색을 입혀 models/lexington-xmod2.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:xmod2 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PAINT_TILE } from './lexington-textures.mjs';
import { buildFront, buildLexingtonParts, MARKS } from './make-lexington.mjs';
import { writeModel } from './model-tools.mjs';
import { buildXmod2Textures } from './xmod2-textures.mjs';

export const buildXmod2Parts = () => buildLexingtonParts({
  slide: 'paint',
  tail: 'bronze', // 뒤쪽 끝 면에 깃발이 비치지 않게 무늬 없는 질감을 쓴다
  shellTile: PAINT_TILE,
  notches: 'gold',
  foresight: 'gold',
  trigger: 'gold',
  front: buildFront({ chin: 'gold', nose: 'gold', band: 'bracket', bracket: 'gold' }),
  // 깃발 도색과 겹치지 않게 글자를 앞쪽으로 작게 옮긴다
  marks: MARKS.map((mark) => (mark[0] === 'title' ? ['title', 0.6, 0.0996, 903, 222, mark[5]] : mark)),
});

export async function writeXmod2(outputPath) {
  const { decal, ...surfaces } = await buildXmod2Textures();
  await writeModel(outputPath, 'lexington-xmod2', buildXmod2Parts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/lexington-xmod2.glb');
  await writeXmod2(output);
  const { size } = await stat(output);
  console.log(`models/lexington-xmod2.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
