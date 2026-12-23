// 포자르의 표면 질감: 짙은 잿빛 몸체, 은빛 노리쇠 덮개, 거친 수지 손잡이, 직접 그린 각인
import { bakeDecals } from './grad-textures.mjs';
import { sandRubber } from './metel-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 170], model: [0, 190, 700, 150], warning: [720, 190, 300, 300], safety: [0, 360, 560, 120], pump: [0, 500, 600, 110] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/** 총열 덮개의 상표, 몸체의 이름, 탄창의 세모 표지, 앞손잡이의 표시. 직접 그렸고 게임 이미지는 쓰지 않는다 */
export function decals({ model = 'VST-37', ink = '#d3dad5' } = {}) {
  return bakeDecals(`<g fill="${ink}">
    <text ${FONT} font-size="140" transform="translate(6 138) scale(1 1)" fill-opacity="0.9">TECHTRONIKA</text>
    <text ${FONT} font-size="130" transform="translate(6 316) scale(1.2 1)" fill-opacity="0.75">${model}</text>
    <g transform="translate(870 350)" fill="none" stroke="${ink}" stroke-opacity="0.45" stroke-linejoin="round">
      <path d="M0 -122L128 104H-128Z" stroke-width="13"/>
      <path d="M-22 72V4C-22 -22 -10 -40 0 -50C10 -40 22 -22 22 4V72ZM-22 48H22" stroke-width="10"/>
    </g>
    <text ${FONT} font-size="86" transform="translate(6 452) scale(0.86 1)" fill-opacity="0.65">12 GA  TT-37 A</text>
    <g fill-opacity="0.8"><path fill-rule="evenodd" d="M55 505A50 50 0 1 0 55 605A50 50 0 1 0 55 505ZM55 525A30 30 0 1 1 55 585A30 30 0 1 1 55 525Z"/><path d="M47 535H63V575H47Z"/>
      <text ${FONT} font-size="86" transform="translate(404 586) scale(1 1)">APT</text></g>
  </g>`, DECALS.size);
}

/** 세 총이 함께 쓰는 표면 */
export async function commonTextures() {
  const [body, shell, gunmetal, polymer, grip, magazine, dark, silver] = await Promise.all([
    satin([0.07, 0.077, 0.077], 0.45, 0.4, 601), satin([0.135, 0.15, 0.147], 0.55, 0.36, 602), satin([0.24, 0.25, 0.25], 0.95, 0.3, 603),
    matte([0.055, 0.054, 0.056], 0.25, 604), sandRubber([0.1, 0.107, 0.105]), satin([0.052, 0.057, 0.056], 0.3, 0.42, 605),
    matte([0.013, 0.014, 0.014], 0.35, 606), satin([0.6, 0.62, 0.61], 0.95, 0.28, 607),
  ]);
  return { body, shell, gunmetal, polymer, grip, magazine, dark, silver };
}

export async function buildPozharTextures() {
  const [common, decal] = await Promise.all([commonTextures(), decals()]);
  return { ...common, decal };
}
