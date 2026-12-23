// 머피의 법칙의 표면 질감: 그을린 손잡이와 연두색 얼룩무늬 칠, 그 위에 튄 피
import { coated } from './electric-baton-textures.mjs';
import { bake, clamp, drawScratches, layered, mix, noise, smooth } from './texture-tools.mjs';

const AROUND = 60; // 둘레 (화소)

/** 자리마다 피가 묻은 정도 (0~1). [화소 x, 정도] 사이를 잇는다 */
const BLOOD = [[40, 0.12], [66, 0.2], [80, 0.4], [87, 0.85], [98, 0.72], [104, 0.3], [115, 0.4], [122, 0.95], [142, 0.95], [150, 0.5], [160, 0.2],
  [184, 0.36], [193, 0.62], [202, 0.22], [232, 0.2], [246, 0.5], [262, 0.42], [282, 0.5], [294, 0.9], [360, 0.98]];
/** 연두색 칠이 덮인 정도 (0~1) */
const LIME = [[40, 0], [84, 0.05], [100, 0.5], [106, 0.85], [120, 0.7], [140, 0.85], [150, 1], [250, 1], [290, 0.75], [330, 0.4], [360, 0.3]];

function between(stops, px) {
  const i = Math.max(1, stops.findIndex(([at]) => at >= px));
  const [[a, from], [b, to]] = [stops[i - 1], stops[i]];
  return mix(from, to, smooth(px, a, b));
}

/**
 * 통을 편 질감. 가로는 길이, 세로는 둘레다
 * @param {{ left: number, right: number }} range 질감이 덮는 가로 범위 (화소)
 * @param {{ camo: number, seed: number }} look camo 는 어두운 얼룩이 차지하는 정도
 */
async function painted(width, height, { left, right }, { camo, seed }) {
  const scratch = await drawScratches(width, height, Math.round(width / 16), seed, (random) => {
    const angle = (random() - 0.5) * 2.6;
    const length = 8 + random() ** 2 * 90;
    return {
      x: random() * width, y: random() * height, dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
      thickness: 0.7 + random() * 1.2, opacity: 0.2 + random() * 0.6,
    };
  });
  return bake(width, height, 1.4, (x, y) => {
    const px = mix(left, right, (x + 0.5) / width);
    const [a, v] = [px / AROUND, (y + 0.5) / height];
    // 피는 손잡이와 봉이 같은 무늬를 나눠 써서 이어진다
    const cloud = (f, octaves, shift = 0) => layered(a * f + shift, v * f + shift, octaves, 0, f);
    const blotch = cloud(5, 4, 10);
    const fine = cloud(26, 3, 60);
    const grain = noise(a * 220, v * 220, 0, 220);

    const patch = layered(a * 7 + 30 + 2 * v, v * 7, 3, 0, 7); // 비스듬히 누운 얼룩무늬
    const dark = smooth(patch, 0.62 - camo - 0.02, 0.62 - camo + 0.02);
    const pale = smooth(layered(a * 11 + 80, v * 11, 2, 0, 11), 0.62, 0.65);
    const chip = smooth(0.6 * fine + 0.4 * blotch, 0.63, 0.67);
    const lime = between(LIME, px) > 0.25 + 0.5 * cloud(4, 3, 120) ? 1 - chip : 0;
    const camouflage = [0, 1, 2].map((i) => mix(mix([0.27, 0.46, 0.018][i], [0.42, 0.47, 0.2][i], 0.7 * pale), [0.026, 0.03, 0.02][i], dark));
    const bare = [0.042, 0.037, 0.034].map((c) => c * (0.7 + 0.7 * blotch) + 0.1 * scratch(x, y));

    const amount = between(BLOOD, px);
    const spill = 0.62 * cloud(3.0, 4, 200) + 0.38 * cloud(9, 3, 240); // 큰 얼룩과 가장자리의 튄 자국
    const drops = smooth(cloud(17, 2, 300), 0.8 - 0.12 * amount, 0.82 - 0.12 * amount);
    const edge = mix(0.74, 0.27, amount);
    const wet = Math.max(smooth(spill, edge, edge + 0.025), drops);
    const thick = smooth(spill, edge, edge + 0.16);
    const blood = [0.105, 0.0045, 0.0055].map((c) => c * mix(1, 0.42, thick) * (0.8 + 0.4 * blotch));
    const base = bare.map((c, i) => mix(c, camouflage[i] * (0.8 + 0.4 * blotch), lime));
    return {
      color: base.map((c, i) => mix(c, blood[i], 0.96 * wet)),
      ao: 1,
      roughness: clamp(mix(mix(0.55, 0.42, lime) + 0.2 * (blotch - 0.5) - 0.1 * scratch(x, y), 0.2 + 0.18 * fine, wet)),
      metalness: clamp(0.55 * (1 - lime) * (1 - wet)),
      height: 0.3 * blotch + 0.12 * grain * (1 - wet) + 0.4 * lime + 0.7 * wet * (0.5 + 0.5 * thick) - 0.3 * scratch(x, y) * (1 - wet),
    };
  });
}

export async function buildMurphysLawTextures({ grip, rod }) {
  const [handle, black, core, ring] = await Promise.all([
    painted(1792, 1024, grip, { camo: 0.1, seed: 7 }),
    coated({ tint: [0.02, 0.019, 0.02], rough: 0.6, metal: 0.05, grain: 0.3, wear: 0.3, seed: 19 }),
    painted(3072, 768, rod, { camo: -0.2, seed: 29 }),
    painted(3072, 768, rod, { camo: 0.17, seed: 41 }),
  ]);
  return { grip: handle, black, core, ring };
}
