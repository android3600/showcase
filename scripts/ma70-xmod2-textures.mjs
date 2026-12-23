// MA70 HB X-MOD2 의 표면 질감: 불에 달궈 금빛과 붉은빛이 도는 쇠, 검은 탄약 상자, 녹빛 다리
import { worn } from './carnage-textures.mjs';
import { buildBase, marks } from './ma70-textures.mjs';
import { matte } from './nue-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

/** 달궈진 정도에 따라 바뀌는 쇠의 빛깔 */
const TINTS = [[0.028, 0.026, 0.016], [0.17, 0.115, 0.025], [0.24, 0.085, 0.022], [0.09, 0.024, 0.016], [0.03, 0.024, 0.022]];
function heatColor(t) {
  const at = clamp(t) * (TINTS.length - 1);
  const i = Math.min(TINTS.length - 2, Math.floor(at));
  return TINTS[i].map((c, k) => mix(c, TINTS[i + 1][k], smooth(at - i, 0, 1)));
}
async function tempered(seed) {
  const size = 1024;
  const scratch = await scuffs(size, 60, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 2 + seed, v * 2, 5, 2, 2);
    const brushed = layered(u * 6, v * 128, 2, 6, 128);
    const s = scratch(x, y);
    return {
      color: heatColor(smooth(cloud, 0.24, 0.8)).map((c) => mix(c * (0.85 + 0.3 * brushed), 0.32, 0.35 * s)),
      ao: 1, roughness: clamp(0.27 + 0.14 * cloud + 0.05 * noise(u * 256, v * 256, 256, 256)), metalness: 0.92, height: 0.05 * brushed - 0.2 * s,
    };
  });
}

export async function buildMa70Xmod2Textures() {
  const [base, frame, chamber, gold, box, leg, decal] = await Promise.all([
    buildBase(), matte([0.075, 0.08, 0.08], 0.4, 841), worn([0.075, 0.082, 0.08], [0.24, 0.25, 0.24], 842, { metalness: 0.5, rough: 0.38, wear: 0.81 }),
    tempered(843), worn([0.052, 0.06, 0.06], [0.16, 0.17, 0.17], 844, { metalness: 0.2, rough: 0.46 }),
    worn([0.16, 0.09, 0.045], [0.07, 0.045, 0.03], 845, { metalness: 0.6, rough: 0.45, wear: 0.7 }), marks('MA70 X-MOD2', '#c0c6c4', 0.3),
  ]);
  return { ...base, frame, chamber, gunmetal: base.steel, gold, box, leg, decal };
}
