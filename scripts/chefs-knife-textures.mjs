// 셰프스 나이프의 표면 질감: 잿빛으로 가라앉은 넓은 칼날, 검은 손잡이, 흰 띠
import { blood, cover, groundSteel } from './blade-tools.mjs';
import { coated } from './electric-baton-textures.mjs';
import { clamp, mix, smooth } from './texture-tools.mjs';

const buildBlade = ({ region, grind, edge }) => groundSteel(region, { width: 3072, seed: 15, tint: [0.12, 0.127, 0.12], rough: 0.42, scratches: 180 }, ({ px, py, cloud, scratch }, base) => {
  const fine = cloud(2, 3, 90);
  const far = edge(px) - py; // 날 끝에서 올라온 거리
  const ground = smooth(py - grind(px), -0.2, 0.2);
  // 넓은 날은 뒤꿈치가 어둡고 칼끝으로 갈수록 밝다
  let s = cover(base, ground * mix(0.25, 0.95, smooth(px, 190, 325)), { color: [0.46, 0.44, 0.43].map((c) => c * mix(0.88, 1.1, fine)), roughness: 0.32, metalness: 0.94 });
  const line = 1 - smooth(Math.abs(py - grind(px)) + 0.5 * (fine - 0.5), 0.2, 0.55);
  s = cover(s, 0.35 * line, { color: [0.5, 0.5, 0.48], roughness: 0.3, metalness: 0.95 });
  // 물때처럼 남은 얼룩
  const spots = smooth(cloud(12, 4, 12), 0.64, 0.74) * (1 - ground);
  s = cover(s, 0.12 * spots, { color: [0.24, 0.25, 0.235], roughness: 0.55, metalness: 0.8 });
  const nick = smooth(cloud(6, 3, 33), 0.66, 0.72) * (1 - smooth(Math.abs(py - grind(px) - 1), 0.4, 1.4));
  s = cover(s, 0.7 * nick, { color: [0.03, 0.03, 0.03], roughness: 0.6, metalness: 0.4 });
  const keen = 1 - smooth(far + 0.5 * (fine - 0.5), 0.6, 1.2);
  s = cover(s, clamp(0.85 * keen - 0.2 * scratch), { color: [0.66, 0.66, 0.64], roughness: 0.22, metalness: 0.97 });
  const wet = 0.35 * ground * smooth(px, 205, 240) * (1 - smooth(px, 285, 315)) * mix(0.5, 1, cloud(10, 3, 60));
  return cover(s, wet, blood(0.05 + 0.3 * fine));
});

export async function buildChefsKnifeTextures(layout) {
  const [blade, grip, bolster, band, steel] = await Promise.all([
    buildBlade(layout),
    coated({ tint: [0.028, 0.032, 0.032], rough: 0.5, metal: 0.05, grain: 0.12, wear: 0.15, seed: 11 }),
    coated({ tint: [0.034, 0.038, 0.038], rough: 0.4, metal: 0.6, grain: 0.06, wear: 0.2, seed: 23 }),
    coated({ tint: [0.66, 0.67, 0.66], rough: 0.3, metal: 0.15, grain: 0.03, wear: 0.1, seed: 31 }),
    coated({ tint: [0.36, 0.37, 0.36], rough: 0.3, metal: 0.92, grain: 0.04, wear: 0.5, seed: 37 }),
  ]);
  return { blade, grip, bolster, band, steel };
}
