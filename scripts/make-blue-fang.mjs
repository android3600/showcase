// 블루 팽 모델 만들기: 뉴로톡신 나이프와 같은 몸체에 청록 뼈대와 검은 날을 입혀 models/blue-fang.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:blue-fang 로 다시 뽑는다.
import { runDirectly } from './knife-tools.mjs';
import { buildNeurotoxinParts, LAYOUT } from './make-neurotoxin-knife.mjs';
import { writeModel } from './model-tools.mjs';
import { buildBlueFangTextures } from './neurotoxin-textures.mjs';

export async function writeBlueFang(outputPath) {
  const { decals, ...surfaces } = await buildBlueFangTextures(LAYOUT);
  await writeModel(outputPath, 'blue-fang', buildNeurotoxinParts(), surfaces, decals);
}

await runDirectly(import.meta.url, 'blue-fang', writeBlueFang);
