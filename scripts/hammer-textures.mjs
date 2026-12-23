// 동무의 망치의 표면 질감: 붉은 쇠, 붉은색과 황토색이 얼룩진 칠, 여섯모 물결 손잡이
import { bakelite, common, wornMetal } from './burya-textures.mjs';
import { matte } from './nue-textures.mjs';
import { bake, clamp, layered, mix, scuffs, smooth } from './texture-tools.mjs';

/** 여섯모 물결 무늬: 여섯모 칸마다 안으로 겹쳐 드는 줄 */
function hexWaves(u, v) {
  const [columns, rows] = [6, 4];
  let best = 9;
  for (const [ox, oy] of [[0, 0], [0.5, 0.5]]) {
    const dx = Math.abs(((((u * columns + ox) % 1) + 1) % 1) - 0.5);
    const dy = Math.abs(((((v * rows + oy) % 1) + 1) % 1) - 0.5) * 1.5;
    best = Math.min(best, Math.max(dx * 2, dx + dy));
  }
  return smooth(Math.sin(best * 40), 0.35, 0.9) * smooth(best, 0.12, 0.3);
}

/** 붉은색과 황토색 칠이 얼룩으로 남은 쇠. amount 가 클수록 칠이 많이 남는다 */
async function patchyPaint(amount, seed) {
  const size = 1024;
  const scratch = await scuffs(size, 90, seed);
  const patch = (u, v, shift, limit) => smooth(layered(u * 9 + shift, v * 9 + shift * 2, 4, 9, 9), limit - 0.03, limit + 0.12);
  return bake(size, size, 1.4, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 6, v * 6, 4, 6, 6);
    const layers = [
      [[0.15, 0.014, 0.018], patch(u, v, 1, 0.66 - amount)],
      [[0.17, 0.065, 0.012], patch(u, v, 4, 0.7 - amount)],
      [[0.055, 0.085, 0.08], patch(u, v, 6, 0.72 - amount)],
    ];
    const s = scratch(x, y);
    let color = [0.15, 0.142, 0.135];
    let cover = 0;
    for (const [tint, alpha] of layers) {
      color = color.map((c, i) => mix(c, tint[i], alpha * 0.8));
      cover = Math.max(cover, alpha);
    }
    return {
      color: color.map((c) => c * (0.7 + 0.6 * cloud) + 0.06 * s),
      ao: 1,
      roughness: clamp(mix(0.36, 0.52, cover) + 0.2 * (cloud - 0.5)),
      metalness: mix(0.85, 0.2, cover),
      height: 0.1 * cover - 0.4 * s,
    };
  });
}

export async function buildHammerTextures() {
  const [grip, shell, body, drum, cover, frame, guard, rest] = await Promise.all([
    bakelite([0.105, 0.036, 0.03], hexWaves), patchyPaint(0.12, 134), wornMetal([0.42, 0.135, 0.1], 135), wornMetal([0.34, 0.115, 0.1], 136, 0.8),
    patchyPaint(0.03, 137), matte([0.085, 0.032, 0.03], 0.6, 138), matte([0.05, 0.048, 0.048], 0.65, 139), common(),
  ]);
  return { grip, shell, body, drum, cover, frame, guard, ...rest };
}
