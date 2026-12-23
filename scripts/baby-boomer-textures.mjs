// 베이비 부머의 표면 질감: 검정, 갈색, 보라, 금빛으로 바뀌며 소용돌이치는 광택 칠
import { batScratches, createSpots, HEIGHT, WIDTH } from './baseball-bat-textures.mjs';
import { bake, clamp, layered, mix, smooth } from './texture-tools.mjs';

// 길이를 따라 바뀌는 칠의 색: [화소 x, 어두운 줄, 밝은 줄]
const STOPS = [
  [42, [0.006, 0.006, 0.008], [0.02, 0.018, 0.02]],
  [58, [0.008, 0.007, 0.008], [0.05, 0.03, 0.026]],
  [84, [0.035, 0.014, 0.014], [0.17, 0.075, 0.06]],
  [130, [0.06, 0.02, 0.045], [0.24, 0.1, 0.13]],
  [172, [0.045, 0.018, 0.1], [0.23, 0.12, 0.36]],
  [225, [0.03, 0.014, 0.1], [0.19, 0.15, 0.5]],
  [262, [0.03, 0.01, 0.05], [0.22, 0.16, 0.5]],
  [286, [0.022, 0.009, 0.01], [0.2, 0.085, 0.09]],
  [312, [0.022, 0.011, 0.006], [0.28, 0.15, 0.045]],
  [346, [0.03, 0.015, 0.005], [0.36, 0.21, 0.055]],
];

/** 자리마다의 어두운 색과 밝은 색 */
function paletteAt(px) {
  const i = clamp(STOPS.findIndex(([at]) => at >= px), 1, STOPS.length - 1);
  const [a, b] = [STOPS[i - 1], STOPS[i]];
  const t = smooth(px, a[0], b[0]);
  return [1, 2].map((k) => a[k].map((c, n) => mix(c, b[k][n], t)));
}

async function swirl(batAt) {
  const spotAt = createSpots(batAt);
  const scratch = await batScratches(70, 53);
  return bake(WIDTH, HEIGHT, 0.6, (x, y) => {
    const { px, r, v } = spotAt(x, y);
    const a = px / 70;
    // 굵은 쪽으로 갈수록 줄이 크게 휘어 소용돌이가 된다
    const wild = smooth(px, 190, 250) * (1 - 0.75 * smooth(px, 275, 315));
    const bend = layered(a * 2.6 + 7, v * 2, 2, 0, 2) - 0.5;
    const curl = layered(a * 5 + 31 + 2.2 * bend, v * 4 + 1.6 * bend, 2, 0, 4) - 0.5;
    const row = v + (0.05 + 0.42 * wild) * bend + (0.02 + 0.3 * wild) * curl;
    const stripe = layered(a * (0.7 + 0.5 * wild) + 0.9 * bend, row * 15, 1, 0, 15);
    const hair = layered(a * 2.2, row * 62, 2, 0, 62);
    const light = smooth(0.84 * stripe + 0.16 * hair, 0.36, 0.62);
    const red = smooth(layered(a * 0.9 + 60, row * 6 + 3, 2, 0, 6), 0.6, 0.74) * smooth(px, 90, 180);
    const [dark, bright] = paletteAt(px);
    const cap = smooth(px, 347.4, 348.6);
    const knob = 1 - smooth(px, 41, 45);
    const smudge = layered(a * 9, v * 9, 3, 0, 9);
    const line = scratch(x, y);
    return {
      color: dark.map((c, i) => mix(mix(mix(c, bright[i], light), [0.3, 0.02, 0.035][i], 0.55 * red * light * (1 - knob)), [0.78, 0.56, 0.24][i], cap) + 0.05 * line),
      ao: 1,
      roughness: clamp(0.24 + 0.12 * (smudge - 0.5) + 0.2 * line + 0.05 * cap + 0.02 * r * knob),
      metalness: mix(0.45, 0.95, Math.max(cap, 0.7 * knob)),
      height: 0.12 * light - 0.4 * line,
    };
  });
}

export const buildBabyBoomerTextures = async (batAt) => ({ body: await swirl(batAt) });
