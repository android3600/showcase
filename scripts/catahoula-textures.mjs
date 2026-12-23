// 카타훌라의 표면 질감: 군데군데 바랜 붉은 칠, 때 묻은 덮개, 닳은 총열, 글씨가 지워진 딱지
import { commonTextures, decals, paint } from './grit-textures.mjs';
import { bake, clamp, layered, mix, scuffs, smooth } from './texture-tools.mjs';

/** 검게 남은 자리와 하얗게 닳은 자리가 섞인 총열 */
async function wornBarrel() {
  const size = 1024;
  const scratch = await scuffs(size, 60, 83);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const stain = smooth(layered(u * 9 + 2, v * 9, 6, 9, 9), 0.4, 0.85);
    const s = scratch(x, y);
    const base = mix(0.33, 0.12, stain) * (0.88 + 0.24 * cloud) + 0.06 * s;
    return {
      color: [base, base * 1.01, base * 1.02],
      ao: 1,
      roughness: clamp(0.28 + 0.2 * stain + 0.12 * (cloud - 0.5)),
      metalness: 0.93,
      height: -0.3 * s - 0.4 * stain,
    };
  });
}

export async function buildCatahoulaTextures() {
  const [common, red, faded, barrel, decal] = await Promise.all([
    commonTextures(),
    paint([0.33, 0.026, 0.026], 71, { tint: [0.25, 0.046, 0.024], amount: 0.28 }),
    paint([0.25, 0.034, 0.034], 72, { tint: [0.15, 0.088, 0.074], amount: 0.65 }),
    wornBarrel(),
    decals({ warning: 'CATAHOULA', name: 'HA-4', ink: '#5d605a', red: '#2c2624', fade: 1 }),
  ]);
  return { ...common, red, faded, barrel, decal };
}
