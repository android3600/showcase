// 움브라의 표면 질감: 때 묻은 싸구려 합금, 은빛 덮개, 녹슨 듯 붉은 앞판
import { matte } from './nue-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/**
 * 저급 합금: 결이 고르지 않고, 군데군데 때가 끼고 긁혀 맨 쇠가 드러난다
 * @param {number[]} tint 바탕색
 * @param {{ rough: number, grime: number, bare: number, seed: number }} look rough 거칠기, grime 때의 양(0~1), bare 긁힌 곳의 밝기
 */
export async function alloy(tint, { rough, grime, bare, seed }) {
  const size = 1024;
  const scratch = await scuffs(size, 90, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 4 + seed, v * 4, 4, 4, 4);
    const brushed = layered(u * 5, v * 150, 2, 5, 150);
    const dirt = grime * smooth(layered(u * 6, v * 6 + seed, 5, 6, 6), 0.42, 0.82);
    const grain = noise(u * 256, v * 256, 256, 256);
    const s = scratch(x, y);
    return {
      color: tint.map((c, i) => mix(c * (0.8 + 0.26 * cloud + 0.14 * brushed), [0.03, 0.027, 0.022][i], dirt) + bare * s),
      ao: 1,
      roughness: clamp(rough + 0.18 * (cloud - 0.5) + 0.05 * grain + 0.22 * dirt - 0.06 * s),
      metalness: mix(0.85, 0.4, dirt),
      height: 0.08 * grain + 0.05 * brushed - 0.3 * s,
    };
  });
}

export async function buildUmbraTextures() {
  const [frame, body, cover, front, magazine, dark, bright, barrel] = await Promise.all([
    alloy([0.075, 0.08, 0.078], { rough: 0.4, grime: 0.5, bare: 0.1, seed: 121 }),
    alloy([0.105, 0.107, 0.112], { rough: 0.38, grime: 0.45, bare: 0.12, seed: 122 }),
    alloy([0.68, 0.68, 0.69], { rough: 0.3, grime: 0.42, bare: 0.12, seed: 123 }),
    alloy([0.115, 0.08, 0.074], { rough: 0.46, grime: 0.6, bare: 0.08, seed: 124 }),
    alloy([0.05, 0.062, 0.062], { rough: 0.44, grime: 0.35, bare: 0.08, seed: 125 }),
    matte([0.016, 0.017, 0.019], 0.4, 126),
    plainMetal([0.66, 0.66, 0.67], 0.24, 127),
    plainMetal([0.2, 0.2, 0.21], 0.27, 128),
  ]);
  return { frame, body, cover, front, magazine, dark, bright, barrel };
}
