// 그라드의 표면 질감: 짙은 풀빛 칠, 검은 수지와 고무, 강철, 렌즈, 직접 그린 각인
import sharp from 'sharp';
import { sandRubber } from './metel-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 190], emblem: [0, 200, 300, 300], model: [320, 200, 600, 120], caliber: [320, 340, 640, 82] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/** 몸통의 상표와 별 표식, 총열의 글자. 직접 그렸고 게임 이미지는 쓰지 않는다 */
export const labels = `<g fill="#d5ddd6" fill-opacity="0.88">
    <text ${FONT} font-size="150" transform="translate(6 148) scale(0.93 1)">TECHTRONIKA</text>
    <g transform="translate(150 350)">
      <path fill-rule="evenodd" d="M-130 -20C-130 -92 -72 -138 0 -138S130 -92 130 -20C130 20 112 48 88 66V128H40V92H14V128H-14V92H-40V128H-88V66C-112 48 -130 20 -130 -20Z
        M0 -100L22 -40L84 -38L34 0L52 60L0 24L-52 60L-34 0L-84 -38L-22 -40Z"/>
    </g>
  </g>
  <g fill="#aab4ac" fill-opacity="0.6"><text ${FONT} font-size="112" transform="translate(326 300) scale(1.3 1)">SPT32 A</text></g>
  <g fill="#c3cbc5" fill-opacity="0.7"><text ${FONT} font-size="74" transform="translate(326 408) scale(0.86 1)">TT-7  SPT32  GRAD</text></g>`;

/** 그림 한 장을 투명한 바탕의 딱지 모음으로 굽는다 */
export const bakeDecals = (drawing, size) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${drawing}</svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();

/** 세 총이 함께 쓰는 표면 */
export async function commonTextures() {
  const [polymer, rubber, dark, edge, steel, lens] = await Promise.all([
    matte([0.04, 0.043, 0.045], 0.35, 41), sandRubber([0.034, 0.036, 0.037]), matte([0.017, 0.018, 0.019], 0.5, 12),
    matte([0.23, 0.24, 0.235], 0.75, 31), satin([0.085, 0.09, 0.09], 0.9, 0.34, 19), satin([0.03, 0.055, 0.1], 0.6, 0.08, 7),
  ]);
  return { polymer, rubber, dark, edge, steel, lens };
}

export async function buildGradTextures() {
  const [common, body, scope, decal] = await Promise.all([
    commonTextures(), satin([0.046, 0.064, 0.05], 0.4, 0.36, 32), matte([0.06, 0.065, 0.066], 0.5, 84), bakeDecals(labels, DECALS.size),
  ]);
  return { ...common, body, scope, decal };
}
