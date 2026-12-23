// 팽의 표면 질감: 망치 자국이 남은 거친 홈과 피 묻은 날, 나무와 뼈와 뿔을 이어 붙인 손잡이
import { blood, cover, groundSteel } from './blade-tools.mjs';
import { coated } from './electric-baton-textures.mjs';
import { clamp, layered, mix, smooth } from './texture-tools.mjs';

/** 칼날 한 면. fuller 가 있으면 거칠게 파낸 앞면이다 */
const buildFace = ({ region, edge, fuller, hammered }, front) => groundSteel(region, { width: 2560, seed: front ? 9 : 27, tint: [0.23, 0.235, 0.235], rough: 0.36, scratches: 130 }, ({ px, py, cloud, scratch }, base) => {
  const fine = cloud(1.6, 3, 90);
  const far = edge(px) - py; // 날 끝에서 올라온 거리
  let s = base;
  if (front) {
    const deep = fuller(px, py);
    const bump = hammered(px, py);
    // 불에 탄 검은 바닥. 솟은 자리만 닳아서 희끗하다
    s = cover(s, 0.93 * deep, { color: [0.018, 0.018, 0.019], roughness: 0.55, metalness: 0.7, height: 3 * (1 - bump) + 1.6 * fine });
    s = cover(s, 0.5 * deep * (1 - smooth(bump + 0.3 * (fine - 0.5), 0.26, 0.44)), { color: [0.24, 0.24, 0.235], roughness: 0.34, metalness: 0.92 });
  }
  const keen = 1 - smooth(far + 0.4 * (fine - 0.5), 0.8, 1.5);
  s = cover(s, clamp(0.8 * keen - 0.2 * scratch), { color: [0.58, 0.58, 0.56], roughness: 0.24, metalness: 0.96 });
  const wet = smooth(px, 272, 298) * (1 - smooth(px, 346, 357)) * (1 - smooth(far + 1.6 * (cloud(5, 3, 60) - 0.5), 1, 2.4));
  return cover(s, 0.85 * wet, { ...blood(0.1 + 0.3 * fine), color: [0.2, 0.012, 0.022].map((c) => c * mix(0.6, 1.2, fine)) });
});

/** 길이 방향으로 난 나뭇결. 이음매가 없다 */
const grainOf = (u, v) => mix(0.55, 1, smooth(layered(u * 3, v * 40, 3, 3, 40), 0.2, 0.7));

export async function buildFangTextures(layout) {
  const [blade, back, wood, horn, bone, brass, silver, cord] = await Promise.all([
    buildFace(layout, true),
    buildFace(layout, false),
    coated({ tint: [0.078, 0.052, 0.036], rough: 0.5, metal: 0, grain: 0.05, wear: 0.05, seed: 11 }, grainOf),
    coated({ tint: [0.026, 0.029, 0.03], rough: 0.34, metal: 0.05, grain: 0.03, wear: 0.08, seed: 23 }),
    coated({ tint: [0.55, 0.57, 0.55], rough: 0.4, metal: 0, grain: 0.06, wear: 0.05, seed: 31 }),
    coated({ tint: [0.34, 0.25, 0.06], rough: 0.32, metal: 0.92, grain: 0.04, wear: 0.2, seed: 37 }),
    coated({ tint: [0.45, 0.45, 0.43], rough: 0.28, metal: 0.95, grain: 0.03, wear: 0.4, seed: 41 }),
    // 두 가닥으로 꼰 가죽끈
    coated({ tint: [0.085, 0.045, 0.028], rough: 0.7, metal: 0, grain: 0.2, wear: 0.05, seed: 47 }, (u, v) => 0.5 + 0.5 * Math.cos(2 * Math.PI * (18 * u + 8 * v))),
  ]);
  return { blade, back, wood, horn, bone, brass, silver, cord };
}
