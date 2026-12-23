// 야구 방망이 XMOD2 의 표면 질감: 볼트 자리가 눌린 나무와 푸른빛이 도는 검은 볼트
import { wood } from './baseball-bat-textures.mjs';
import { bake, clamp, layered, mix, scuffs, smooth } from './texture-tools.mjs';

/**
 * 볼트에 쓰는 이음매 없는 쇠
 * @param {{ tint: number[], worn: number[], rough: number, seed: number }} look worn 은 닳아 드러난 색
 */
export async function boltMetal({ tint, worn, rough, seed }) {
  const size = 512;
  const scratch = await scuffs(size, 60, seed);
  return bake(size, size, 1.2, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = (f, octaves, shift) => layered(u * f + seed + shift, v * f + shift, octaves, f, f);
    const blotch = cloud(6, 4, 10);
    const bare = clamp(smooth(cloud(17, 3, 50), 0.58, 0.72) + 0.6 * scratch(x, y));
    return {
      color: tint.map((c, i) => mix(c * (0.7 + 0.6 * blotch), worn[i], 0.5 * bare)),
      ao: 1,
      roughness: clamp(rough + 0.25 * (blotch - 0.5) - 0.08 * bare),
      metalness: 0.9,
      height: 0.4 * blotch - 0.4 * scratch(x, y),
    };
  });
}

/** @param {{ px: number, angle: number, nut: number, washer?: number }[]} bolts */
export async function buildBatXmod2Textures(batAt, bolts) {
  const holes = bolts.map(({ px, angle, nut, washer = 0 }) => ({ px, angle, radius: Math.max(nut, washer) }));
  const [body, bolt] = await Promise.all([
    wood(batAt, holes),
    boltMetal({ tint: [0.05, 0.05, 0.066], worn: [0.3, 0.3, 0.33], rough: 0.4, seed: 23 }),
  ]);
  return { body, bolt };
}
