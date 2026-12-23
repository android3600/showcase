// 팔리카의 표면 질감: 올리브색 조각이 든 잿빛 개머리판, 어두운 총열 덮개, 노란 띠, 회색 부속품, 직접 그린 각인
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs } from './texture-tools.mjs';

/** 개머리판 칠 한 장이 덮는 길이. 개머리판 전체보다 길어 무늬가 되풀이되지 않는다 */
export const PAINT_TILE = 3.6;
/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, label: [0, 0, 1000, 172], warning: [0, 200, 320, 190], maker: [360, 200, 640, 110], unit: [360, 330, 420, 100] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';
/** 올리브색 조각의 자리. 원본 그림의 화소로 적었다 */
const OLIVE = '208.6 58 215.4 62.4 218.6 66 222.8 70.2 218.8 72.6 217.2 78 206 80 204.6 72 208.4 66.5';

/** 개머리판의 칠. 질감의 한 점이 원본 그림의 어느 화소인지 맞춰 조각을 놓는다 */
async function stockPaint() {
  const size = 1536;
  const span = PAINT_TILE * 100;
  // 질감의 원점은 원본의 (192, 96) 이다. 가운데로 옮겨 그린 뒤 되짚어 읽는다
  const mask = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${192 - span / 2} ${96 - span / 2} ${span} ${span}">
    <rect x="-999" y="-999" width="3000" height="3000" fill="#000"/><polygon points="${OLIVE}" fill="#fff"/></svg>`)).greyscale().raw().toBuffer();
  const scratch = await scuffs(size, 110, 701);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const olive = mask[((y + size / 2) % size) * size + ((x + size / 2) % size)] / 255;
    const cloud = layered(u * 14, v * 14, 4, 14, 14);
    const grain = noise(u * 700, v * 700, 700, 700);
    const s = scratch(x, y);
    return {
      color: [0.058, 0.063, 0.061].map((c, i) => mix(c, [0.024, 0.029, 0.018][i], olive) * (0.84 + 0.3 * cloud) + 0.05 * s),
      ao: 1,
      roughness: clamp(mix(0.36, 0.46, olive) + 0.14 * (cloud - 0.5) + 0.05 * grain - 0.06 * s),
      metalness: 0.12,
      height: 0.06 * grain - 0.22 * s,
    };
  });
}

/** 상표, 주의 표시, 이름. 원본에는 읽히는 글자가 없어 새로 그렸고, 게임 이미지는 쓰지 않는다 */
function decals() {
  const drawn = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <rect x="4" y="4" width="992" height="164" rx="10" fill="#e6e8dc"/>
    <g ${FONT} fill="#23261f"><text x="30" y="128" font-size="118" letter-spacing="4">DB-4 PALICA</text></g>
    <g fill="#23261f">${[0, 1, 2, 3, 4].map((i) => `<rect x="${888 + i * 20}" y="30" width="${i % 2 ? 6 : 11}" height="110"/>`).join('')}</g>
    <rect x="4" y="204" width="312" height="182" rx="14" fill="#f0a81c"/>
    <path d="M100 356 L160 236 L220 356 Z" fill="none" stroke="#2a1c04" stroke-width="18" stroke-linejoin="round"/><path d="M160 276 V318 M160 332 V344" stroke="#2a1c04" stroke-width="14"/>
    <g ${FONT} fill="#c2c8c4" fill-opacity="0.75"><text x="366" y="286" font-size="92" letter-spacing="10">ROSTOVIĆ</text></g>
    <g ${FONT} fill="#aebcc0" fill-opacity="0.8"><text x="366" y="412" font-size="78" letter-spacing="8">SL-02 / R</text></g>
  </svg>`;
  return sharp(Buffer.from(drawn)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildPalicaTextures() {
  const [stock, panel, pocket, frame, black, shroud, steel, grey, light, mint, yellow, white, red, silver, decal] = await Promise.all([
    stockPaint(), matte([0.024, 0.024, 0.026], 0.05, 702), matte([0.03, 0.034, 0.035], 0.1, 703),
    satin([0.036, 0.037, 0.039], 0.45, 0.42, 704), matte([0.011, 0.011, 0.012], 0.2, 705), satin([0.046, 0.049, 0.05], 0.4, 0.4, 706),
    satin([0.075, 0.082, 0.08], 0.75, 0.36, 707), satin([0.075, 0.082, 0.086], 0.5, 0.4, 708), satin([0.21, 0.215, 0.225], 0.6, 0.36, 709),
    satin([0.36, 0.43, 0.42], 0.25, 0.38, 710), satin([0.36, 0.335, 0.045], 0.1, 0.42, 711), satin([0.66, 0.67, 0.64], 0.05, 0.4, 712),
    satin([0.3, 0.03, 0.03], 0.05, 0.4, 713), satin([0.62, 0.64, 0.62], 0.95, 0.24, 714), decals(),
  ]);
  return { stock, panel, pocket, frame, black, shroud, steel, grey, light, mint, yellow, white, red, silver, decal };
}
