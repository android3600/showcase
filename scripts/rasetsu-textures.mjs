// 쓰나미 라세츠의 표면 질감: 검은 몸체, 회색 윗덮개, 하얀 전자석, 은빛 조준 장치, 직접 그린 각인
import sharp from 'sharp';
import { decals as tsunamiMark, matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024, maker: [0, 0, 1024, 160], name: [0, 180, 640, 110], code: [660, 180, 360, 110], tick: [0, 310, 60, 110],
};

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';
const PALE = '#d9dedc';

/** 제조사 표식, 이름, 일련번호. 직접 그렸고 게임 이미지는 쓰지 않는다. stretch 는 이름을 칸에 맞추는 가로 배율 */
export async function decals(title = 'RASETSU', stretch = 1.12) {
  // 어두운 몸체에 붙이므로 제조사 표식은 밝은 글자로 뒤집는다
  const maker = await sharp(await tsunamiMark()).negate({ alpha: false }).extract({ left: 0, top: 0, width: 1024, height: 160 }).png().toBuffer();
  const drawn = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}" fill="${PALE}">
    <text ${FONT} font-size="112" transform="translate(4 276) scale(${stretch} 1)" fill-opacity="0.85">${title}</text>
    <text ${FONT} font-size="62" x="664" y="230" fill-opacity="0.7">TRS-07</text>
    <path d="M664 250H1000V262H664ZM664 274H900V284H664Z" fill-opacity="0.55"/>
    <rect x="14" y="316" width="32" height="98" fill-opacity="0.9"/>
  </svg>`;
  return sharp({ create: { width: DECALS.size, height: DECALS.size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: maker, left: 0, top: 0 }, { input: Buffer.from(drawn), left: 0, top: 0 }])
    .webp({ quality: 90 }).toBuffer();
}

export async function buildRasetsuTextures() {
  const [body, cowl, polymer, grip, dark, steel, silver, coil, lens, decal] = await Promise.all([
    satin([0.036, 0.039, 0.04], 0.45, 0.42, 501), satin([0.21, 0.215, 0.21], 0.6, 0.42, 502), matte([0.042, 0.045, 0.045], 0.3, 503),
    matte([0.05, 0.053, 0.052], 0.1, 504), matte([0.012, 0.012, 0.013], 0.35, 505), satin([0.2, 0.205, 0.205], 0.8, 0.36, 506),
    satin([0.4, 0.41, 0.405], 0.35, 0.5, 507), satin([0.5, 0.51, 0.5], 0.1, 0.52, 508), satin([0.015, 0.07, 0.075], 0.2, 0.12, 509), decals(),
  ]);
  return { body, cowl, polymer, grip, dark, steel, silver, coil, lens, decal };
}
