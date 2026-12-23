// 라이쥬의 표면 질감: 붉은 옻칠, 회색 폴리머, 각인과 흰 딱지
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin, word } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 156], emblem: [0, 180, 200, 200], label: [240, 180, 320, 450] };

/** 제조사 이름, 표식, 딱지. 모두 직접 그렸고 게임 이미지는 쓰지 않는다 */
function decals() {
  // 붉은 칠을 파낸 자리처럼 아래쪽 모서리에 밝은 붉은 획을 깐다
  const engraved = (body, width) => `<g fill="none" stroke-width="${width}" stroke-linejoin="round">
    <g transform="translate(2 8)" stroke="#d6525a" opacity="0.75">${body}</g><g stroke="#1d0204">${body}</g></g>`;
  const [, , w, h] = DECALS.label;
  const lines = Array.from({ length: 4 }, (_, i) => `<path d="M40 ${84 + i * 26}H${[270, 236, 254, 180][i]}"/>`).join('');
  // 딱지: 붉은 띠, 글줄, 산과 번개로 된 주의 표시
  const label = `<rect width="${w}" height="${h}" rx="10" fill="#d9dcd8"/><rect width="${w}" height="46" rx="10" fill="#a3303a"/>
    <g stroke="#4a4e4c" stroke-width="10">${lines}</g>
    <path d="M160 212L262 372H58Z" fill="none" stroke="#1b1d1c" stroke-width="14" stroke-linejoin="round"/>
    <path d="M172 250L132 318H160L148 358L192 296H164Z" fill="#1b1d1c"/><path d="M40 410H280" stroke="#1b1d1c" stroke-width="16" stroke-dasharray="7 9 15 6"/>`;
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    ${engraved(word('arasaka', 145, 1), 19)}
    <g transform="translate(0 180)">${engraved('<circle cx="100" cy="96" r="78"/><path d="M100 18V96M100 96L32 135M100 96L168 135"/><circle cx="100" cy="96" r="26"/>', 13)}</g>
    <g transform="translate(240 180)">${label}</g></svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildRaijuTextures() {
  const [lacquer, polymer, frame, dark, edge, bright, decal] = await Promise.all([
    satin([0.19, 0.005, 0.009], 0.6, 0.17, 91),
    matte([0.056, 0.063, 0.06], 0.2, 92),
    satin([0.03, 0.032, 0.031], 0.5, 0.4, 93),
    plainMetal([0.014, 0.014, 0.015], 0.42, 83),
    plainMetal([0.26, 0.022, 0.03], 0.26, 94),
    plainMetal([0.45, 0.47, 0.45], 0.3, 95),
    decals(),
  ]);
  return { lacquer, polymer, frame, dark, edge, bright, decal };
}
