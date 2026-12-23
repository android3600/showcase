// 위도우 메이커 모델 만들기: 아킬레스와 같은 모양에 청록색 칠과 흰 붓글씨. 아킬레스의 변형이다
// 모양을 고치려면 make-achilles.mjs 를, 질감을 고치려면 widow-maker-textures.mjs 를 바꾼 뒤 npm run make:widow-maker 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildAchillesParts, FRAME, GUARD, LABELS } from './make-achilles.mjs';
import { writeModel } from './model-tools.mjs';
import { buildWidowMakerTextures, WIDOW_DECALS } from './widow-maker-textures.mjs';

/** 제조사 이름과 주의 문구 대신 붓글씨가 있다 */
const labels = [
  ...LABELS.filter(([name]) => ['model', 'tag'].includes(name)),
  ['name', 0.4, 0.062, 212, 94, GUARD + 0.0012],
  ['initial', 0.062, 0.062, 66.4, 98, FRAME + 0.0232],
];

export const buildWidowMakerParts = () => buildAchillesParts({
  stock: 'teal', cover: 'teal', top: 'teal', frontTop: 'silver', namePlate: 'plate', bolts: 'dark', labels, sheet: WIDOW_DECALS,
});

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { decal, ...surfaces } = await buildWidowMakerTextures();
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/widow-maker.glb');
  await writeModel(output, 'widow-maker', buildWidowMakerParts(), surfaces, decal);
  const { size } = await stat(output);
  console.log(`models/widow-maker.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
