// 마사무네의 표면 질감: 쇳빛 덮개, 무광 몸체, 윤이 나는 강철, 속이 비치는 듯한 검붉은 탄창, 각인
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024, model: [0, 0, 512, 128], scope: [0, 140, 640, 90], marks: [0, 250, 160, 330], crest: [200, 250, 128, 128],
};

export const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/** 몸체의 모델 번호, 조준경의 이름, 손잡이의 표식. 직접 그렸고 게임 이미지는 쓰지 않는다 */
export const markings = (ink = '#d3d8d4') => `<g fill="${ink}" fill-opacity="0.85">
    <text ${FONT} font-size="92" transform="translate(8 80) scale(1.32 1)">HJSH-18</text>
    <path d="M8 98H330V116H8ZM346 98H372V116H346ZM388 98H500V116H388Z"/>
    <text ${FONT} font-size="80" transform="translate(6 212) scale(1.26 1)">MASAMUNE</text>
    <path d="M8 254H120V262H8ZM8 316H120V324H8ZM8 254H16V324H8ZM112 254H120V324H112ZM34 276H94V284H34ZM34 294H94V302H34Z"/>
    <path d="M34 470H60V476H34ZM34 486H78V492H34ZM34 502H66V508H34ZM34 518H88V524H34ZM34 534H72V540H34Z"/>
    <path d="M210 260H318V272H222V368H210ZM240 290H318V302H252V368H240ZM270 320H318V332H282V368H270Z"/>
  </g><circle cx="62" cy="424" r="30" fill="#c9283a"/>`;

/** 각인 그림을 투명한 딱지 모음으로 만든다 */
export const drawDecals = (size, body) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${body}</svg>`)).webp({ quality: 90 }).toBuffer();

/** 두 총이 함께 쓰는 질감 */
export async function buildCommonTextures() {
  const [scope, steel, barrel, edge, dark, magazine, base] = await Promise.all([
    matte([0.034, 0.034, 0.035], 0.35, 301),
    satin([0.5, 0.52, 0.51], 0.95, 0.28, 302),
    satin([0.3, 0.3, 0.3], 1, 0.24, 303),
    plainMetal([0.2, 0.205, 0.2], 0.36, 304),
    matte([0.012, 0.012, 0.013], 0.4, 305),
    satin([0.075, 0.006, 0.004], 0.25, 0.2, 306),
    satin([0.2, 0.012, 0.008], 0.25, 0.18, 307),
  ]);
  return { scope, steel, barrel, edge, dark, magazine, base };
}

export async function buildMasamuneTextures() {
  const [common, hull, body, frame, red, decal] = await Promise.all([
    buildCommonTextures(),
    satin([0.15, 0.158, 0.156], 0.8, 0.36, 311),
    satin([0.05, 0.053, 0.053], 0.6, 0.42, 312),
    matte([0.042, 0.044, 0.044], 0.4, 313),
    plainMetal([0.32, 0.02, 0.025], 0.3, 314),
    drawDecals(DECALS.size, markings()),
  ]);
  return { ...common, hull, body, frame, red, decal };
}
