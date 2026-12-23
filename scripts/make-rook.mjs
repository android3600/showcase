// 룩 모델 만들기: 렉싱턴과 같은 모양에 붉은 도색을 입혀 models/rook.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:rook 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PAINT_TILE } from './lexington-textures.mjs';
import { buildFront, buildLexingtonParts, MARKS } from './make-lexington.mjs';
import { writeModel } from './model-tools.mjs';
import { buildRookTextures } from './rook-textures.mjs';

export const buildRookParts = () => buildLexingtonParts({
  slide: 'paint',
  tail: 'body',
  shellTile: PAINT_TILE,
  gripBack: 'paint',
  gripBackTile: PAINT_TILE,
  dots: false,
  chamber: 'steel',
  front: buildFront({ nose: 'silver', band: 'body', bracket: 'bracket' }),
  marks: MARKS.filter(([name]) => name === 'marks'),
});

export async function writeRook(outputPath) {
  const { decal, ...surfaces } = await buildRookTextures();
  await writeModel(outputPath, 'rook', buildRookParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/rook.glb');
  await writeRook(output);
  const { size } = await stat(output);
  console.log(`models/rook.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
