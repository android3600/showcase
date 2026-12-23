// 알라바이의 표면 질감: 주황 칠, 보랏빛 도는 검은 조준 장치, 윤이 나는 검은 탄창. 나머지는 포자르와 같다
import { paint } from './grit-textures.mjs';
import { matte } from './nue-textures.mjs';
import { commonTextures, decals } from './pozhar-textures.mjs';
import { satin } from './tamayura-textures.mjs';

export async function buildAlabaiTextures() {
  const [common, orange, sight, magazine, fore, lens, decal] = await Promise.all([
    commonTextures(), paint([0.48, 0.085, 0.018], 621), matte([0.058, 0.046, 0.052], 0.35, 622), satin([0.014, 0.016, 0.016], 0.3, 0.26, 623),
    matte([0.062, 0.066, 0.065], 0.35, 624), satin([0.05, 0.02, 0.016], 0.5, 0.1, 625), decals({ model: 'ALABAI', ink: '#f3e3d2' }),
  ]);
  return { ...common, orange, sight, magazine, fore, lens, decal };
}
