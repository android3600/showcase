// 오’파이브의 표면 질감: 그을린 듯 검은 강철 몸통과 총열. 각인은 없다
import { commonTextures } from './grad-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

export async function buildOFiveTextures() {
  const [common, body, frame, barrel, scope] = await Promise.all([
    commonTextures(), satin([0.078, 0.084, 0.085], 0.75, 0.36, 52), matte([0.045, 0.048, 0.049], 0.45, 24), satin([0.05, 0.053, 0.055], 0.85, 0.32, 53),
    satin([0.06, 0.064, 0.066], 0.7, 0.36, 54),
  ]);
  return { ...common, body, frame, barrel, scope };
}
