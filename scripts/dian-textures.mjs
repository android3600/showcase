// 디안의 표면 질감: 검은 합성수지, 푸른빛 강철, 보랏빛 조준 장치, 작은 표시등, 직접 그린 글자
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, noise } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 켜진 표시등: 스스로 빛나서 어느 쪽에서 봐도 색이 보인다 */
async function lamp(color, power) {
  const flat = (scale) => bake(64, 64, 0, (x, y) => ({
    color: color.map((c) => c * scale * (0.92 + 0.08 * noise(x / 8, y / 8, 8, 8))), ao: 1, roughness: 0.35, metalness: 0, height: 0,
  }));
  const [base, lit] = await Promise.all([flat(1), flat(power)]);
  return { ...base, glow: lit.color };
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 150], model: [0, 160, 640, 150], warning: [0, 330, 1024, 424] };

// 폭 90, 높이 100 칸에 그린 각진 글자
const LETTERS = {
  K: 'M10 0V100M84 0L14 52L84 100', A: 'M10 100V8H82V100M10 60H82', N: 'M10 100V8H82V100', G: 'M84 8H10V92H82V52H50', T: 'M0 8H92M46 8V100',
  O: 'M10 8H82V92H10Z', 5: 'M82 8H10V48H82V92H8', 8: 'M10 8H82V92H10ZM10 50H82', L: 'M10 0V92H84', 6: 'M82 8H10V92H82V48H10', 9: 'M82 52H10V8H82V92H10', '-': 'M20 50H72', ' ': '',
};
/** 각진 글자를 pitch 간격으로 늘어놓은 svg 조각 */
export const word = (text, pitch) => [...text].map((letter, i) => `<path transform="translate(${i * pitch} 0)" d="${LETTERS[letter]}"/>`).join('');

/**
 * 제조사와 모델 이름. 모두 직접 그렸고 게임 이미지는 쓰지 않는다
 * @param {{ maker?: string, model?: string, extra?: string }} [options] 글자 색과 덧붙일 그림(svg)
 */
export function decals({ maker = '#6f7672', model = '#c9b9b9', extra = '' } = {}) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}" fill="none">
    <g transform="translate(24 24) scale(1.2 1)" stroke="${maker}" stroke-width="16">${word('KANG TAO', 103)}</g>
    <g transform="translate(24 184) scale(1.5 1)" stroke="${model}" stroke-width="15">${word('G-58', 103)}</g>${extra}</svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

/** 디안과 잉롱이 함께 쓰는 표면 */
export async function commonTextures() {
  const [shell, panel, magazine, grip, edge, bright, dark, lens, red, yellow, teal] = await Promise.all([
satin([0.036, 0.039, 0.041], 0.3, 0.5, 91), satin([0.047, 0.05, 0.053], 0.35, 0.47, 92), satin([0.042, 0.046, 0.049], 0.3, 0.48, 93),
    matte([0.04, 0.043, 0.045], 0.15, 94), plainMetal([0.2, 0.21, 0.205], 0.4, 95), plainMetal([0.5, 0.51, 0.52], 0.36, 96),
    plainMetal([0.018, 0.018, 0.02], 0.45, 97), plainMetal([0.05, 0.02, 0.035], 0.08, 98),
    lamp([0.4, 0.05, 0.06], 0.12), lamp([0.5, 0.47, 0.05], 0.25), lamp([0.05, 0.6, 0.58], 1),
  ]);
  return { shell, panel, magazine, grip, edge, bright, dark, lens, red, yellow, teal };
}

export async function buildDianTextures() {
  const [common, bar, receiver, strut, housing, optic, scope, decal] = await Promise.all([
    commonTextures(), satin([0.25, 0.275, 0.34], 0.95, 0.3, 101), satin([0.072, 0.08, 0.086], 0.65, 0.4, 102),
    satin([0.06, 0.064, 0.063], 0.5, 0.42, 103), satin([0.16, 0.155, 0.21], 0.95, 0.26, 104),
    satin([0.062, 0.058, 0.072], 0.55, 0.4, 105), satin([0.066, 0.072, 0.075], 0.5, 0.52, 106), decals(),
  ]);
  return { ...common, bar, receiver, strut, housing, optic, scope, decal };
}
