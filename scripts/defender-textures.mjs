// 디펜더의 표면 질감: 잿빛 도는 국방색 몸체, 닳은 쇠 통, 직접 그린 노란 표식
import { paste, worn } from './carnage-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, mark: [0, 0, 1024, 256], tag: [0, 300, 256, 128] };

/** 각진 글자 다섯 개와 작은 표. 원본에서 읽히지 않는 글자라 비슷한 느낌으로 직접 그렸다 */
export const marks = (color, opacity) => paste(`
  <g fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="42" stroke-linejoin="bevel">
    <path d="M206 40H96L36 100V156L96 216H190"/><path d="M226 40H262L392 216H432M432 40H392L262 216H226"/>
    <path d="M596 40H510L452 100V156L510 216H596"/><path d="M628 40H760L786 66V104L762 128H680M762 128L786 152V190L760 216H628"/>
    <path d="M842 128V40H952L980 66V104L956 128H842V216H956L984 190V152L956 128"/>
  </g>
  <g fill="${color}" fill-opacity="${Math.min(1, opacity + 0.15)}"><path d="M10 310H246V340H10ZM10 356H120V416H10ZM136 356H246V380H136ZM136 392H246V416H136Z"/></g>`);

/** 디펜더 계열이 함께 쓰는 쇠붙이와 고무 */
export async function buildBase() {
  const [polymer, dark, steel, gunmetal] = await Promise.all([
    matte([0.05, 0.054, 0.05], 0.3, 711), matte([0.017, 0.017, 0.018], 0.45, 712),
    satin([0.5, 0.5, 0.49], 0.95, 0.28, 713), satin([0.16, 0.165, 0.165], 0.9, 0.3, 714),
  ]);
  return { polymer, dark, steel, gunmetal };
}

export async function buildDefenderTextures() {
  const [base, olive, shell, leg, decal] = await Promise.all([
    buildBase(), matte([0.062, 0.071, 0.06], 0.35, 721),
    worn([0.12, 0.128, 0.112], [0.3, 0.3, 0.28], 722, { metalness: 0.65, rough: 0.4, wear: 0.76 }),
    worn([0.17, 0.18, 0.165], [0.4, 0.4, 0.38], 723, { metalness: 0.5, rough: 0.4 }), marks('#d9a514', 0.42),
  ]);
  return { ...base, olive, shell, leg, decal };
}
