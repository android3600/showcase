// 애퍼리션의 표면 질감: 검붉은 슬라이드와 몸체, 윤이 나는 앞 덮개, 녹색이 도는 회색 강철, 고무 손잡이, 각인
import sharp from 'sharp';
import { pebbles } from './nue-textures.mjs';
import { satin, word } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 156], model: [0, 180, 1024, 140], panel: [0, 340, 1024, 156], emblem: [0, 520, 320, 320] };

/** 둥근 테 안에 네 갈래 잎이 모인 아라사카 문양. 직접 그렸다 */
const EMBLEM = `<circle cx="160" cy="156" r="128" stroke-width="22"/>
  <path stroke-width="20" d="M160 40 Q196 92 172 142 Q214 134 262 176 Q208 194 170 178 Q176 226 160 270 Q144 226 150 178 Q112 194 58 176 Q106 134 148 142 Q124 92 160 40 Z"/>`;

/** 제조사 이름과 문양, 모델 이름. 글자를 직접 그렸고 게임 이미지는 쓰지 않는다 */
function decals() {
  // 파낸 글자처럼 아래쪽 모서리에 밝은 획을 깐다
  const engraved = (body, width, top, shine, ink = '#0c0304') => `<g transform="translate(0 ${top})" fill="none" stroke-width="${width}" stroke-linejoin="round">
    <g transform="translate(2 8)" stroke="${shine}">${body}</g><g stroke="${ink}">${body}</g></g>`;
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    ${engraved(word('arasaka', 145, 1), 21, 0, '#e08c92')}
    ${engraved(word('apparition', 101, 0.66), 17, 180, '#b8686e')}
    ${engraved(word('kenshin', 145, 1), 18, 340, '#6d736e', '#111312')}
    ${engraved(EMBLEM, 16, 520, '#e08c92')}</svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildApparitionTextures() {
  const [slide, frame, gloss, steel, silver, grip, dark, decal] = await Promise.all([
    satin([0.085, 0.018, 0.024], 0.7, 0.34, 71), satin([0.12, 0.036, 0.042], 0.5, 0.44, 72), satin([0.15, 0.007, 0.01], 0.8, 0.2, 73),
    satin([0.085, 0.098, 0.09], 0.75, 0.4, 74), plainMetal([0.42, 0.44, 0.42], 0.3, 75), pebbles(0.62),
    plainMetal([0.04, 0.042, 0.043], 0.42, 76), decals(),
  ]);
  return { slide, frame, gloss, steel, silver, grip, dark, decal };
}
