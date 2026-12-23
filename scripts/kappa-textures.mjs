// 카파의 표면 질감: 검회색 몸체, 은빛 모서리, 속에서 빛나는 청록색 등, 각인
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin, word } from './tamayura-textures.mjs';
import { bake, clamp, layered, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 등판에서 불빛 세 개가 있는 자리 (0~1). 등판 도형의 질감 좌표와 짝을 이룬다 */
const LAMPS = [0.146, 0.37, 0.59];

/**
 * 총 등을 따라 놓인 긴 등판. 물방울 모양 불빛 세 개가 둘레로 번진다
 * @param {{ tint: number[], lamp: number[], glow: number, spread: number }} options
 *   tint 판의 색, lamp 불빛의 색, glow 판이 스스로 빛나는 정도, spread 불빛이 번지는 정도
 */
export async function lightPanel({ tint, lamp, glow, spread }) {
  const [width, height] = [1024, 96];
  const drop = (x, y) => LAMPS.reduce((sum, at) => {
    const [dx, dy] = [(x / width - at) * 11.4, y / height];
    // 위는 뾰족하고 아래는 둥근 물방울
    const half = 0.05 + 0.13 * smooth(dy, 0.1, 0.62);
    const body = smooth(half - Math.abs(dx), -0.05, 0.05) * smooth(dy, 0.08, 0.2) * (1 - smooth(dy, 0.62, 0.76));
    return sum + body + spread * Math.exp(-(dx * dx * 5 + (dy - 0.5) ** 2 * 9));
  }, 0);
  const light = (x, y) => {
    const cloud = layered((x / width) * 14, (y / height) * 2, 3, 14, 2);
    return tint.map((c, i) => c * glow * (0.8 + 0.4 * cloud) + lamp[i] * clamp(drop(x, y), 0, 1.3));
  };
  const flat = (color) => () => ({ color, ao: 1, roughness: 0.3, metalness: 0, height: 0 });
  const [base, lit] = await Promise.all([
    bake(width, height, 1, flat(tint)),
    bake(width, height, 1, (x, y) => ({ ...flat(tint)(), color: light(x, y) })),
  ]);
  return { ...base, glow: lit.color };
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024, cowl: [0, 0, 990, 390], rear: [0, 400, 420, 110], label: [440, 400, 560, 80], dash: [440, 490, 120, 44],
  emblem: [0, 530, 240, 400], name: [260, 560, 700, 130],
};

/**
 * 제조사 이름과 표식. 모두 직접 그렸고 게임 이미지는 쓰지 않는다
 * @param {{ shine?: string }} [options] shine 파인 자리 아래쪽의 밝은 모서리 색
 */
export function decals({ shine = '#8d9694' } = {}) {
  // 파낸 자리처럼 아래쪽 모서리에 밝은 획을 깐다
  const engraved = (body, width) => `<g fill="none" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round">
    <g transform="translate(1 5)" stroke="${shine}" opacity="0.7">${body}</g><g stroke="#0b0d0d">${body}</g></g>`;
  const circles = '<path d="M40 0A98 98 0 0 0 222 0"/><circle cx="428" cy="165" r="128"/>';
  // 파도 머리와 물결로 된 표식
  const wave = '<path d="M20 170Q30 50 130 40Q210 40 216 110Q180 84 152 112Q134 140 170 170Z"/><path d="M20 210Q70 180 120 210T220 210M20 250Q70 220 120 250T220 250"/>';
  const mark = '<path d="M20 300H100V380H20ZM130 300H220M130 340H190M130 380H220"/>';
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    ${engraved(circles, 5)}<g transform="translate(446 236) skewX(-12) scale(0.52)">${engraved(word('tsunami', 126, 0.8), 15)}</g>
    <g transform="translate(8 408)" fill="none" stroke="#8e1a22" stroke-width="15">
      <path d="M92 12H30Q10 12 10 32V66Q10 86 30 86H92M52 49H112M126 8L196 90M196 8L126 90M222 12H284Q304 12 304 32V66Q304 86 284 86H222Q208 86 208 66V32Q208 12 222 12ZM240 49H272M330 8V90M360 8V90L396 8V90"/></g>
    <g transform="translate(446 408) scale(0.62 0.5)" fill="none" stroke="#c2b62c" stroke-width="19">${word('tsunami', 124, 0.8)}</g>
    <path d="M448 500H550V524H448Z" fill="#c2c02c"/>
    <g transform="translate(0 540) scale(1 0.98)">${engraved(wave + mark, 9)}</g>
    <g transform="translate(270 566) scale(0.78 0.8)">${engraved(word('kappa', 170, 1.1), 14)}</g></svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();
}

/** 변형 모델도 함께 쓰는 표면 */
export async function commonTextures() {
  const [silver, bright, dark, rubber] = await Promise.all([
    satin([0.62, 0.67, 0.66], 0.72, 0.3, 41), satin([0.45, 0.46, 0.47], 1, 0.28, 42),
    plainMetal([0.03, 0.03, 0.033], 0.45, 43), matte([0.04, 0.043, 0.043], 0.1, 44),
  ]);
  return { silver, bright, dark, rubber };
}

/** 카파와 같은 앞부분을 쓰는 모델의 검회색 몸체 */
export async function bodyTextures() {
  const [body, shell, indigo, copper, glass] = await Promise.all([
    matte([0.062, 0.062, 0.064], 0.55, 45), satin([0.078, 0.088, 0.086], 0.7, 0.42, 46),
    plainMetal([0.035, 0.032, 0.06], 0.4, 47), plainMetal([0.4, 0.17, 0.08], 0.34, 48), plainMetal([0.03, 0.09, 0.1], 0.08, 49),
  ]);
  return { body, shell, indigo, copper, glass };
}

export async function buildKappaTextures() {
  const [common, body, light, decal] = await Promise.all([
    commonTextures(), bodyTextures(), lightPanel({ tint: [0.02, 0.17, 0.16], lamp: [0.45, 1, 0.95], glow: 0.75, spread: 0.3 }), decals(),
  ]);
  return { ...common, ...body, light, decal };
}
