// 코퍼헤드의 표면 질감: 녹색이 도는 검은 몸체, 고무 덮개, 긁힌 강철, 붉은 표식
import sharp from 'sharp';
import { sandRubber } from './metel-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, label: [0, 0, 1024, 170], marks: [0, 190, 512, 170], grip: [540, 190, 300, 170], sign: [0, 380, 512, 300] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/** 몸체의 이름표와 붉은 표식, 손잡이 글씨. 그림에서 읽히지 않는 글자라 새로 적었고 게임 이미지는 쓰지 않는다 */
export function decals({ name = 'D5 COPPERHEAD', red = '#c23a35', plate = red, text = '#e7b3aa', ink = '#9aa39d' } = {}) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <path d="M8 12H1016V158H8Z" fill="${plate}" fill-opacity="${plate === red ? 0.5 : 0.9}"/>
    <g fill="${plate}"><path d="M8 12H1016V26H8ZM8 144H1016V158H8Z"/></g>
    <g fill="${text}"><circle cx="66" cy="85" r="26"/><circle cx="958" cy="85" r="26"/>
      <text ${FONT} font-size="88" text-anchor="middle" x="512" y="117">${name}</text></g>
    <g transform="translate(0 190)" fill="${red}"><path d="M10 10H190V160H10ZM40 40V130H160V40Z" fill-rule="evenodd"/><path d="M62 74H138V96H62Z"/>
      <path d="M230 10H262V160H230ZM290 10H330V160H290ZM352 10H368V160H352ZM396 10H440V160H396ZM470 10H486V160H470Z"/></g>
    <text ${FONT} font-size="150" fill="${ink}" x="552" y="330">D-5</text>
    <g transform="translate(0 380)" fill="${red}"><path d="M20 150L240 90V210Z"/><path d="M270 60H480V90H270ZM270 135H420V165H270ZM270 210H480V240H270Z"/></g>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer();
}

/** 각인을 뺀 표면들. 변형 모델도 함께 쓴다 */
export async function commonTextures() {
  const [body, stock, polymer, rubber, magazine, steel, worn, dark] = await Promise.all([
    satin([0.052, 0.057, 0.054], 0.55, 0.42, 501), satin([0.046, 0.049, 0.048], 0.4, 0.46, 502), satin([0.036, 0.039, 0.038], 0.2, 0.5, 503),
    sandRubber([0.028, 0.03, 0.03]), satin([0.034, 0.037, 0.036], 0.35, 0.44, 504), satin([0.55, 0.56, 0.55], 0.95, 0.27, 505),
    satin([0.26, 0.265, 0.26], 0.85, 0.34, 506), satin([0.014, 0.015, 0.016], 0.4, 0.42, 507),
  ]);
  return { body, stock, polymer, rubber, magazine, steel, worn, dark };
}

export async function buildCopperheadTextures() {
  const [common, decal] = await Promise.all([commonTextures(), decals()]);
  return { ...common, decal };
}
