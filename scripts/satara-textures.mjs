// 사타라의 표면 질감: 잿빛 합성수지 개머리판, 은빛 전자석, 검은 전지 상자, 푸른 전선, 직접 그린 각인
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 700, 110], name: [0, 130, 1000, 130], coil: [0, 280, 500, 140] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/** 제조사, 이름, 전자석 표시. 원본에는 읽히는 글자가 없어 새로 그렸고, 게임 이미지는 쓰지 않는다 */
export async function decals(title = 'DB-2 SATARA', color = '#c2c8c4') {
  const drawn = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}" fill="${color}">
    <text ${FONT} font-size="92" x="6" y="86" letter-spacing="10" fill-opacity="0.75">ROSTOVIĆ</text>
    <text ${FONT} font-size="112" x="6" y="236" letter-spacing="8" fill-opacity="0.75">${title}</text>
    <g fill="#f4f8f8" fill-opacity="0.95"><path d="M20 300h70l-20 100h-70zM430 300h50v100h-50z"/>
      <path d="M150 300h230v28H150zM150 336h230v28H150zM150 372h230v28H150z"/></g>
  </svg>`;
  return sharp(Buffer.from(drawn)).webp({ quality: 90 }).toBuffer();
}

export async function buildSataraTextures() {
  const [stock, cap, panel, pocket, receiver, steel, collar, barrel, shroud, silver, coil, base, box, dark, red, blue, black, warm, decal] = await Promise.all([
    satin([0.05, 0.054, 0.055], 0.1, 0.4, 641), satin([0.042, 0.046, 0.048], 0.1, 0.44, 642), matte([0.024, 0.024, 0.026], 0.05, 643), matte([0.03, 0.034, 0.035], 0.1, 644),
    satin([0.085, 0.088, 0.088], 0.75, 0.36, 645), satin([0.12, 0.13, 0.13], 0.85, 0.34, 646), satin([0.03, 0.042, 0.03], 0.4, 0.42, 647), satin([0.32, 0.325, 0.335], 1, 0.19, 648),
    satin([0.062, 0.057, 0.063], 0.6, 0.38, 649), satin([0.6, 0.62, 0.62], 0.95, 0.25, 650), satin([0.66, 0.69, 0.7], 0.95, 0.28, 651), satin([0.028, 0.031, 0.038], 0.3, 0.34, 652),
    satin([0.046, 0.044, 0.049], 0.3, 0.44, 653), matte([0.012, 0.012, 0.013], 0.4, 654), satin([0.3, 0.06, 0.045], 0.2, 0.4, 655),
    satin([0.07, 0.1, 0.32], 0, 0.42, 656), satin([0.03, 0.027, 0.042], 0, 0.45, 657), satin([0.5, 0.26, 0.06], 0, 0.42, 658), decals(),
  ]);
  return { stock, cap, panel, pocket, receiver, steel, collar, barrel, shroud, silver, coil, base, box, dark, red, 'wire-blue': blue, 'wire-dark': black, 'wire-warm': warm, decal };
}
