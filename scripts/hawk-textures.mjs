// 호크의 표면 질감: 흰 덮개와 몸체, 주황 탄창, 구리 전선, 직접 그린 새김과 표식. 나머지는 큐비와 같다
import { commonTextures, decals, FONT } from './kyubi-textures.mjs';
import { copper } from './kyubi-xmod2-textures.mjs';
import { sandRubber } from './metel-textures.mjs';
import { matte } from './nue-textures.mjs';

/** 덮개에 눌러 새긴 이름, 탄창 윗집의 매 표식, 띠에 붙인 이름표 */
const art = `<g transform="translate(0 130)" ${FONT}>
    <text font-size="380" fill="none" stroke="#f2f4f2" stroke-opacity="0.5" stroke-width="9" transform="translate(16 372) scale(0.93 1)">NUSA</text>
    <text font-size="380" fill="#2c3030" fill-opacity="0.42" transform="translate(10 364) scale(0.93 1)">NUSA</text></g>
  <g transform="translate(0 590)">
    <path d="M30 96Q120 92 168 146L200 60L232 146Q280 92 370 96Q330 176 246 190L200 214L154 190Q70 176 30 96Z" fill="#b5b27a"/>
    <path d="M200 60L232 146L200 172L168 146Z" fill="#d6d35c"/>
    <circle cx="200" cy="206" r="40" fill="#454a86"/><path d="M200 178L208 198H229L212 210L219 231L200 218L181 231L188 210L171 198H192Z" fill="#e6e8f2"/>
    <text ${FONT} font-size="112" fill="#a9adac" transform="translate(52 366) scale(0.96 1)">HAWK</text></g>
  <g transform="translate(420 590)"><rect x="6" y="6" width="588" height="148" rx="26" fill="#ccd0bd"/>
    <text ${FONT} font-size="104" fill="#23283a" transform="translate(38 116) scale(0.93 1)">MILITARY</text></g>`;

export async function buildHawkTextures() {
  const [common, white, orange, orangeRib, darkGrip, wire, decal] = await Promise.all([
    commonTextures(), matte([0.36, 0.375, 0.375], 0.08, 251), matte([0.4, 0.085, 0.016], 0.05, 58), matte([0.56, 0.15, 0.04], 0.05, 77),
    sandRubber([0.036, 0.038, 0.039]), copper(), decals(art, '#2a2e2f'),
  ]);
  return { ...common, white, orange, orangeRib, darkGrip, copper: wire, decal };
}
