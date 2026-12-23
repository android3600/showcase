// DS1 펄서의 표면 질감: 무광 개머리판, 검푸른 탄창, 회녹색 덮개, 갈색 기가 도는 방아쇠 뭉치, 매끈한 손잡이, 각인
import sharp from 'sharp';
import { satin } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 버즈소의 얼룩무늬 한 장이 덮는 길이. 총 전체보다 길어 무늬가 되풀이되지 않는다 */
export const PAINT_TILE = 4;

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 120], model: [0, 140, 800, 150] };

const text = (y, size, value, fill, spacing) =>
  `<text x="12" y="${y}" font-family="Liberation Sans, Arial, sans-serif" font-weight="700" font-size="${size}" fill="${fill}" letter-spacing="${spacing}">${value}</text>`;

/** 제조사와 모델 이름. 원본에서 읽히지 않아 지어냈고 게임 이미지는 쓰지 않는다 */
export function decals(ink = '#1b1d1b', shine = '#9aa098') {
  // 파낸 글자처럼 아래쪽 모서리에 밝은 획을 깐다
  const engraved = (y, ...rest) => text(y + 4, rest[0], rest[1], shine, rest[2]) + text(y, rest[0], rest[1], ink, rest[2]);
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    ${engraved(92, 84, 'DARRA POLYTECHNIC', 6)}${engraved(258, 100, 'DS1 PULSAR', 6)}</svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildPulsarTextures() {
  const [stock, magazine, body, cover, receiver, barrel, steel, dark, grip, decal] = await Promise.all([
    satin([0.066, 0.068, 0.07], 0.45, 0.46, 141), satin([0.052, 0.06, 0.064], 0.6, 0.4, 142), satin([0.078, 0.077, 0.078], 0.7, 0.38, 143),
    satin([0.165, 0.172, 0.158], 0.8, 0.37, 144), plainMetal([0.078, 0.066, 0.052], 0.44, 145), plainMetal([0.115, 0.111, 0.113], 0.34, 146),
    satin([0.5, 0.51, 0.5], 0.9, 0.3, 147), plainMetal([0.028, 0.028, 0.031], 0.46, 148), satin([0.05, 0.057, 0.055], 0.15, 0.58, 149), decals(),
  ]);
  return { stock, magazine, body, cover, receiver, barrel, steel, dark, grip, decal };
}
