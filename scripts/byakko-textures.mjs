// 뱍코의 표면 질감: 검게 윤나는 칼날, 잿빛 옻칠 손잡이, 때가 앉은 금빛 덧쇠
import { cover } from './blade-tools.mjs';
import { katanaSteel } from './katana-tools.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, scuffs, smooth } from './texture-tools.mjs';

/** 오래 써서 군데군데 어두워진 금 */
async function agedGold() {
  const size = 768;
  const scratch = await scuffs(size, 60, 103);
  return bake(size, size, 1.1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 10, v * 10, 4, 10, 10);
    const grime = smooth(layered(u * 24 + 5, v * 24, 3, 24, 24), 0.52, 0.74);
    const s = scratch(x, y);
    return {
      color: [0.47, 0.3, 0.075].map((c, i) => c * (0.72 + 0.45 * cloud) * (1 - 0.6 * grime) + [0.06, 0.05, 0.02][i] * s),
      ao: 1, roughness: clamp(0.36 + 0.25 * grime + 0.12 * (cloud - 0.5)), metalness: 0.95, height: 0.3 * cloud - 0.4 * grime - 0.2 * s,
    };
  });
}

/** 날을 뺀 나머지를 더 짙고 매끈하게 한다 */
const temper = (s, { far }) => cover(s, 0.5 * smooth(far, 1.4, 2), { color: [0.012, 0.013, 0.014], roughness: 0.22, metalness: 0.8 });

export async function buildByakkoTextures({ lines, region }) {
  const [blade, grip, black, gold] = await Promise.all([
    katanaSteel(lines, region, { tint: [0.034, 0.037, 0.037], rough: 0.24, metal: 0.85, seed: 63, scratches: 40, calm: 0.5, keen: [0.24, 0.245, 0.245], hone: 0.6, temper }),
    satin([0.062, 0.063, 0.066], 0.25, 0.4, 101), satin([0.01, 0.01, 0.011], 0.4, 0.36, 102), agedGold(),
  ]);
  return { blade, grip, black, gold };
}
