// 데스 앤 택스의 표면 질감: 붓으로 칠한 듯한 보라 줄무늬와 자줏빛 몸체. 나머지는 누에와 같다
import { decals, matte, pebbles, silver } from './nue-textures.mjs';
import { bake, clamp, layered, mix, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/**
 * 비스듬한 줄무늬를 칠한 금속
 * @param {{ base: number[], stripe: number[], metalness: number, roughness: number, seed: number, count?: number }} options
 *   base 는 바탕색, stripe 는 줄의 색, count 는 가로로 반복하는 수
 */
async function striped({ base, stripe, metalness, roughness, seed, count = 6 }) {
  const size = 1024;
  const scratch = await scuffs(size, 60, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const bend = layered(u * 4 + seed, v * 4, 3, 4, 4) - 0.5;
    const bristle = layered(u * 40, v * 40, 2, 40, 40) - 0.5;
    // 세로로는 3번 반복하는 빗줄. 굵기는 자리마다 다르다
    const wave = Math.sin(2 * Math.PI * (u * count + v * 3 + 0.9 * bend));
    const width = 0.5 * (layered(u * 3, v * 3 + seed, 2, 3, 3) - 0.5);
    const painted = smooth(wave + width + 0.35 * bristle, -0.1, 0.12);
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const s = scratch(x, y);
    const tone = 0.85 + 0.3 * cloud;
    return {
      color: base.map((c, i) => mix(c, stripe[i], painted) * tone + 0.12 * s),
      ao: 1,
      roughness: clamp(roughness + 0.14 * (cloud - 0.5) + 0.05 * painted),
      metalness,
      height: 0.25 * painted - 0.4 * s,
    };
  });
}

export async function buildTaxesTextures() {
  const [paint, stripes, frame, shell, bright, grip, dark, rail, decal] = await Promise.all([
    striped({ base: [0.085, 0.05, 0.31], stripe: [0.125, 0.026, 0.16], metalness: 0.45, roughness: 0.42, seed: 7 }),
    striped({ base: [0.7, 0.63, 0.82], stripe: [0.2, 0.1, 0.5], metalness: 0.85, roughness: 0.32, seed: 13, count: 4 }),
    matte([0.19, 0.018, 0.19], 0.8, 21), matte([0.115, 0.122, 0.13], 0.5, 18), silver(), pebbles(1.6),
    plainMetal([0.05, 0.05, 0.055], 0.42, 6), plainMetal([0.1, 0.025, 0.2], 0.38, 9), decals('#d9c2f2'),
  ]);
  return { paint, stripes, frame, shell, silver: bright, grip, dark, rail, decal };
}
