// 쓰나미 네코마타의 표면 질감: 숯빛 몸체, 은빛 노리쇠 덮개, 풀빛 조준경, 겨자색 탄창, 푸른 축전기, 직접 그린 각인
import sharp from 'sharp';
import { decals as tsunamiMark, matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024, maker: [0, 0, 1024, 160], name: [0, 180, 1024, 130], caution: [0, 330, 520, 130], serial: [540, 330, 400, 90],
};

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';
const PALE = '#c6ccca';

/** 제조사 표식, 이름, 고전압 경고, 일련번호. 직접 그렸고 게임 이미지는 쓰지 않는다. stretch 는 이름을 칸에 맞추는 가로 배율 */
export async function decals(title = 'NEKOMATA', stretch = 1.36) {
  // 어두운 몸체에 붙이므로 제조사 표식은 밝은 글자로 뒤집는다
  const maker = await sharp(await tsunamiMark()).negate({ alpha: false }).extract({ left: 0, top: 0, width: 1024, height: 160 }).png().toBuffer();
  const drawn = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <text ${FONT} font-size="124" transform="translate(6 290) scale(${stretch} 1)" fill="${PALE}" fill-opacity="0.85">${title}</text>
    <path d="M66 340L124 448H8Z" fill="none" stroke="#15150c" stroke-width="13" stroke-linejoin="round"/>
    <path d="M72 366L48 410H66L58 438L86 398H67Z" fill="#15150c"/>
    <g fill="#15150c"><text ${FONT} font-size="48" x="146" y="388">HIGH VOLTAGE</text>
      <path d="M146 408H500V416H146ZM146 430H420V438H146Z" fill-opacity="0.8"/></g>
    <text ${FONT} font-size="72" x="546" y="402" fill="${PALE}" fill-opacity="0.7">TNM-02 R</text>
  </svg>`;
  return sharp({ create: { width: DECALS.size, height: DECALS.size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: maker, left: 0, top: 0 }, { input: Buffer.from(drawn), left: 0, top: 0 }])
    .webp({ quality: 90 }).toBuffer();
}

export async function buildNekomataTextures() {
  const [body, shell, polymer, grip, dark, silver, pad, cell, scope, magazine, brass, lens, decal] = await Promise.all([
    satin([0.135, 0.138, 0.142], 0.7, 0.42, 401), matte([0.058, 0.061, 0.063], 0.5, 402), matte([0.036, 0.038, 0.04], 0.4, 403),
    matte([0.042, 0.048, 0.047], 0.12, 404), matte([0.012, 0.012, 0.013], 0.35, 405), satin([0.62, 0.63, 0.63], 0.95, 0.27, 406),
    satin([0.3, 0.31, 0.31], 0.35, 0.5, 407), satin([0.12, 0.2, 0.29], 0.85, 0.26, 408), satin([0.012, 0.27, 0.135], 0.35, 0.28, 409),
    matte([0.25, 0.225, 0.018], 0.2, 410), satin([0.62, 0.36, 0.05], 0.7, 0.32, 411), satin([0.02, 0.09, 0.06], 0.2, 0.12, 412), decals(),
  ]);
  return { body, shell, polymer, grip, dark, silver, pad, cell, scope, magazine, brass, lens, decal };
}
