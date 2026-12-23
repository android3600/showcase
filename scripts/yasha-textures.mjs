// 야샤의 표면 질감: 아슈라의 숯빛 몸체에 붉은 광택 칠, 검은 얼룩이 번진 앞 총열
import { buildAshuraTextures, decals } from './ashura-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, smooth } from './texture-tools.mjs';

/** 검은 바탕에 붉은 칠이 불규칙하게 남은 얼룩무늬 */
function mottled() {
  const size = 512;
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const bend = layered(u * 6, v * 6, 3, 6, 6);
    const patch = layered(u * 44 + 2 * bend, v * 44 + 2 * bend, 3, 44, 44);
    const red = smooth(patch, 0.4, 0.56);
    const grain = noise(u * 220, v * 220, 220, 220);
    return {
      color: [mix(0.03, 0.26, red), mix(0.012, 0.022, red), mix(0.018, 0.045, red)],
      ao: 1,
      roughness: clamp(mix(0.42, 0.28, red) + 0.05 * grain),
      metalness: 0.6,
      height: 0.5 * red + 0.05 * grain,
    };
  });
}

export async function buildYashaTextures() {
  const { housing, label, ...base } = await buildAshuraTextures();
  const [red, hood, mottle, decal] = await Promise.all([
    satin([0.2, 0.011, 0.013], 0.5, 0.3, 521), satin([0.105, 0.007, 0.009], 0.45, 0.32, 522), mottled(), decals('YASHA', 'TNM-07 Y'),
  ]);
  return { ...base, red, hood, mottle, decal };
}
