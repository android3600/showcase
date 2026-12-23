// MK. 31 HMG 의 표면 질감: 닳은 잿빛 철판, 벗겨진 겨자색 칠, 놋쇠 탄, 직접 그린 각인
import { paste, worn } from './carnage-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 700, 250], model: [0, 280, 1024, 331], warning: [0, 640, 360, 360] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';
/** 원본에서 읽히지 않는 글자라 직접 지어 그렸다 */
const marks = () => paste(`
  <text ${FONT} font-size="150" fill="#d5d8d4" fill-opacity="0.7" transform="translate(20 170) scale(0.92 1)">MILITECH</text>
  <g fill="#c4c7c2" fill-opacity="0.5"><text ${FONT} font-size="190" transform="translate(20 460) scale(1.15 1)">MK.31</text>
    <text ${FONT} font-size="80" transform="translate(24 570) scale(1.15 1)">HMG  CAL .50</text><path d="M700 330H980V360H700ZM700 384H900V460H700ZM920 384H980V460H920Z"/></g>
  <g><path d="M180 670L330 940H30Z" fill="none" stroke="#c9a51c" stroke-opacity="0.75" stroke-width="30" stroke-linejoin="round"/>
    <path d="M166 760H194L188 856H172ZM168 874H192V898H168Z" fill="#c9a51c" fill-opacity="0.75"/></g>`);

export async function buildMk31Textures() {
  const [body, polymer, dark, steel, gunmetal, yellow, brass, navy, decal] = await Promise.all([
    worn([0.05, 0.054, 0.053], [0.2, 0.205, 0.2], 911, { metalness: 0.45, rough: 0.44, wear: 0.8 }),
    matte([0.05, 0.052, 0.05], 0.3, 912), matte([0.017, 0.017, 0.018], 0.45, 913), satin([0.5, 0.5, 0.49], 0.95, 0.28, 914), satin([0.17, 0.17, 0.168], 0.9, 0.3, 915),
    worn([0.3, 0.255, 0.035], [0.1, 0.095, 0.075], 916, { metalness: 0.15, rough: 0.48, wear: 0.72 }),
    satin([0.62, 0.4, 0.12], 0.95, 0.27, 917), matte([0.035, 0.037, 0.062], 0.3, 918), marks(),
  ]);
  return { body, polymer, dark, steel, gunmetal, yellow, brass, navy, decal };
}
