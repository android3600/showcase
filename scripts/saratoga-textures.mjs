// 사라토가의 표면 질감: 짙은 국방색 칠, 검은 수지, 고무 손잡이, 탄창, 밝은 강철, 각인
import sharp from 'sharp';
import { paint } from './grit-textures.mjs';
import { sandRubber } from './metel-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 150], model: [0, 170, 1024, 110], marks: [0, 300, 512, 90] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/** 옆면의 회사 이름, 모델 이름, 작은 표식. 직접 그렸고 게임 이미지는 쓰지 않는다 */
export function decals(ink = '#aeb8a6') {
  const { size } = DECALS;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" fill="${ink}">
    <g fill-opacity="0.8">
      <text ${FONT} font-size="132" transform="translate(12 122) scale(1.36 1)">MILITECH</text>
      <text ${FONT} font-size="88" transform="translate(12 256) scale(1.2 1)">M221 SARATOGA</text>
      <path d="M12 316H36V374H12ZM52 316H60V374H52ZM76 316H100V374H76ZM116 316H124V374H116ZM140 316H148V374H140ZM164 316H188V374H164Z"/>
      <text ${FONT} font-size="56" x="214" y="366">CAL. 10</text>
    </g>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer();
}

export async function buildSaratogaTextures() {
  const [green, polymer, rubber, magazine, dark, steel, decal] = await Promise.all([
    paint([0.036, 0.046, 0.035], 221), matte([0.027, 0.031, 0.034], 0.3, 40), sandRubber([0.03, 0.033, 0.032]),
    matte([0.04, 0.041, 0.045], 0.5, 77), matte([0.016, 0.017, 0.018], 0.5, 12), satin([0.56, 0.57, 0.56], 0.95, 0.26, 19), decals(),
  ]);
  return { green, polymer, rubber, magazine, dark, steel, decal };
}
