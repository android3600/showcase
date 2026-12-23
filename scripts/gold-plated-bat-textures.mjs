// 금도금 야구 방망이의 표면 질감: 잔 긁힘이 난 매끈한 금과 조금 어두운 금빛 볼트
import { batScratches, createSpots, HEIGHT, WIDTH } from './baseball-bat-textures.mjs';
import { boltMetal } from './baseball-bat-xmod2-textures.mjs';
import { bake, clamp, layered, mix, smooth } from './texture-tools.mjs';

async function plating(batAt) {
  const spotAt = createSpots(batAt);
  const scratch = await batScratches(150, 41, 0.6);
  return bake(WIDTH, HEIGHT, 0.7, (x, y) => {
    const { px, v } = spotAt(x, y);
    const cloud = (f, octaves, shift) => layered((px / 70) * f + shift, v * f + shift, octaves, 0, f);
    const blotch = cloud(4, 4, 10);
    const fine = cloud(24, 3, 60);
    const smudge = smooth(0.7 * blotch + 0.3 * fine, 0.5, 0.68);
    const line = scratch(x, y);
    return {
      color: [0.6, 0.4, 0.135].map((c, i) => mix(c * (0.86 + 0.2 * blotch - 0.12 * smudge), [0.86, 0.68, 0.36][i], 0.35 * line)),
      ao: 1,
      roughness: clamp(0.25 + 0.14 * smudge + 0.08 * (fine - 0.5) + 0.14 * line),
      metalness: 1,
      height: 0.25 * blotch - 0.5 * line,
    };
  });
}

export async function buildGoldPlatedBatTextures(batAt) {
  const [body, bolt] = await Promise.all([
    plating(batAt),
    boltMetal({ tint: [0.5, 0.36, 0.15], worn: [0.85, 0.68, 0.38], rough: 0.32, seed: 37 }),
  ]);
  return { body, bolt };
}
