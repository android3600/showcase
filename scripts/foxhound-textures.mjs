// 폭스하운드의 표면 질감: 검은 바탕과, 자리마다 색을 곱해 붉게 물들이는 밝은 칠
import { buildNekomataTextures, decals } from './nekomata-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

export async function buildFoxhoundTextures() {
  const { cell, magazine, pad, shell, body, ...base } = await buildNekomataTextures();
  const [spray, gloss, scope, eyepiece, box, red, decal] = await Promise.all([
    matte([0.8, 0.8, 0.8], 0.25, 441), satin([0.8, 0.8, 0.8], 0.55, 0.32, 442), matte([0.05, 0.05, 0.043], 0.3, 443),
    satin([0.2, 0.24, 0.23], 0.85, 0.32, 444), matte([0.058, 0.063, 0.057], 0.25, 445), satin([0.5, 0.03, 0.035], 0.4, 0.34, 446),
    decals('FOXHOUND', 1.36),
  ]);
  return { ...base, spray, gloss, scope, eyepiece, box, red, decal };
}
