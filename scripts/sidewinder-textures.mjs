// 사이드와인더의 표면 질감: 코퍼헤드의 검은 몸체에 은빛 조준 장치, 올리브 잿빛 탄창, 모래색 이름표
import { commonTextures, decals } from './copperhead-textures.mjs';
import { satin } from './tamayura-textures.mjs';

export async function buildSidewinderTextures() {
  const [common, silver, magazine, glass, lamp, decal] = await Promise.all([
    commonTextures(), satin([0.42, 0.43, 0.43], 0.9, 0.3, 521), satin([0.085, 0.09, 0.078], 0.35, 0.45, 522), satin([0.02, 0.028, 0.045], 0.6, 0.12, 523),
    satin([0.5, 0.03, 0.03], 0.1, 0.35, 524), decals({ name: 'D5 SIDEWINDER', plate: '#c0a184', text: '#3a2f27' }),
  ]);
  return { ...common, silver, magazine, glass, lamp, decal };
}
