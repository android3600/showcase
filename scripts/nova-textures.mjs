// DR5 노바의 표면 질감: 고무 손잡이, 녹색이 도는 검은 몸체, 닳은 은빛 실린더, 붉은 총열, 직접 그린 각인
import sharp from 'sharp';
import { matte, pebbles } from './nue-textures.mjs';
import { bake, clamp, layered, mix, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 오래 굴린 은빛 강철. 군데군데 칠이 튄 듯한 밝은 점과 그을음이 있다 */
export async function wornSteel() {
  const size = 1024;
  const scratch = await scuffs(size, 90, 91);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const brushed = layered(u * 180, v * 4, 3, 180, 4);
    const soot = smooth(layered(u * 5, v * 5 + 2, 4, 5, 5), 0.5, 0.82);
    const chip = smooth(layered(u * 46, v * 46, 3, 46, 46), 0.78, 0.84);
    const s = scratch(x, y);
    const base = mix(0.5, 0.3, soot) + 0.05 * (brushed - 0.5) + 0.14 * chip - 0.1 * s;
    return {
      color: [base * 1.01, base, base * 0.97],
      ao: 1,
      roughness: clamp(0.32 + 0.12 * (brushed - 0.5) + 0.16 * soot + 0.2 * chip),
      metalness: 1 - 0.4 * chip,
      height: 0.14 * brushed - 0.5 * s - 0.5 * chip,
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 240] };

// 폭 100, 높이 100 칸에 그린 각진 글자
const LETTERS = {
  D: 'M8 8H70L92 30V70L70 92H8M8 40V92', A: 'M4 100L44 8H92V100M34 66H92', R: 'M8 100V8H92V58H8M50 58L92 100',
};

/** 제조사 표식과 글자 (폭 1024, 높이 240 칸). 직접 그렸고 게임 이미지는 쓰지 않는다 */
export function makerArt() {
  const word = [...'DARRA'].map((letter, i) => `<path transform="translate(${i * 132} 0)" d="${LETTERS[letter]}"/>`).join('');
  const mark = `<g transform="translate(58 22) skewX(-14)">
      <path stroke-width="25" d="M124 14H44L14 44V148L44 178H90V66M90 124H180L210 96V42L182 14H150V84"/>
      <g transform="translate(290 6)" stroke-width="17">${word}</g></g>`;
  const line = '<text transform="translate(322 206) scale(1.62 1)" font-family="Liberation Sans, Arial, sans-serif" font-weight="700" font-size="50" letter-spacing="3">POLYTECHNIC</text>';
  return { mark, line };
}

/** 각인 모음을 그린다. more 는 변형 모델이 덧붙일 그림 */
export function decals(size = DECALS.size, more = '') {
  const { mark, line } = makerArt();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <g transform="translate(3 5)" fill="none" stroke="#0a0c0c" opacity="0.7">${mark}</g>
    <g fill="none" stroke="#98a09f">${mark}</g><g fill="#6d7574">${line}</g>${more}</svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildNovaTextures() {
  const [rubber, frame, drum, steel, barrel, red, brass, dark, decal] = await Promise.all([
    pebbles(0.75), matte([0.062, 0.074, 0.073], 0.65, 81), wornSteel(), plainMetal([0.62, 0.63, 0.65], 0.26, 82),
    plainMetal([0.2, 0.17, 0.185], 0.32, 83), plainMetal([0.3, 0.015, 0.03], 0.34, 84), plainMetal([0.24, 0.1, 0.02], 0.46, 85),
    plainMetal([0.035, 0.036, 0.04], 0.42, 86), decals(),
  ]);
  return { rubber, frame, drum, steel, barrel, red, brass, dark, decal };
}
