// 오더의 표면 질감: 검붉은 나무 개머리판, 놋쇠 기관부와 총열, 구릿빛 걸쇠
import { buildSataraTextures, decals } from './satara-textures.mjs';
import { lacquered } from './sovereign-textures.mjs';
import { satin } from './tamayura-textures.mjs';

export async function buildOrderTextures() {
  const { stock, cap, panel, pocket, receiver, red, 'wire-blue': blue, 'wire-warm': warm, ...base } = await buildSataraTextures();
  const [wood, grip, band, brass, barrel, shroud, guard, copper, gray, decal] = await Promise.all([
    lacquered([0.016, 0.0095, 0.007], [0.064, 0.036, 0.024]), lacquered([0.01, 0.0055, 0.005], [0.036, 0.017, 0.013]), satin([0.1, 0.11, 0.108], 0.65, 0.36, 661),
    satin([0.42, 0.29, 0.085], 0.9, 0.32, 662), satin([0.52, 0.34, 0.17], 1, 0.22, 663), satin([0.095, 0.057, 0.028], 0.85, 0.32, 664),
    satin([0.12, 0.1, 0.07], 0.8, 0.36, 665), satin([0.62, 0.28, 0.12], 0.9, 0.3, 666), satin([0.09, 0.095, 0.1], 0.1, 0.42, 667), decals('ORDER', '#d9c08a'),
  ]);
  return { ...base, wood, grip, band, brass, barrel, shroud, guard, copper, 'wire-gray': gray, decal };
}
