// 쓰나미 아슈라의 표면 질감: 숯빛 몸체, 불그스름하게 비치는 강철 총열, 검붉은 조준 장치, 직접 그린 각인
import sharp from 'sharp';
import { matte, decals as tsunamiMark } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 160], name: [0, 180, 780, 130], serial: [0, 330, 520, 90], sensor: [540, 330, 460, 90] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';
const PALE = '#c6ccca';

/** 제조사 표식, 이름, 일련번호, 조준 장치 표지. 직접 그렸고 게임 이미지는 쓰지 않는다 */
export async function decals(title = 'ASHURA', serial = 'TNM-07 S') {
  // 어두운 몸체에 붙이므로 제조사 표식은 밝은 글자로 뒤집는다
  const maker = await sharp(await tsunamiMark()).negate({ alpha: false }).extract({ left: 0, top: 0, width: 1024, height: 160 }).png().toBuffer();
  const drawn = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}" fill="${PALE}">
    <text ${FONT} font-size="124" transform="translate(6 290) scale(1.4 1)" fill-opacity="0.85">${title}</text>
    <text ${FONT} font-size="72" x="6" y="402" fill-opacity="0.7">${serial}</text>
    <g fill-opacity="0.75"><circle cx="584" cy="375" r="30" fill="none" stroke="${PALE}" stroke-width="8"/><circle cx="584" cy="375" r="9"/>
      <path d="M580 336H588V356H580ZM580 394H588V414H580ZM545 371H565V379H545ZM603 371H623V379H603Z"/>
      <text ${FONT} font-size="52" x="644" y="395">SMART LINK</text></g>
  </svg>`;
  return sharp({ create: { width: DECALS.size, height: DECALS.size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: maker, left: 0, top: 0 }, { input: Buffer.from(drawn), left: 0, top: 0 }])
    .webp({ quality: 90 }).toBuffer();
}

export async function buildAshuraTextures() {
  const [body, shell, polymer, grip, dark, silver, pad, barrel, housing, hood, label, lens, decal] = await Promise.all([
    matte([0.062, 0.07, 0.068], 0.5, 501), matte([0.05, 0.053, 0.053], 0.45, 502), matte([0.034, 0.037, 0.037], 0.35, 503),
    matte([0.04, 0.042, 0.042], 0.12, 504), matte([0.012, 0.012, 0.013], 0.35, 505), satin([0.55, 0.57, 0.57], 0.95, 0.27, 506),
    satin([0.3, 0.31, 0.31], 0.35, 0.45, 507), satin([0.27, 0.225, 0.228], 0.95, 0.25, 508), satin([0.2, 0.165, 0.165], 0.7, 0.4, 509),
    satin([0.062, 0.022, 0.026], 0.45, 0.32, 510), satin([0.56, 0.68, 0.66], 0.5, 0.3, 511), satin([0.2, 0.012, 0.016], 0.3, 0.1, 512), decals(),
  ]);
  return { body, shell, polymer, grip, dark, silver, pad, barrel, housing, hood, label, lens, decal };
}
