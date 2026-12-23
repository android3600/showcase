// 크라임 스토퍼의 표면 질감: 카파의 검회색 몸체에 붉은 덮개, 흰 불빛이 켜진 검은 등판
import { bodyTextures, commonTextures, decals, lightPanel } from './kappa-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

export async function buildCrimeStopperTextures() {
  const [common, body, red, copper, light, decal] = await Promise.all([
    commonTextures(), bodyTextures(), satin([0.44, 0.05, 0.045], 0.45, 0.36, 65), plainMetal([0.3, 0.19, 0.05], 0.36, 66),
    lightPanel({ tint: [0.03, 0.032, 0.033], lamp: [1, 0.98, 0.94], glow: 0.1, spread: 0.12 }), decals(),
  ]);
  return { ...common, ...body, red, copper, light, decal };
}
