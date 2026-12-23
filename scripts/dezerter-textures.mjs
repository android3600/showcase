// 데저터의 표면 질감: 테스테라 위에 흩뿌린 형광 연두색 칠
import { buildBase, heated } from './testera-textures.mjs';
import { decals } from './igla-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, smooth } from './texture-tools.mjs';

const LIME = [0.31, 0.5, 0.02];
const DEEP = [0.12, 0.2, 0.012];
const DARK = [0.04, 0.043, 0.041];
const STEEL = [0.2, 0.205, 0.21];

/** 칠이 뭉친 자리 [화소 x, 화소 y, 가로 반지름, 세로 반지름, 진하기]. 데저터 그림(400x200)에서 잰 자리를 테스테라 그림 자리로 옮겼다 */
const SPOTS = [
  [216, 60.5, 6, 9, 1.05], [227.5, 62, 3.4, 11, 1], [222, 57, 4, 3, 0.7],
  [204, 75.6, 5, 3.6, 0.95], [216, 76, 11, 4.6, 1.15], [226, 78, 4, 3, 0.8],
  [215, 84, 10, 3, 1], [211, 91, 5, 5, 0.75], [212.5, 95, 5, 4, 0.9], [207, 101, 5, 4.4, 1], [203, 108, 5, 5, 0.85], [193, 116, 8, 5.4, 1.15], [198, 121, 4, 3, 0.8],
  [146, 110.4, 6.4, 5.4, 0.62], [170, 116, 16, 2.4, 0.45], [241.5, 73.6, 7.6, 3, 0.85], [241.5, 79, 7.6, 1.4, 0.35],
  [298, 77.4, 15, 4.4, 0.42], [283, 79, 6, 3, 0.2],
];

/** 총 전체를 옆에서 덮는 그림 한 장(384x192) */
function coat() {
  const [width, height] = [2048, 1024];
  return bake(width, height, 1, (x, y) => {
    const [px, py] = [(x / width) * 384, (y / height) * 192];
    const cloud = layered(px / 9, py / 9, 4);
    const grain = noise(x / 2.2, y / 2.2);
    const near = SPOTS.reduce((best, [cx, cy, rx, ry, power]) => Math.max(best, power * (1.35 - Math.hypot((px - cx) / rx, (py - cy) / ry) ** 2 * 0.85)), 0);
    const speck = near > 0.05 ? layered(px / 1.6 + 40, py / 1.6, 3) - 0.5 : 0;
    const amount = 0.96 * clamp(smooth(near + 0.7 * (cloud - 0.5) + 0.7 * speck, 0.22, 0.8));
    const steel = py < 63 ? 1 : 0;
    // 두껍게 뭉친 곳만 밝고, 얇게 묻은 곳은 바탕이 비쳐 어둡다
    const tone = clamp(smooth(amount, 0.35, 0.95) * (0.25 + 1.3 * smooth(layered(px / 6 + 90, py / 3.4 + 20, 4), 0.28, 0.62)));
    return {
      color: DARK.map((c, i) => mix(mix(c, STEEL[i], steel) * (0.85 + 0.3 * cloud), mix(DEEP[i], LIME[i], tone), amount)),
      ao: 1, roughness: clamp(mix(steel ? 0.26 : 0.42, 0.4, amount) + 0.05 * grain), metalness: mix(steel ? 0.95 : 0.25, 0.05, amount), height: 0.06 * grain + 0.35 * amount,
    };
  });
}

/** 총열에 묻은 칠: 뒤쪽은 두껍고 앞으로 갈수록 끊긴다. 총구 바로 뒤에 다시 묻어 있다 */
function barrelPaint(px, turn) {
  const low = Math.max(0, -Math.sin(-2 * Math.PI * turn)); // 통의 아랫면일수록 크다
  const spots = layered(px / 5, turn * 9, 4, 0, 9);
  const reach = Math.max(1 - smooth(px, 252, 282), 0.62 * (1 - smooth(px, 288, 316)) * (0.4 + 0.9 * low), smooth(px, 324, 331));
  const amount = smooth(reach + 1.1 * (spots - 0.5), 0.42, 0.62);
  return { amount, color: LIME.map((c, i) => mix(DEEP[i], c, smooth(spots + 0.4 * reach, 0.35, 0.8))) };
}

export async function buildDezerterTextures() {
  const [base, painted, heat, muzzle, hood, bright, strap, decal] = await Promise.all([
    buildBase(), coat(), heated(721, barrelPaint), satin(LIME, 0.15, 0.34, 722), satin([0.13, 0.122, 0.12], 0.7, 0.36, 723), satin([0.5, 0.5, 0.49], 0.9, 0.27, 724),
    matte([0.07, 0.067, 0.064], 0.2, 725), decals('DEZERTER', '#c6d86a'),
  ]);
  return { ...base, coat: painted, heat, muzzle, hood, bright, strap, decal };
}
