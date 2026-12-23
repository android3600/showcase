// 하이퍼크리티컬의 표면 질감: 벗겨지고 때 묻은 국방색 칠, 검은 합성수지, 은빛 강철, 얼룩진 앞손잡이
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 오래 쓴 군용 칠: 앞뒤로 쓸려 바래고, 때가 끼고, 군데군데 벗겨져 쇠가 비친다 */
export async function fieldPaint(tint, seed) {
  const size = 1024;
  const scratch = await scuffs(size, 70, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const tone = layered(u * 3 + seed, v * 6, 6, 3, 6);
    const rubbed = smooth(layered(u * 3, v * 14 + seed, 5, 3, 14), 0.45, 0.75); // 앞뒤로 길게 쓸린 자국
    const grime = smooth(layered(u * 6, v * 6 + seed, 6, 6, 6), 0.42, 0.8);
    const chip = smooth(layered(u * 24 + seed, v * 30, 4, 24, 30), 0.765, 0.8);
    const fine = noise(u * 400, v * 400, 400, 400);
    const s = scratch(x, y);
    const gray = (tint[0] + tint[1] + tint[2]) / 3;
    const paint = tint.map((c) => mix(c, gray, 0.4 * rubbed) * (0.55 + 0.9 * tone) * (1 + 0.75 * rubbed) * (1 - 0.6 * grime) + 0.05 * s);
    return {
      color: paint.map((c) => mix(c, 0.15, chip)),
      ao: 1,
      roughness: clamp(0.5 + 0.18 * grime - 0.1 * rubbed + 0.04 * fine - 0.12 * s),
      metalness: clamp(0.1 + 0.4 * s + 0.7 * chip),
      height: 0.05 * fine - 0.35 * s - 0.5 * chip,
    };
  });
}

/** 앞손잡이의 잘게 흩어진 회색 얼룩무늬. 칸마다 색이 또렷이 갈린다 */
export function speckle() {
  const size = 512;
  const tones = [[0.022, 0.024, 0.022], [0.052, 0.056, 0.05], [0.095, 0.1, 0.088], [0.17, 0.172, 0.15]];
  return bake(size, size, 1.6, (x, y) => {
    const [u, v] = [x / size, y / size];
    const patch = layered(u * 14, v * 14, 3, 14, 14);
    const step = clamp(Math.floor((patch - 0.27) * 8.5), 0, 3);
    const grain = noise(u * 160, v * 160, 160, 160);
    return { color: tones[step].map((c) => c * (0.85 + 0.3 * grain)), ao: 1, roughness: 0.62, metalness: 0.1, height: 0.5 * grain + 0.25 * step };
  });
}

export async function buildHypercriticalTextures() {
  const [paint, polymer, butt, steel, bolt, barrel, grey, dark, camo] = await Promise.all([
    fieldPaint([0.054, 0.062, 0.032], 121), satin([0.036, 0.04, 0.043], 0.25, 0.5, 122), satin([0.03, 0.031, 0.031], 0.15, 0.52, 123),
    plainMetal([0.5, 0.51, 0.49], 0.34, 124), plainMetal([0.66, 0.67, 0.66], 0.24, 125), satin([0.075, 0.077, 0.078], 0.85, 0.34, 126),
    plainMetal([0.2, 0.21, 0.2], 0.42, 127), plainMetal([0.016, 0.017, 0.017], 0.5, 128), speckle(),
  ]);
  return { paint, polymer, butt, steel, bolt, barrel, grey, dark, camo };
}
