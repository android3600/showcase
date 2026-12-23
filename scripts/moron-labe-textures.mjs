// 모론 라베의 그림: 몸체의 해골 얼굴, 탄창의 해골 무늬와 손으로 끼적인 낙서. 나머지 질감은 아약스와 같다
import { commonTextures, DECALS as BASE, decals } from './ajax-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { ...BASE, size: 2048, wrap: [0, 400, 1400, 1400], face: [1440, 400, 560, 280] };

const PALE = '#8b9388';
const DARK = '#0d0f0e';

/** 해골 하나. 가운데 (0, 0), 반지름 10 안팎으로 그린 뒤 옮기고 돌린다 */
const skull = (x, y, size, turn, ink = PALE) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size / 10})">
  <path d="M-9 -2C-9 -8 -5 -11 0 -11S9 -8 9 -2C9 1 8 3 6 4L5.6 9.6C3 11 -3 11 -5.6 9.6L-6 4C-8 3 -9 1 -9 -2Z" fill="${ink}"/>
  <path d="M-6.6 -2.4C-6 -5 -2.4 -4.6 -1.6 -1.8C-1.4 0.8 -3 2 -4.8 1.6C-6.4 1.2 -7 -0.8 -6.6 -2.4ZM6.6 -2.4C6 -5 2.4 -4.6 1.6 -1.8C1.4 0.8 3 2 4.8 1.6C6.4 1.2 7 -0.8 6.6 -2.4ZM0 1.2L1.5 4.4L0 4L-1.5 4.4Z" fill="${DARK}"/>
  <path d="M-4.4 6.4H4.4M-3 5.4V9.6M-1 5.6V10M1 5.6V10M3 5.4V9.6" stroke="${DARK}" stroke-width="0.7" fill="none"/>
  <path d="M-3 -10L-1.6 -7.4L-2.8 -6M5 -9L4 -7" stroke="${DARK}" stroke-width="0.5" fill="none"/></g>`;

/** 손으로 그은 글자. 한 칸이 4x6 이다 */
const STROKES = {
  M: 'M0 6L0.6 0L2 3.6L3.6 0L4 6', O: 'M2 0C0 0 -0.2 6 1.8 6S4.2 0.4 2 0', R: 'M0.4 6L0 0C4 -0.4 4.4 2.8 0.4 3.2L4 6', N: 'M0 6L0.4 0L3.4 6L4 0',
  L: 'M0.2 0L0 6L3.8 5.6', A: 'M0 6L2 0L4 6M0.8 4L3.4 3.8', B: 'M0.2 0L0 6C5 6 4.4 3 0.4 3C4 3 4 -0.2 0.2 0', E: 'M3.8 0L0.2 0.2L0 6L4 5.8M0.2 3L3 2.8',
};
const scrawl = (word, x, y, size, turn) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size / 6})" fill="none" stroke="${PALE}" stroke-width="1.05"
  stroke-linecap="round" stroke-linejoin="round">${[...word].map((letter, i) => `<path transform="translate(${i * 5.4} ${i % 2 ? 0.5 : 0})" d="${STROKES[letter]}"/>`).join('')}</g>`;

/** 탄창에 두르는 그림. 아약스 그림에서 잰 화소 자리에 그대로 그린다 */
const wrap = `<g transform="translate(0 400) scale(${1400 / 88}) translate(-168 -74)">
  <g filter="url(#worn)">
    <path d="M209 128C210 122 214 119 219 115L226 110L262 130L240 162L226 150C219 146 211 139 209 128Z" fill="#3a403a"/>
    <path d="M212 126C215 121 221 118 224 121S221 128 217 130S210 131 212 126ZM229 118C234 117 240 122 238 125S230 124 229 118ZM222 146C226 149 231 151 231 155L224 153ZM236 142C240 140 246 143 245 147S236 147 236 142Z" fill="${DARK}"/>
    ${skull(217.6, 133, 9.4, 38)}${skull(228.4, 122.4, 7.4, 32)}${skull(244.4, 135.4, 9, 24)}${skull(226.6, 144.6, 5, 46, '#a3aa9f')}${skull(236.6, 150, 6.4, 30)}
    ${skull(233.6, 131.4, 4.6, 34, '#a3aa9f')}
  </g>
  <g filter="url(#worn)">
    ${scrawl('MORON', 196.5, 99.2, 2.3, -27)}${scrawl('LABE', 202.6, 107.6, 3, -32)}
    <path d="M206.6 113.4L217.6 104M207.8 114.6L218.2 105.6" fill="none" stroke="${PALE}" stroke-width="0.7" stroke-linecap="round"/>
    <path d="M182.6 112.4C180.6 110.6 182.6 108.4 184.4 109.6L187.8 104.4C186.4 102.4 189 100.8 190 102.6C192 102.8 191.4 105.4 189.6 105.2L186 110.6C187.4 112.6 184.8 114.4 183.8 112.8Z" fill="none" stroke="${PALE}" stroke-width="0.9"/>
    <path d="M193 109.4L197.4 114M196.8 109.2L193.6 113.4M195.2 107.8V110" fill="none" stroke="${PALE}" stroke-width="0.9" stroke-linecap="round"/>
  </g></g>`;

/** 몸체 판의 얼굴: 눈 두 개와 코 */
const face = `<g transform="translate(1440 400) scale(17.5) translate(-174 -64)" filter="url(#worn)">
  <g fill="${PALE}">
    <path d="M183.8 67.2C184.8 70 183.4 74 179.6 75.2C177.6 75.2 176.6 74.2 177 72.6C178 69.4 180.4 67 183.8 67.2Z"/>
    <path d="M186.6 67.2H189.4C189.6 69.6 191.8 73 192 75.8C190.6 77 189.4 76 188 76.4C186.4 76 185.4 77 184.2 75.8C184.4 73 186.4 69.6 186.6 67.2Z"/>
    <path d="M192.4 67.2C196 66.6 199.6 67 200.4 68.6C201 70 200.8 72 200.6 73C197 73.4 192 72.6 192.4 67.2Z"/>
  </g>
  <path d="M201.4 64.6C203.4 67.6 203.8 72 203.2 75.8" fill="none" stroke="${PALE}" stroke-width="0.4"/></g>`;

const worn = `<filter id="worn" x="-0.1" y="-0.1" width="1.2" height="1.2"><feTurbulence type="fractalNoise" baseFrequency="0.5 0.6" numOctaves="4" seed="5"/>
  <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -9 6.4" result="n"/><feComposite in="SourceGraphic" in2="n" operator="in"/></filter>`;

export async function buildMoronLabeTextures() {
  const [{ accent: _accent, ...common }, decal] = await Promise.all([commonTextures(), decals(`<defs>${worn}</defs>${wrap}${face}`, DECALS.size)]);
  return { ...common, decal };
}
