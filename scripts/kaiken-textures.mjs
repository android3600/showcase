// 카이켄과 네한의 표면 질감: 물결무늬가 선 칼날, 잿빛 끈, 검은 쇠, 때 묻은 놋쇠
import { blood, cover, groundSteel, lineThrough } from './blade-tools.mjs';
import { coated } from './electric-baton-textures.mjs';
import { clamp, mix, smooth } from './texture-tools.mjs';

/** 담금질로 생긴 물결무늬의 윗선 [화소 x, 화소 y] */
const TEMPER = [[236, 153.4], [246, 151.4], [255, 149.8], [262, 150.6], [269, 153.6], [277, 156], [288, 156.6], [297, 155.4], [305, 152.6], [312, 150.4], [318, 149.4], [325, 151], [332, 153.4], [340, 152.8], [347, 149], [355, 146.4], [364, 145.2], [374, 143], [384, 137.4], [392, 131], [410, 128]];
const temper = lineThrough(TEMPER);

const buildBlade = ({ region, ridge, edge }, { stain, seed }) => groundSteel(region, { width: 3072, seed, tint: [0.36, 0.365, 0.355], rough: 0.26, scratches: 40 }, ({ px, py, cloud, scratch }, base) => {
  const fine = cloud(2, 3, 90);
  const far = edge(px) - py; // 날 끝에서 올라온 거리
  // 접어 두드린 쇠에 남은 나뭇결
  const wood = smooth(cloud(5, 4, 20) + 0.35 * Math.sin(py * 2.4 + 5 * cloud(16, 3, 40)), 0.35, 1);
  let s = cover(base, 0.25 * wood, { color: [0.25, 0.255, 0.25], roughness: 0.34, metalness: 0.92 });
  // 능선 위쪽은 조금 어둡다
  const lower = smooth(py - ridge(px), -0.2, 0.2);
  s = cover(s, 0.4 * (1 - lower), { color: [0.17, 0.175, 0.17], roughness: 0.3, metalness: 0.92 });
  const wave = py - temper(px) + 2.2 * (cloud(4, 3, 70) - 0.5);
  const milky = lower * smooth(wave, -0.5, 0.9);
  s = cover(s, 0.75 * milky, { color: [0.68, 0.68, 0.66].map((c) => c * mix(0.92, 1.06, fine)), roughness: mix(0.3, 0.42, fine), metalness: 0.9 });
  s = cover(s, 0.35 * lower * Math.exp(-((wave / 0.5) ** 2)), { color: [0.8, 0.8, 0.79], roughness: 0.28, metalness: 0.95 });
  const keen = 1 - smooth(far, 0.5, 1);
  s = cover(s, clamp(0.7 * keen - 0.3 * scratch), { color: [0.8, 0.8, 0.78], roughness: 0.16, metalness: 0.98 });
  // 칼끝 쪽 등 아래에 남은 붉은 기
  const wet = stain * smooth(px, 338, 372) * (1 - smooth(px, 380, 392)) * (1 - lower) * mix(0.6, 1, cloud(9, 3, 60));
  return cover(s, 0.75 * wet, { ...blood(0.05), color: [0.2, 0.02, 0.028] });
});

/** 끈의 올: 손잡이를 가로지르는 가는 골 */
const threads = (u) => 0.78 + 0.22 * Math.cos(2 * Math.PI * 34 * u);

async function build(layout, look) {
  const [blade, wrap, black, iron, brass, steel] = await Promise.all([
    buildBlade(layout, look),
    coated({ tint: [0.068, 0.07, 0.07], rough: 0.78, metal: 0, grain: 0.25, wear: 0.04, seed: 11 }, threads),
    coated({ tint: [0.016, 0.017, 0.017], rough: 0.36, metal: 0.3, grain: 0.05, wear: 0.12, seed: 23 }),
    coated({ tint: [0.07, 0.072, 0.072], rough: 0.34, metal: 0.85, grain: 0.12, wear: 0.25, seed: 31 }),
    coated({ tint: [0.12, 0.095, 0.03], rough: 0.36, metal: 0.9, grain: 0.05, wear: 0.15, seed: 41 }),
    coated({ tint: [0.42, 0.42, 0.4], rough: 0.28, metal: 0.95, grain: 0.03, wear: 0.4, seed: 47 }),
  ]);
  return { blade, wrap, black, iron, brass, steel };
}

export const buildKaikenTextures = (layout) => build(layout, { stain: 1, seed: 3 });
