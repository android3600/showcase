// 테스테라의 표면 질감: 잿빛 합성수지 개머리판, 은빛 총열 덮개, 붉게 달아올랐던 총열, 직접 그린 각인
import { DECALS, decals } from './igla-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

export { DECALS };

const [HEAT_LEFT, HEAT_RIGHT] = [230, 353]; // make-testera.mjs 의 HEAT 와 같은 화소 범위
const RED = [0.27, 0.036, 0.03];
const SOOT = [0.05, 0.038, 0.036];
const STEEL = [0.34, 0.33, 0.33];

/**
 * 총열을 앞뒤 자리(가로)와 둘레 각도(세로)로 편 그림. 가운데가 붉게 그을려 있다
 * @param {(px: number, turn: number) => { amount: number, color: number[] }} [paint] 그 위에 덮는 칠. turn 은 둘레를 0~1 로 읽은 값
 */
export async function heated(seed, paint = () => ({ amount: 0, color: RED })) {
  const [width, height] = [1024, 512];
  const scratch = await scuffs(width, 60, seed);
  return bake(width, height, 1, (x, y) => {
    const [u, v] = [x / width, y / height];
    const px = HEAT_LEFT + u * (HEAT_RIGHT - HEAT_LEFT);
    const cloud = layered(u * 14, v * 6, 4, 0, 6);
    const place = px + 14 * (cloud - 0.5);
    const red = smooth(place, 252, 270) * (1 - smooth(place, 304, 326));
    const soot = smooth(place, 298, 330);
    const grain = noise(u * 400, v * 200, 0, 200);
    const s = scratch(x, y);
    const { amount, color } = paint(px, v);
    const metal = STEEL.map((c, i) => mix(mix(c, RED[i], red), SOOT[i], soot * 0.85) * (0.8 + 0.4 * cloud) + 0.05 * s);
    return {
      color: metal.map((c, i) => mix(c, color[i] * (0.85 + 0.3 * cloud), amount)),
      ao: 1,
      roughness: clamp(mix(0.27 + 0.1 * (cloud - 0.5), 0.4, amount) + 0.04 * grain),
      metalness: mix(0.95, 0.1, amount),
      height: 0.05 * grain - 0.15 * s + 0.2 * amount,
    };
  });
}

/** 두 총이 함께 쓰는 표면 */
export async function buildBase() {
  const [stock, cap, panel, pocket, steel, plate, frame, grip, link, fore, muzzle, dark, silver] = await Promise.all([
    satin([0.05, 0.054, 0.054], 0.1, 0.42, 701), satin([0.044, 0.048, 0.048], 0.1, 0.45, 702), matte([0.02, 0.02, 0.021], 0.05, 703), matte([0.034, 0.036, 0.036], 0.1, 704),
    satin([0.3, 0.31, 0.315], 0.95, 0.24, 705), satin([0.05, 0.052, 0.054], 0.5, 0.4, 706), satin([0.088, 0.09, 0.078], 0.5, 0.42, 707), matte([0.032, 0.034, 0.033], 0.15, 708),
    satin([0.036, 0.036, 0.046], 0.5, 0.36, 709), satin([0.058, 0.06, 0.06], 0.1, 0.44, 710), satin([0.075, 0.075, 0.08], 0.9, 0.24, 711), matte([0.013, 0.013, 0.014], 0.4, 712),
    satin([0.66, 0.67, 0.66], 0.95, 0.22, 713),
  ]);
  return { stock, cap, panel, pocket, steel, plate, frame, grip, link, fore, muzzle, dark, silver };
}

export async function buildTesteraTextures() {
  const [base, hood, bright, heat, decal] = await Promise.all([
    buildBase(), satin([0.3, 0.292, 0.28], 0.75, 0.36, 714), satin([0.46, 0.455, 0.445], 0.85, 0.3, 715), heated(716), decals('DB-2 TESTERA', '#d2d6d0'),
  ]);
  return { ...base, hood, bright, heat, decal };
}
