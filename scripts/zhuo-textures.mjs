// 주오의 표면 질감: 숯빛 몸체, 밝은 강철 등줄기, 붉은 조준 부품, 직접 그린 각인
import sharp from 'sharp';
import { word } from './dian-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 150], model: [0, 160, 640, 150], warning: [0, 330, 540, 480] };

/**
 * 제조사와 모델 이름. 모두 직접 그렸고 게임 이미지는 쓰지 않는다
 * @param {string} [extra] 덧붙일 그림(svg)
 */
export function decals(extra = '') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}" fill="none">
    <g transform="translate(24 24) scale(1.2 1)" stroke="#4d5250" stroke-width="16">${word('KANG TAO', 103)}</g>
    <g transform="translate(24 184) scale(1.5 1)" stroke="#a9b0ae" stroke-width="15">${word('L-69', 103)}</g>${extra}</svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildZhuoTextures() {
  const [frame, shell, shroud, grip, dark, steel, trim, barrel, scope, red, lens, decal] = await Promise.all([
    matte([0.036, 0.039, 0.038], 0.35, 601), matte([0.048, 0.053, 0.052], 0.45, 602), matte([0.04, 0.043, 0.042], 0.5, 603),
    matte([0.036, 0.037, 0.04], 0.12, 604), matte([0.012, 0.012, 0.013], 0.35, 605), satin([0.34, 0.37, 0.365], 0.9, 0.36, 606),
    satin([0.3, 0.32, 0.31], 0.9, 0.34, 607), satin([0.11, 0.11, 0.115], 0.95, 0.24, 608), satin([0.062, 0.058, 0.06], 0.55, 0.4, 609),
    satin([0.2, 0.012, 0.016], 0.4, 0.34, 610), satin([0.02, 0.022, 0.026], 0.3, 0.2, 611), decals(),
  ]);
  return { frame, shell, shroud, grip, dark, steel, trim, barrel, scope, red, lens, decal };
}
