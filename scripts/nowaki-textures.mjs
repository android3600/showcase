// 노와키의 표면 질감: 숯빛 합성수지 몸통, 회색 총열 덮개, 윤이 나는 노리쇠, 직접 그린 이름 각인
import sharp from 'sharp';
import { satin } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 512, name: [0, 0, 512, 96] };

// 폭 70, 높이 80 칸에 그린 각진 글자
const LETTERS = ['M8 80V8L62 72V0', 'M8 8H62V72H8Z', 'M6 0L20 72L35 22L50 72L64 0', 'M8 80V8H62V80M8 50H62', 'M8 0V80M62 0L14 42L62 80', 'M20 0V80'];

/** 이름 각인. 직접 그렸고 게임 이미지는 쓰지 않는다 */
export function decals(ink = '#8d9294') {
  const letters = LETTERS.map((d, i) => `<path transform="translate(${10 + i * 86} 8)" d="${d}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}" fill="none" stroke="${ink}" stroke-width="11">${letters}</svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildNowakiTextures() {
  const [stock, lower, cheek, well, shroud, handle, magazine, steel, edge, bright, dark, red, decal] = await Promise.all([
    satin([0.05, 0.054, 0.057], 0.35, 0.44, 111),
    satin([0.058, 0.061, 0.064], 0.3, 0.5, 112),
    satin([0.085, 0.092, 0.092], 0.45, 0.42, 113),
    satin([0.05, 0.053, 0.057], 0.45, 0.42, 114),
    satin([0.075, 0.08, 0.084], 0.65, 0.36, 115),
    satin([0.042, 0.043, 0.045], 0.5, 0.42, 116),
    satin([0.05, 0.056, 0.055], 0.4, 0.42, 117),
    satin([0.62, 0.64, 0.62], 1, 0.24, 118),
    plainMetal([0.17, 0.178, 0.18], 0.38, 119),
    plainMetal([0.55, 0.56, 0.55], 0.28, 120),
    plainMetal([0.02, 0.02, 0.022], 0.45, 121),
    plainMetal([0.42, 0.07, 0.05], 0.4, 122),
    decals(),
  ]);
  return { stock, lower, cheek, well, shroud, handle, magazine, steel, edge, bright, dark, red, decal };
}
