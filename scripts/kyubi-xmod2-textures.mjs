// 큐비 X-MOD2의 표면 질감: 청록 덮개, 주황 띠, 구리 전선, 뿌려 쓴 숫자. 나머지는 큐비와 같다
import { paint } from './grit-textures.mjs';
import { commonTextures, decals, FONT } from './kyubi-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 덮개에 틀을 대고 뿌린 숫자. 획 사이가 끊기고 가장자리가 번진다 */
const number = `<defs><filter id="spray"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="4" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="16"/><feGaussianBlur stdDeviation="2.4"/></filter></defs>
  <g transform="translate(0 130)"><g filter="url(#spray)"><text ${FONT} font-size="500" fill="#b9b83a" fill-opacity="0.9" transform="translate(70 392) scale(1.04 1)">216</text></g></g>`;

/** 전선의 구리 */
export const copper = () => satin([0.62, 0.23, 0.09], 0.85, 0.3, 61);

export async function buildKyubiXmod2Textures() {
  const [common, body, orange, wire, decal] = await Promise.all([
    commonTextures(), matte([0.009, 0.098, 0.093], 0.25, 251), paint([0.52, 0.12, 0.018], 35), copper(), decals(number),
  ]);
  return { ...common, body, orange, copper: wire, decal };
}
