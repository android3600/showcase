// 타마유라의 표면 질감: 모래 빛 회색 강철, 검은 몸체, 고무 손잡이, 은빛 모서리, 각인
import sharp from 'sharp';
import { pebbles } from './nue-textures.mjs';
import { bake, clamp, layered, noise, scuffs } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 156], model: [0, 180, 1024, 140] };

/** 획으로 그린 글자. 한 글자는 가로 130, 세로 140 칸에 들어간다 */
const GLYPHS = {
  a: 'M16 44 Q16 16 44 16 H86 Q114 16 114 44 V124 M114 70 H44 Q16 70 16 97 Q16 124 44 124 H114',
  r: 'M16 124 V44 Q16 16 44 16 H86 Q112 16 112 40 Q112 66 86 66 H50 L112 124',
  s: 'M112 16 H44 Q16 16 16 42 Q16 68 44 68 H86 Q112 68 112 96 Q112 124 86 124 H16',
  k: 'M16 16 V124 M16 70 H46 M112 16 L46 70 L112 124',
  t: 'M12 16 H116 M64 16 V124',
  m: 'M14 124 V16 L64 76 L114 16 V124',
  y: 'M14 16 L64 70 L114 16 M64 70 V124',
  u: 'M16 16 V96 Q16 124 44 124 H86 Q114 124 114 96 V16',
  p: 'M16 124 V44 Q16 16 44 16 H86 Q114 16 114 46 Q114 76 86 76 H44',
  i: 'M64 16 V124',
  o: 'M44 16 H86 Q114 16 114 44 V96 Q114 124 86 124 H44 Q16 124 16 96 V44 Q16 16 44 16 Z',
  n: 'M16 124 V44 Q16 16 44 16 H86 Q114 16 114 44 V124',
  e: 'M114 16 H44 Q16 16 16 44 V96 Q16 124 44 124 H114 M16 70 H96',
  h: 'M16 16 V124 M114 16 V124 M16 70 H114',
};

/** 획 글자로 쓴 낱말. pitch 는 글자 간격, stretch 는 가로 배율 */
export const word = (text, pitch, stretch) =>
  [...text].map((c, i) => `<path transform="translate(${8 + i * pitch} 4) scale(${stretch} 1)" d="${GLYPHS[c]}"/>`).join('');

/** 앞뒤로 고운 결이 난 매끈한 금속. tint 는 색, rough 는 거칠기 */
export async function satin(tint, metalness, rough, seed) {
  const size = 512;
  const scratch = await scuffs(size, 26, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 4, v * 4, 4, 4, 4);
    const brushed = layered(u * 6, v * 128, 2, 6, 128);
    const grain = noise(u * 256, v * 256, 256, 256);
    const s = scratch(x, y);
    return {
      color: tint.map((c) => c * (0.88 + 0.16 * cloud + 0.08 * brushed) + 0.05 * s),
      ao: 1,
      roughness: clamp(rough + 0.14 * (cloud - 0.5) + 0.05 * grain - 0.06 * s),
      metalness,
      height: 0.05 * grain + 0.05 * brushed - 0.2 * s,
    };
  });
}

/** 제조사와 모델 이름 각인. 글자를 직접 그렸고 게임 이미지는 쓰지 않는다 */
function decals() {
  // 파낸 글자처럼 아래쪽 모서리에 밝은 획을 깐다
  const engraved = (body, width) => `<g fill="none" stroke-width="${width}" stroke-linejoin="round">
    <g transform="translate(2 7)" stroke="#aab0ad" opacity="0.8">${body}</g><g stroke="#0d0e0e">${body}</g></g>`;
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    ${engraved(word('arasaka', 145, 1), 21)}<g transform="translate(0 180)">${engraved(word('tamayura', 126, 0.8), 18)}</g></svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildTamayuraTextures() {
  const [steel, frame, edge, grip, dark, decal] = await Promise.all([
    satin([0.2, 0.212, 0.21], 0.85, 0.38, 61), satin([0.05, 0.053, 0.057], 0.6, 0.4, 62), satin([0.62, 0.64, 0.64], 1, 0.26, 64), pebbles(1.1),
    plainMetal([0.045, 0.045, 0.048], 0.42, 63), decals(),
  ]);
  return { steel, frame, silver: edge, grip, dark, decal };
}
