// 팬앰 팔머 임무용 콜비의 표면 질감: 빛바랜 초록 칠, 흰 기둥, 하얗게 긁힌 문턱
import { buildColbySurfaces } from './colby-textures.mjs';
import { plain } from './hella-textures.mjs';
import { paint } from './maimai-textures.mjs';

export function buildPanamTextures() {
  const green = { tint: [0.008, 0.062, 0.043], under: [0.16, 0.2, 0.17], rough: 0.34, metal: 0.3, chips: 0.35, grime: 0.05, swell: 0 };
  const white = { tint: [0.5, 0.49, 0.46], under: [0.2, 0.19, 0.17], rough: 0.4, metal: 0.25, chips: 0.35, grime: 0.12, swell: 0 };
  return buildColbySurfaces({
    body: paint({ ...green, seed: 71 }), door: paint({ ...green, seed: 72 }), hood: paint({ ...green, tint: [0.014, 0.082, 0.062], rough: 0.4, chips: 0.5, seed: 73 }),
    pillar: paint({ ...white, seed: 74 }),
    roof: paint({ tint: [0.045, 0.038, 0.034], under: [0.16, 0.14, 0.12], rough: 0.6, metal: 0.1, chips: 0.3, grime: 0.1, swell: 0, seed: 75 }),
    nose: paint({ ...white, rough: 0.34, metal: 0.45, seed: 76 }), ledge: paint({ ...white, rough: 0.3, metal: 0.8, seed: 77 }),
    // 돌과 모래에 쓸려 하얗게 긁힌 아랫몸
    skirt: paint({ tint: [0.04, 0.037, 0.034], under: [0.2, 0.19, 0.175], rough: 0.62, metal: 0.1, chips: 0.7, grime: 0.1, seed: 78 }),
    panel: paint({ tint: [0.028, 0.026, 0.026], under: [0.12, 0.115, 0.11], rough: 0.5, metal: 0.1, chips: 0.4, grime: 0.05, swell: 0, seed: 79 }),
    border: plain([0.6, 0.59, 0.56], 0.42, 0.2, 80, 0.05),
    disc: paint({ ...white, tint: [0.46, 0.44, 0.4], chips: 0.7, grime: 0.25, seed: 81 }), 'disc-core': plain([0.025, 0.024, 0.023], 0.5, 0.3, 82, 0.05),
    luggage: paint({ tint: [0.27, 0.024, 0.018], under: [0.1, 0.02, 0.016], rough: 0.45, metal: 0.05, chips: 0.4, grime: 0.12, seed: 83 }), blue: plain([0.03, 0.12, 0.4], 0.6, 0, 84, 0.2),
  });
}
