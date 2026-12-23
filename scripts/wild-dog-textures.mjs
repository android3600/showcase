// 와일드 도그의 표면 질감: 초록 칠과 오톨도톨한 검은 통, 선명한 노란 표식
import { worn } from './carnage-textures.mjs';
import { buildBase, marks } from './defender-textures.mjs';
import { matte } from './nue-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

/** 주물처럼 오톨도톨한 검은 쇠. 도드라진 곳이 닳아 밝다 */
async function cast(seed) {
  const size = 1024;
  const scratch = await scuffs(size, 70, seed);
  return bake(size, size, 1.6, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const bumps = layered(u * 120, v * 120, 2, 120, 120);
    const chip = Math.max(smooth(bumps + 0.35 * (cloud - 0.5), 0.72, 0.84) * 0.6, 0.5 * scratch(x, y));
    return {
      color: [0.036, 0.038, 0.04].map((c) => mix(c * (0.8 + 0.4 * cloud), 0.24, chip)),
      ao: 1, roughness: clamp(0.5 + 0.12 * (cloud - 0.5) + 0.08 * noise(u * 300, v * 300, 300, 300) - 0.1 * chip), metalness: 0.7, height: 1.1 * bumps,
    };
  });
}

export async function buildWildDogTextures() {
  const [base, olive, green, shell, leg, decal] = await Promise.all([
    buildBase(), matte([0.032, 0.035, 0.034], 0.35, 731),
    worn([0.045, 0.082, 0.042], [0.12, 0.13, 0.11], 732, { metalness: 0.2, rough: 0.45 }), cast(733),
    worn([0.095, 0.142, 0.088], [0.3, 0.31, 0.28], 734, { metalness: 0.25, rough: 0.42 }), marks('#e8b010', 0.96),
  ]);
  return { ...base, olive, green, shell, leg, decal };
}
