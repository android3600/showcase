// 아약스의 표면 질감: 검은 몸체와 수지, 잿빛 앞덮개, 고무 손잡이, 탄창, 누런 표시 칠, 강철, 직접 그린 각인
import sharp from 'sharp';
import { paint } from './grit-textures.mjs';
import { sandRubber } from './metel-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 110], emblem: [0, 130, 300, 240], warning: [320, 130, 220, 200] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/** 윗막대의 이름, 몸체의 독수리 표식, 주의 세모. 직접 그렸고 게임 이미지는 쓰지 않는다 */
export const labels = `<g fill="#b3b8b4" fill-opacity="0.8">
    <text ${FONT} font-size="88" transform="translate(12 92) scale(1.1 1)">AJAX</text>
    <text ${FONT} font-size="112" transform="translate(330 98) scale(1.18 1)">MILITECH</text>
  </g>
  <g transform="translate(0 130)" fill="#8d9490" fill-opacity="0.75">
    <path d="M150 20L172 52L262 34L236 84L190 96L176 138L150 156L124 138L110 96L64 84L38 34L128 52Z"/>
    <path d="M30 186H270V200H30ZM66 214H234V226H66Z"/>
  </g>
  <g transform="translate(320 130)" fill="none" stroke="#8d9490" stroke-opacity="0.7" stroke-width="13" stroke-linejoin="round">
    <path d="M110 18L204 178H16Z"/><path d="M110 74V124M110 142V156"/>
  </g>`;

/** 각인 모음 한 장. more 는 변형 모델이 더 그려 넣는 그림 */
export const decals = (more = '', size = DECALS.size) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${labels}${more}</svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();

/** 각인을 뺀 나머지 표면 */
export async function commonTextures() {
  const [body, polymer, guard, grip, magazine, block, dark, edge, steel, bright, accent, stripe] = await Promise.all([
    matte([0.052, 0.056, 0.057], 0.45, 251), matte([0.034, 0.037, 0.038], 0.3, 40), matte([0.078, 0.082, 0.082], 0.45, 84),
    sandRubber([0.032, 0.034, 0.035]), matte([0.026, 0.028, 0.029], 0.35, 77), matte([0.046, 0.049, 0.05], 0.4, 58),
    matte([0.013, 0.014, 0.015], 0.4, 12), matte([0.21, 0.22, 0.215], 0.75, 31), satin([0.24, 0.245, 0.25], 0.95, 0.27, 19),
    satin([0.62, 0.63, 0.62], 0.95, 0.24, 9), paint([0.36, 0.17, 0.022], 35), paint([0.15, 0.13, 0.035], 36),
  ]);
  return { body, polymer, guard, grip, magazine, block, dark, edge, steel, bright, accent, stripe };
}

export async function buildAjaxTextures() {
  const [common, decal] = await Promise.all([commonTextures(), decals()]);
  return { ...common, decal };
}
