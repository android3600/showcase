// 네한 모델 만들기: 나무위키가 카이켄과 같은 그림을 쓰므로 모양과 색이 카이켄과 같다. models/nehan.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:nehan 로 다시 뽑는다.
import { buildKaikenTextures } from './kaiken-textures.mjs';
import { runDirectly } from './knife-tools.mjs';
import { buildKaikenParts, LAYOUT } from './make-kaiken.mjs';
import { writeModel } from './model-tools.mjs';

export async function writeNehan(outputPath) {
  await writeModel(outputPath, 'nehan', buildKaikenParts(), await buildKaikenTextures(LAYOUT));
}

await runDirectly(import.meta.url, 'nehan', writeNehan);
