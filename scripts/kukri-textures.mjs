// 쿠크리의 표면 질감: 곱게 간 밝은 쇠 칼날과 손때로 번들거리는 검은 고무 손잡이
import { cover, groundSteel } from './blade-tools.mjs';
import { coated } from './electric-baton-textures.mjs';
import { clamp, mix, smooth } from './texture-tools.mjs';

/** @param {{ region: object, swedge: Function, grind: Function, edge: Function }} layout 깎은 선과 날 끝선 (화소) */
const buildBlade = ({ region, swedge, grind, edge }) => groundSteel(region, { width: 3072, seed: 5, tint: [0.43, 0.43, 0.415], rough: 0.33, scratches: 110 }, ({ px, py, cloud, scratch }, base) => {
  const fine = cloud(2, 3, 90);
  const far = edge(px) - py; // 날 끝에서 올라온 거리
  const [honed, swedged] = [smooth(py - grind(px), -0.15, 0.15), 1 - smooth(py - swedge(px), -0.15, 0.15)];
  // 날 쪽은 조금 붉은 기가 돌고 더 곱다
  let s = cover(base, 0.45 * honed, { color: [0.6, 0.555, 0.535], roughness: 0.27, metalness: 0.95 });
  s = cover(s, 0.6 * swedged * smooth(px, 212, 216), { color: [0.62, 0.66, 0.63], roughness: 0.26, metalness: 0.95 });
  // 넓은 면에 남은 흐린 얼룩
  const haze = smooth(cloud(30, 4, 12), 0.5, 0.72) * (1 - 0.6 * honed);
  s = cover(s, clamp(0.4 * haze - 0.3 * scratch), { color: [0.25, 0.25, 0.235], roughness: 0.46, metalness: 0.85 });
  // 숫돌로 세운 가는 날
  const keen = 1 - smooth(far + 0.5 * (fine - 0.5), 0.6, 1.1);
  return cover(s, 0.8 * keen * smooth(px, 127, 131), { color: [0.72, 0.72, 0.7].map((c) => c * mix(0.8, 1.1, fine)), roughness: 0.2, metalness: 0.97 });
});

export async function buildKukriTextures(layout) {
  const [blade, grip] = await Promise.all([
    buildBlade(layout),
    coated({ tint: [0.025, 0.026, 0.026], rough: 0.46, metal: 0.03, grain: 0.12, wear: 0.06, seed: 11 }),
  ]);
  return { blade, grip };
}
