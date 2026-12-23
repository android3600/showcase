// 그윈블리드의 표면 질감: 붉은 네온이 비치는 검은 거울 칼날, 거친 쇠 날밑, 가죽을 감은 자루
import { cover, groundSteel } from './blade-tools.mjs';
import { coated } from './electric-baton-textures.mjs';
import { clamp, mix, smooth } from './texture-tools.mjs';

/** 아랫날에 비친 네온 빛 [가운데 x, 퍼진 폭, 색] */
const NEON = [[208, 15, [1, 0.03, 0.13]], [269, 11, [0.8, 0.02, 0.4]]];

const buildBlade = ({ region, width, axis, fuller }) => groundSteel(region, { width: 4096, seed: 21, tint: [0.035, 0.034, 0.034], rough: 0.2, scratches: 60 }, ({ px, py, cloud, scratch }, base) => {
  const fine = cloud(1.4, 3, 90);
  const off = py - axis;
  const far = width(px) - Math.abs(off); // 날 끝까지의 거리
  let s = { ...base, metalness: 1, roughness: clamp(0.17 + 0.1 * (cloud(12, 3, 5) - 0.5) + 0.2 * scratch) };
  for (const [middle, spread, color] of NEON) {
    const glow = Math.exp(-(((px - middle) / spread) ** 4)) * smooth(off, 0.9, 2.2) * (1 - 0.4 * smooth(far, 0, 1.6));
    s = cover(s, 0.95 * glow, { color: color.map((c) => c * mix(0.85, 1.1, fine)), roughness: 0.3, metalness: 0.35 });
  }
  // 얕은 홈과 칼끝 쪽 능선에 비친 흰 빛
  const line = 1 - smooth(Math.abs(off), 0.4, 0.9);
  s = cover(s, 0.55 * line * (1 - smooth(px, fuller.end - 6, fuller.end + 1)), { color: [0.24, 0.23, 0.23], roughness: 0.3, metalness: 0.95 });
  s = cover(s, 0.6 * line * smooth(px, 288, 293) * (1 - smooth(px, 304, 312)), { color: [0.5, 0.5, 0.5], roughness: 0.24, metalness: 0.95 });
  const keen = 1 - smooth(far, 0.35, 0.7);
  return cover(s, 0.75 * keen, { color: [0.42, 0.41, 0.41], roughness: 0.18, metalness: 0.98 });
});

export async function buildGwynbleiddTextures(layout) {
  const [blade, leather, iron, dark] = await Promise.all([
    buildBlade(layout),
    // 비스듬히 감아 올린 가죽끈
    coated({ tint: [0.045, 0.039, 0.036], rough: 0.68, metal: 0, grain: 0.2, wear: 0.08, seed: 11 }, (u, v) => smooth(Math.abs(((17 * u + v) % 1 + 1) % 1 - 0.5), 0.03, 0.16)),
    coated({ tint: [0.13, 0.13, 0.125], rough: 0.42, metal: 0.9, grain: 0.2, wear: 0.5, seed: 23 }),
    coated({ tint: [0.022, 0.022, 0.023], rough: 0.36, metal: 0.8, grain: 0.1, wear: 0.25, seed: 31 }),
  ]);
  return { blade, leather, iron, dark };
}
