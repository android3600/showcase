// 헤드헌터 모델 만들기: 펑크 나이프와 같은 몸체에 주황 칼날과 자주 손잡이를 입혀 models/headhunter.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:headhunter 로 다시 뽑는다.
import { runDirectly } from './knife-tools.mjs';
import { buildPunkKnifeParts, LAYOUT } from './make-punk-knife.mjs';
import { writeModel } from './model-tools.mjs';
import { buildHeadhunterTextures } from './punk-knife-textures.mjs';

export async function writeHeadhunter(outputPath) {
  const { decals, ...surfaces } = await buildHeadhunterTextures(LAYOUT);
  await writeModel(outputPath, 'headhunter', buildPunkKnifeParts(), surfaces, decals);
}

await runDirectly(import.meta.url, 'headhunter', writeHeadhunter);
