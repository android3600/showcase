// 나이프와 스팅어의 표면 질감: 세로로 갈아 낸 어두운 쇠 칼날과 무늬를 새긴 검은 손잡이
import { blood, cover, groundSteel } from './blade-tools.mjs';
import { coated } from './electric-baton-textures.mjs';
import { clamp, mix, smooth } from './texture-tools.mjs';

/** 잘게 엇갈린 빗금. 질감 한 장에 count 줄이 들어간다 */
const checkered = (count) => (u, v) => {
  const wave = (t) => 0.5 + 0.5 * Math.cos(2 * Math.PI * count * t);
  return smooth(wave(u + v) * wave(u - v), 0, 0.5);
};
/** 밧줄처럼 비스듬한 굵은 홈 */
const roped = (count) => (u, v) => smooth(Math.abs((((u - v) * count) % 1 + 1) % 1 - 0.5), 0.05, 0.3);

/** @param {{ region: object, swedge: Function, grind: Function, edge: Function, slot: object }} layout 꺾인 선과 날 끝선, 뚫린 홈 (화소) */
const buildBlade = ({ region, swedge, grind, edge, slot }, { tint, stain, seed }) => groundSteel(region, { width: 3072, seed, tint, rough: 0.4, scratches: 160 }, ({ px, py, cloud, scratch }, base) => {
  const fine = cloud(2, 3, 90);
  const far = edge(px) - py; // 날 끝에서 올라온 거리
  // 갈지 않은 윗판은 검은 막이 남아 있다
  const honed = smooth(py - Math.max(grind(px), swedge(px)), -0.15, 0.15) * smooth(px, 178, 182);
  let s = cover(base, clamp(0.72 * (1 - honed) - 0.3 * scratch), { color: [0.045, 0.049, 0.048], roughness: 0.48, metalness: 0.75 });
  // 넓은 날은 칼끝으로 갈수록 밝다
  const bright = honed * mix(0.1, 0.62, smooth(px + 0.6 * (100 - py), 240, 335));
  s = cover(s, bright, { color: [0.52, 0.51, 0.5].map((c) => c * mix(0.85, 1.1, fine)), roughness: 0.3, metalness: 0.95 });
  // 뚫린 홈의 위아래를 다듬은 밝은 테
  const rim = Math.max(1 - smooth(Math.abs(py - slot.top + 0.7), 0.3, 0.7), 1 - smooth(Math.abs(py - slot.bottom - 0.7), 0.3, 0.7)) * (1 - smooth(px, slot.right - 3, slot.right - 1));
  s = cover(s, 0.6 * rim, { color: [0.3, 0.3, 0.29], roughness: 0.3, metalness: 0.9 });
  const keen = 1 - smooth(far + 0.5 * (fine - 0.5), 0.6, 1.2);
  s = cover(s, 0.85 * keen * smooth(px, 193, 197), { color: [0.62, 0.62, 0.6], roughness: 0.24, metalness: 0.96 });
  // 날 끝을 따라 옅게 밴 피
  const wet = stain * smooth(px, 250, 285) * (1 - smooth(px, 318, 345)) * (1 - smooth(far + 2 * (cloud(7, 3, 60) - 0.5), 0.8, 2));
  return cover(s, clamp(wet), blood(0.15 + 0.4 * fine));
});

async function build(layout, look, pattern) {
  const [blade, grip, steel, black] = await Promise.all([
    buildBlade(layout, look),
    coated({ tint: look.grip, rough: 0.55, metal: 0.15, grain: 0.1, wear: 0.12, seed: 11 }, pattern),
    coated({ tint: [0.17, 0.18, 0.175], rough: 0.36, metal: 0.85, grain: 0.06, wear: 0.4, seed: 37 }),
    coated({ tint: [0.013, 0.014, 0.014], rough: 0.5, metal: 0.2, grain: 0.1, wear: 0.08, seed: 41 }),
  ]);
  return { blade, grip, steel, black };
}

export const buildKnifeTextures = (layout) => build(layout, { tint: [0.29, 0.29, 0.28], grip: [0.05, 0.055, 0.054], stain: 0.6, seed: 7 }, checkered(24));
export const buildStingerTextures = (layout) => build(layout, { tint: [0.25, 0.25, 0.255], grip: [0.05, 0.052, 0.053], stain: 0, seed: 19 }, roped(7));
