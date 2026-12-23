// 아킬레스 X-MOD2 의 표면 질감: 결을 낸 금빛 개머리판, 구릿빛 띠, 갈색이 도는 뼈대. 나머지는 아킬레스와 같다
import { commonTextures, decals } from './achilles-textures.mjs';
import { sandRubber } from './metel-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

export async function buildAchillesXmod2Textures() {
  const [common, gold, paleGold, bronze, black, rack, frame, guard, grip, plate, decal] = await Promise.all([
    commonTextures(), satin([0.3, 0.185, 0.055], 0.95, 0.34, 91), satin([0.6, 0.5, 0.28], 0.95, 0.32, 92), satin([0.24, 0.165, 0.09], 0.9, 0.36, 93),
    satin([0.026, 0.017, 0.013], 0.6, 0.32, 94), satin([0.034, 0.014, 0.013], 0.6, 0.36, 95), matte([0.085, 0.078, 0.07], 0.35, 96),
    matte([0.095, 0.089, 0.084], 0.35, 97), sandRubber([0.074, 0.072, 0.064]), matte([0.2, 0.195, 0.185], 0.7, 98), decals({ ink: '#1c1b1a' }),
  ]);
  return { ...common, gold, paleGold, bronze, black, rack, frame, guard, grip, plate, decal };
}
