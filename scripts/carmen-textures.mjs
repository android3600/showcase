// 카르멘의 표면 질감: 벗겨진 연두색 칠, 검은 탄창과 손받침, 갈색 가죽끈
import { paint } from './grit-textures.mjs';
import { matte } from './nue-textures.mjs';
import { alloy } from './umbra-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

export async function buildCarmenTextures() {
  const [coat, gloss, magazine, guard, leather, dark, bright] = await Promise.all([
    paint([0.3, 0.56, 0.012], 151),
    paint([0.46, 0.76, 0.03], 152),
    alloy([0.04, 0.046, 0.05], { rough: 0.44, grime: 0.3, bare: 0.08, seed: 153 }),
    matte([0.045, 0.045, 0.048], 0.2, 154),
    matte([0.085, 0.034, 0.018], 0, 155),
    matte([0.016, 0.017, 0.019], 0.4, 156),
    plainMetal([0.62, 0.64, 0.64], 0.26, 157),
  ]);
  return { paint: coat, gloss, magazine, guard, leather, dark, bright };
}
