// 포자르 X-MOD2 의 표면 질감: 포자르와 같고 이름 각인과 놋쇠빛 핀만 다르다
import { commonTextures, decals } from './pozhar-textures.mjs';
import { satin } from './tamayura-textures.mjs';

export async function buildPozharXmod2Textures() {
  const [common, brass, decal] = await Promise.all([commonTextures(), satin([0.42, 0.27, 0.1], 0.95, 0.3, 631), decals({ model: 'X-MOD2' })]);
  return { ...common, brass, decal };
}
