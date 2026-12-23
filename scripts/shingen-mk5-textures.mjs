// 신겐 마크 V 의 표면 질감: 흰 윗면과 틀, 검은 아랫면, 짙은 회색 탄창, 분홍 띠 각인. 나머지는 신겐과 같다
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { buildShingenTextures } from './shingen-textures.mjs';
import { satin, word } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, banner: [0, 0, 1024, 134], name: [0, 160, 800, 130], emblem: [0, 310, 300, 300], relief: [320, 310, 300, 300] };

/** 제조사 이름이 든 띠와 탄창 글자. 글자와 표식은 획으로 직접 그렸고 게임 이미지는 쓰지 않는다 */
export function decals() {
  const petals = (color) => [0, 120, 240].map((angle) =>
    `<path transform="rotate(${angle} 150 150)" d="M150 138 C112 116 116 72 150 48 C184 72 188 116 150 138 Z" fill="${color}"/>`).join('');
  const emblem = (x, y, color) => `<g transform="translate(${x} ${y})"><circle cx="150" cy="150" r="126" fill="none" stroke="${color}" stroke-width="26"/>${petals(color)}</g>`;
  const star = [0, 60, 120].map((angle) => `<path transform="rotate(${angle} 72 67)" d="M72 28 V106"/>`).join('');
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <rect width="1024" height="134" fill="#d9707a"/>
    <g fill="none" stroke="#fbf4f2" stroke-width="12">${star}</g>
    <g transform="translate(212 13) scale(0.86 0.76)" fill="none" stroke="#fbf4f2" stroke-width="24" stroke-linejoin="round">${word('arasaka', 128, 0.86)}</g>
    <text x="10" y="262" font-family="Liberation Sans, Arial, sans-serif" font-weight="700" font-size="104" fill="#9aa09e" letter-spacing="30">MARK V</text>
    ${emblem(0, 310, '#c8323c')}${emblem(320, 310, '#878d8a')}</svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildShingenMk5Textures() {
  const [base, white, frame, body, magazine, scope, latch, decal] = await Promise.all([
    buildShingenTextures(), satin([0.66, 0.67, 0.665], 0.1, 0.4, 221), matte([0.4, 0.425, 0.415], 0.1, 222), satin([0.075, 0.08, 0.088], 0.5, 0.42, 223),
    matte([0.07, 0.077, 0.076], 0.25, 224), satin([0.12, 0.112, 0.108], 0.4, 0.42, 225), plainMetal([0.12, 0.125, 0.125], 0.36, 226), decals(),
  ]);
  const { lacquer, black, lid, light, dark, glass } = base;
  return { lacquer, black, lid, light, dark, glass, white, frame, body, magazine, scope, latch, decal };
}
