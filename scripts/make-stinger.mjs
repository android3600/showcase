// 스팅어 모델 만들기: 나이프와 같은 몸체에 밧줄처럼 비스듬한 홈을 새긴 손잡이를 models/stinger.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:stinger 로 다시 뽑는다.
import { runDirectly } from './knife-tools.mjs';
import { buildStingerTextures } from './knife-textures.mjs';
import { buildKnifeParts, LAYOUT } from './make-knife.mjs';
import { writeModel } from './model-tools.mjs';

export async function writeStinger(outputPath) {
  await writeModel(outputPath, 'stinger', buildKnifeParts(), await buildStingerTextures(LAYOUT));
}

await runDirectly(import.meta.url, 'stinger', writeStinger);
