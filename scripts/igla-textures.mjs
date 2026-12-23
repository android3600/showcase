// 이글라의 표면 질감: 잿빛 합성수지 개머리판, 어두운 손잡이 판, 번쩍이는 강철 총열, 직접 그린 각인
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 700, 110], name: [0, 130, 1000, 130] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/** 제조사와 이름. 원본에는 읽히는 글자가 없어 새로 그렸고, 게임 이미지는 쓰지 않는다 */
export async function decals(title = 'DB-4 IGLA', color = '#c2c8c4') {
  const drawn = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}" fill="${color}">
    <text ${FONT} font-size="92" x="6" y="86" letter-spacing="10" fill-opacity="0.75">ROSTOVIĆ</text>
    <text ${FONT} font-size="112" x="6" y="236" letter-spacing="8" fill-opacity="0.75">${title}</text>
  </svg>`;
  return sharp(Buffer.from(drawn)).webp({ quality: 90 }).toBuffer();
}

export async function buildIglaTextures() {
  const [stock, cap, panel, pocket, steel, frame, barrel, fore, dark, silver, decal] = await Promise.all([
    satin([0.05, 0.056, 0.058], 0.1, 0.4, 601), satin([0.044, 0.049, 0.051], 0.1, 0.44, 602), matte([0.024, 0.024, 0.026], 0.05, 603),
    matte([0.03, 0.034, 0.035], 0.1, 604), satin([0.15, 0.165, 0.162], 0.85, 0.33, 605), satin([0.125, 0.145, 0.115], 0.8, 0.36, 606),
    satin([0.3, 0.305, 0.315], 1, 0.17, 607), satin([0.045, 0.047, 0.051], 0.15, 0.4, 608), matte([0.013, 0.013, 0.014], 0.4, 609),
    satin([0.62, 0.64, 0.62], 0.95, 0.24, 610), decals(),
  ]);
  return { stock, cap, panel, pocket, steel, frame, barrel, fore, dark, silver, decal };
}
