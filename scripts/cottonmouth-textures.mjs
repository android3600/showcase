// 코튼마우스의 표면 질감: 손때 묻은 나무, 잿빛 배터리, 붉은 관과 고무손
import { coated } from './electric-baton-textures.mjs';
import { bake, clamp, layered, mix, noise, smooth } from './texture-tools.mjs';

/**
 * 껍질을 벗겨 말린 나무. 결은 가로로 흐르고 양쪽으로 이음매가 없다
 * @param {{ along: number, around: number, seed: number }} look 가로와 세로로 무늬가 되풀이되는 수
 */
function wood(width, height, { along, around, seed }) {
  return bake(width, height, 1.5, (x, y) => {
    const [u, v] = [(x + 0.5) / width, (y + 0.5) / height];
    const cloud = (f, octaves, shift = 0) => layered(u * along * f + seed + shift, v * around * f + shift, octaves, along * f, around * f);
    const blotch = cloud(2, 4, 10);
    const warp = v + (0.05 * (cloud(1, 3, 30) - 0.5)) / around;
    const line = layered(u * along + seed, warp * around * 14, 3, along, around * 14);
    const fiber = noise(u * along * 6, v * around * 70, along * 6, around * 70);
    const crack = smooth(layered(u * along + 9, warp * around * 9, 2, along, around * 9), 0.74, 0.8);
    const stain = smooth(cloud(1, 4, 60), 0.5, 0.72);
    const rosy = smooth(cloud(1, 3, 90), 0.55, 0.72);
    const tone = 0.66 + 0.45 * line + 0.18 * (fiber - 0.5) + 0.3 * (blotch - 0.5);
    return {
      color: [0.43, 0.305, 0.135].map((c, i) => mix(mix(c, [0.4, 0.2, 0.1][i], 0.45 * rosy), [0.17, 0.095, 0.04][i], 0.55 * stain) * tone * (1 - 0.7 * crack)),
      ao: 1,
      roughness: clamp(0.62 + 0.2 * (line - 0.5) + 0.15 * (blotch - 0.5)),
      metalness: 0,
      height: 0.4 * line + 0.2 * fiber + 0.25 * blotch - 0.9 * crack,
    };
  });
}

/** 핏기가 비치는 말랑한 고무. 어두운 얼룩과 하얗게 닳은 자리가 있다 */
function rubberSkin(size, { pale, deep, seed }) {
  return bake(size, size, 1.1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = (f, octaves, shift = 0) => layered(u * f + seed + shift, v * f + shift, octaves, f, f);
    const blotch = smooth(cloud(5, 4, 10), 0.3, 0.7);
    const vein = smooth(1 - Math.abs(cloud(7, 3, 40) - 0.5) * 9, 0, 1);
    const worn = smooth(cloud(12, 3, 70), 0.6, 0.72);
    const grain = noise(u * 160, v * 160, 160, 160);
    return {
      color: pale.map((c, i) => mix(mix(deep[i], c, blotch), [0.62, 0.42, 0.4][i], 0.3 * worn) * (1 - 0.25 * vein)),
      ao: 1,
      roughness: clamp(0.36 + 0.2 * (1 - blotch) + 0.1 * (grain - 0.5)),
      metalness: 0,
      height: 0.3 * blotch + 0.35 * vein + 0.08 * grain,
    };
  });
}

export async function buildCottonmouthTextures() {
  const [pole, grain, casing, black, steel, ceramic, violet, copper, hose, flesh] = await Promise.all([
    wood(3072, 256, { along: 12, around: 1, seed: 7 }),
    wood(768, 768, { along: 2, around: 2, seed: 23 }),
    coated({ tint: [0.098, 0.115, 0.098], rough: 0.58, metal: 0.35, grain: 0.2, wear: 0.9, seed: 19 }),
    coated({ tint: [0.018, 0.019, 0.02], rough: 0.55, metal: 0.05, grain: 0.2, wear: 0.3, seed: 31 }),
    coated({ tint: [0.3, 0.31, 0.31], rough: 0.44, metal: 0.8, grain: 0.05, wear: 0.6, seed: 43 }),
    coated({ tint: [0.6, 0.59, 0.56], rough: 0.42, metal: 0.05, grain: 0.05, wear: 0.3, seed: 53 }),
    coated({ tint: [0.034, 0.024, 0.075], rough: 0.36, metal: 0.6, grain: 0.06, wear: 0.7, seed: 61 }),
    coated({ tint: [0.5, 0.29, 0.12], rough: 0.34, metal: 0.9, grain: 0.02, wear: 0.1, seed: 71 }),
    rubberSkin(512, { pale: [0.115, 0.018, 0.022], deep: [0.035, 0.007, 0.01], seed: 5 }),
    rubberSkin(512, { pale: [0.4, 0.13, 0.135], deep: [0.15, 0.02, 0.028], seed: 17 }),
  ]);
  return { pole, wood: grain, casing, black, steel, ceramic, violet, copper, hose, flesh };
}
