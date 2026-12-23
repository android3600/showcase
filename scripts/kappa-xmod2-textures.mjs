// 카파 X-MOD2 의 표면 질감: 밝은 회색 몸체, 주황색 등판과 방아쇠, 새까만 총구 덮개
import { commonTextures, decals, lightPanel } from './kappa-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

const ORANGE = [0.62, 0.1, 0.022];

export async function buildKappaXmod2Textures() {
  const [common, body, shell, black, glass, orange, light, decal] = await Promise.all([
    commonTextures(), matte([0.085, 0.087, 0.09], 0.5, 55), satin([0.15, 0.158, 0.158], 0.65, 0.42, 56),
    matte([0.012, 0.012, 0.013], 0.4, 57), plainMetal([0.12, 0.04, 0.02], 0.08, 58), matte(ORANGE, 0.05, 59),
    lightPanel({ tint: ORANGE, lamp: [0.9, 0.36, 0.14], glow: 0.16, spread: 0.12 }), decals({ shine: '#a9b0ae' }),
  ]);
  return { ...common, body, shell, black, glass, orange, light, decal };
}
