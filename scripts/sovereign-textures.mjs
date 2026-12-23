// 소베린의 표면 질감: 붉은빛이 도는 광택 나무와 푸른 잿빛 쇠 띠
import { buildIglaTextures, decals } from './igla-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, smooth } from './texture-tools.mjs';

/** 앞뒤로 결이 흐르는 칠 입힌 나무 */
export function lacquered(dark, light) {
  const size = 1024;
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const wave = layered(u * 2, v * 4, 3, 2, 4);
    const band = layered(u * 2, v * 14 + 5 * wave, 3, 2, 14);
    const fiber = layered(u * 10, v * 150 + 5 * wave, 2, 10, 150);
    const pore = smooth(noise(u * 40, v * 380, 40, 380), 0.78, 0.95);
    const tone = clamp(0.15 + 0.9 * smooth(band, 0.25, 0.75) * (0.7 + 0.5 * fiber) - 0.35 * pore);
    return {
      color: dark.map((c, i) => mix(c, light[i], tone)),
      ao: 1,
      roughness: clamp(0.27 + 0.07 * fiber + 0.08 * pore),
      metalness: 0,
      height: 0.04 * fiber - 0.04 * pore,
    };
  });
}

export async function buildSovereignTextures() {
  const { stock, cap, panel, pocket, fore, ...base } = await buildIglaTextures();
  const [wood, foreWood, carved, band, decal] = await Promise.all([
    lacquered([0.018, 0.0045, 0.0028], [0.1, 0.024, 0.011]), lacquered([0.024, 0.0075, 0.0035], [0.14, 0.047, 0.016]),
    satin([0.1, 0.08, 0.07], 0.2, 0.42, 621), satin([0.19, 0.21, 0.205], 0.85, 0.33, 622), decals('SOVEREIGN', '#cdbb95'),
  ]);
  return { ...base, wood, 'fore-wood': foreWood, carved, band, decal };
}
