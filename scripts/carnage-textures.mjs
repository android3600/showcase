// 버짓 암즈 카니지의 표면 질감: 닳은 검붉은 칠, 잿빛 몸체, 은빛 통, 직접 그린 상표
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, brand: [0, 0, 1024, 300] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold" font-style="italic"';
export const paste = (body, size = DECALS.size) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${body}</svg>`))
  .ensureAlpha().webp({ quality: 90 }).toBuffer();

/** 벽돌 모양 표식과 두 줄 글자. 직접 그렸고 게임 이미지는 쓰지 않는다 */
const brand = () => paste(`
  <g fill="#f0a818"><path d="M92 18H206L186 82H72ZM222 18H336L316 82H202ZM66 100H180L160 164H46ZM196 100H310L290 164H176ZM40 182H154L134 246H20ZM170 182H284L264 246H150Z"/>
    <text ${FONT} font-size="112" transform="translate(366 104) scale(1.32 1)">BUDGET</text></g>
  <text ${FONT} font-size="112" fill="#c4202a" transform="translate(340 214) scale(1.32 1)">ARMS</text>`);

/** 칠이 벗겨진 자리에 바탕이 비치는 단단한 껍데기 */
export async function worn(tint, under, seed, { metalness = 0.15, rough = 0.42, wear = 0.79 } = {}) {
  const size = 1024;
  const scratch = await scuffs(size, 110, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 4, v * 4, 4, 4, 4);
    const grain = noise(u * 300, v * 300, 300, 300);
    const s = scratch(x, y);
    const chip = Math.max(smooth(layered(u * 24 + seed, v * 24, 4, 24, 24), wear, wear + 0.03), 0.6 * s);
    return {
      color: tint.map((c, i) => mix(c * (0.8 + 0.4 * cloud), under[i], chip)),
      ao: 1,
      roughness: clamp(rough + 0.18 * (cloud - 0.5) + 0.05 * grain + 0.08 * chip),
      metalness: mix(metalness, 0.7, chip),
      height: 0.18 * grain - 0.45 * chip,
    };
  });
}

/** 세 자루가 함께 쓰는 쇠붙이 질감 */
export async function buildMetals() {
  const [frame, polymer, dark, steel, rib] = await Promise.all([
    matte([0.075, 0.076, 0.072], 0.55, 611), matte([0.055, 0.055, 0.055], 0.4, 612), matte([0.017, 0.017, 0.018], 0.45, 613),
    satin([0.5, 0.5, 0.5], 0.95, 0.27, 614), satin([0.34, 0.34, 0.335], 0.85, 0.42, 615),
  ]);
  return { frame, polymer, dark, steel, worn: rib };
}

export async function buildCarnageTextures() {
  const [metals, shell, decal] = await Promise.all([buildMetals(), worn([0.16, 0.022, 0.02], [0.1, 0.085, 0.08], 621), brand()]);
  return { ...metals, shell, decal };
}
