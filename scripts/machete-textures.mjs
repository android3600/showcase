// 마체테의 표면 질감: 칼끝으로 갈수록 밝은 쇠와 핏자국이 남은 날, 잿빛 칠을 한 보호대와 손잡이
import { blood, cover, groundSteel } from './blade-tools.mjs';
import { coated } from './electric-baton-textures.mjs';
import { clamp, mix, smooth } from './texture-tools.mjs';

/** @param {{ region: object, grind: (px: number) => number, edge: (px: number) => number }} layout 갈기 시작한 선과 날 끝선 (화소) */
const buildBlade = ({ region, grind, edge }) => groundSteel(region, { width: 3072, seed: 17, tint: [0.36, 0.37, 0.355], rough: 0.36, scratches: 260 }, ({ px, py, cloud, scratch }, base) => {
  const fine = cloud(2.2, 3, 90);
  const far = edge(px) - py; // 날 끝에서 올라온 거리
  // 손잡이 쪽은 검은 막이 남아 있고, 칼끝으로 갈수록 벗겨져 밝다
  const coat = (1 - smooth(px + 40 * (cloud(18, 3) - 0.5), 150, 250)) * (py < grind(px) ? 1 : 0.55);
  let s = cover(base, clamp(0.8 * coat - 0.4 * scratch), { color: [0.05, 0.057, 0.053], roughness: 0.5, metalness: 0.7 });
  // 날을 세운 자리는 거칠게 반짝인다
  const honed = 1 - smooth(far + 1.2 * (fine - 0.5), 1.2, 2.2);
  s = cover(s, 0.75 * honed, { color: [0.6, 0.6, 0.57], roughness: 0.28, metalness: 0.95 });
  // 이가 빠지고 때가 낀 날 끝
  const grime = (1 - smooth(far, 0.2, 1.4)) * smooth(cloud(5, 3, 30), 0.4, 0.62) * (1 - smooth(px, 190, 240));
  s = cover(s, 0.8 * grime, { color: [0.03, 0.026, 0.024], roughness: 0.6, metalness: 0.4 });
  // 날 가운데에 밴 피. 창의 윗변에도 한 줄 묻었다
  const span = smooth(px, 168, 205) * (1 - smooth(px, 262, 296));
  const stain = span * (1 - smooth(far + 3 * (cloud(6, 3, 60) - 0.5) + 0.8 * (fine - 0.5), 1.4, 2.4));
  const line = smooth(px, 190, 196) * (1 - smooth(px, 272, 284)) * smooth(py, 78.2, 78.9) * (1 - smooth(py, 79.9, 80.6)) * mix(0.6, 1, fine);
  const wet = clamp(Math.max(stain, line));
  return cover(s, 0.92 * wet, { ...blood(0.25 + 0.6 * cloud(4, 2, 12)), color: [0.13, 0.006, 0.014].map((c) => c * mix(0.6, 1.2, fine)) });
});

export async function buildMacheteTextures(layout) {
  const [blade, frame, grip, steel, black] = await Promise.all([
    buildBlade(layout),
    coated({ tint: [0.05, 0.057, 0.053], rough: 0.5, metal: 0.45, grain: 0.14, wear: 0.22, seed: 13 }),
    coated({ tint: [0.03, 0.035, 0.033], rough: 0.62, metal: 0.1, grain: 0.3, wear: 0.12, seed: 23 }),
    coated({ tint: [0.24, 0.25, 0.24], rough: 0.36, metal: 0.9, grain: 0.05, wear: 0.6, seed: 37 }),
    coated({ tint: [0.012, 0.013, 0.013], rough: 0.6, metal: 0.2, grain: 0.1, wear: 0.1, seed: 41 }),
  ]);
  return { blade, frame, grip, steel, black };
}
