// 기요틴 X-MOD2 의 표면 질감: 칠이 점점이 벗겨진 초록 플라스틱. 나머지는 기요틴과 같다
import { commonTextures, decals, plastic } from './guillotine-textures.mjs';

export async function buildGuillotineXmod2Textures() {
  const [common, shell, magazine, decal] = await Promise.all([
    commonTextures(), plastic([0.042, 0.108, 0.052], [0.014, 0.034, 0.02], 97, 0.85), plastic([0.04, 0.115, 0.044], [0.014, 0.04, 0.02], 98), decals('#b9cc22'),
  ]);
  return { ...common, shell, magazine, decal };
}
