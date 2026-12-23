// 크러셔의 표면 질감: 푸르스름한 숯빛 몸체, 은빛 총열 덮개, 얼룩진 올리브색 탄창, 직접 그린 각인
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, name: [0, 0, 1024, 150], serial: [0, 170, 620, 100], mark: [640, 170, 200, 200] };

/** 이름, 일련번호, 앞손잡이의 세모 표식. 직접 그렸고 게임 이미지는 쓰지 않는다 */
export function decals(name = 'CRUSHER', serial = 'MT-20 / 12 GA') {
  const font = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}" fill="#b9bfbc">
    <text ${font} font-size="124" transform="translate(6 118) scale(1.3 1)" fill-opacity="0.75">${name}</text>
    <text ${font} font-size="76" x="6" y="248" fill-opacity="0.65">${serial}</text>
    <g fill="none" stroke="#b9bfbc" stroke-width="16" stroke-opacity="0.8" stroke-linejoin="round" transform="translate(640 170)">
      <path d="M18 18H182V182H18ZM50 142L100 52L150 142ZM100 100V142"/></g>
  </svg>`)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

/** 올리브색 수지. 누런 자리와 갈색 자리가 얼룩덜룩하다 */
async function olive(seed) {
  const size = 1024;
  const scratch = await scuffs(size, 60, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const patch = smooth(layered(u * 5 + 2, v * 4, 3, 5, 4), 0.32, 0.66);
    const cloud = layered(u * 9, v * 9 + 4, 4, 9, 9);
    const grain = noise(u * 256, v * 256, 256, 256);
    const s = scratch(x, y);
    return {
      color: [[0.074, 0.096], [0.062, 0.09], [0.016, 0.006]].map(([brown, yellow]) => mix(brown, yellow, patch) * (0.72 + 0.5 * cloud) + 0.05 * s),
      ao: 1,
      roughness: clamp(0.42 + 0.16 * (cloud - 0.5) + 0.05 * grain),
      metalness: 0.05,
      height: 0.2 * grain - 0.3 * s,
    };
  });
}

/** 크러셔와 변형이 함께 쓰는 표면 */
export async function commonTextures() {
  const [body, panel, black, dark, lip, steel, barrel, grip] = await Promise.all([
    matte([0.066, 0.073, 0.071], 0.5, 601), satin([0.17, 0.18, 0.178], 0.7, 0.36, 602), matte([0.022, 0.024, 0.024], 0.35, 603),
    matte([0.009, 0.009, 0.01], 0.3, 604), satin([0.12, 0.125, 0.13], 0.75, 0.32, 605), satin([0.5, 0.51, 0.51], 0.9, 0.32, 606),
    satin([0.06, 0.063, 0.065], 0.85, 0.28, 607), matte([0.036, 0.039, 0.039], 0.15, 608),
  ]);
  return { body, panel, black, dark, lip, steel, barrel, grip };
}

export async function buildCrusherTextures() {
  const [common, silver, magazine, decal] = await Promise.all([commonTextures(), satin([0.29, 0.29, 0.285], 0.5, 0.45, 611), olive(612), decals()]);
  return { ...common, silver, magazine, decal };
}
