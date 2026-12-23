// 컴뱃캡 헬라의 표면 질감: 녹슨 노란 칠, 잿빛 지붕, 바둑판 띠, 택시 표시
import { buildHellaSurfaces, onHood, plain } from './hella-textures.mjs';
import { paint } from './maimai-textures.mjs';

const CHECK = 0.062;
/** 문을 가로지르는 바둑판 띠. 위아래로 붉은 줄이 있다 */
function checkers(pen) {
  const [from, count, bottom] = [-1.11, 37, 0.478];
  const cells = Array.from({ length: count * 3 }, (_, i) => {
    const [column, row] = [Math.floor(i / 3), i % 3];
    return pen.rect(from + (column + 0.5) * CHECK, bottom + (row + 0.5) * CHECK, CHECK + 0.002, CHECK + 0.002, (column + row) % 2 ? '#e4dfd2' : '#16130f');
  });
  const middle = from + (count * CHECK) / 2;
  return [...cells, ...[bottom - 0.004, bottom + 3 * CHECK + 0.004].map((y) => pen.rect(middle, y, count * CHECK, 0.009, '#b8281c'))].join('');
}

/** 앞 펜더의 왕관 쓴 숫자 6 과 날개, 뒤 펜더의 비스듬한 글자 */
function marks(pen) {
  const six = '<g fill="#2b1f12"><path d="M-14 -46 L-12 -56 L-6 -50 L0 -58 L6 -50 L12 -56 L14 -46Z"/><path d="M26 -38 H-14 L-28 -24 V26 L-14 40 H16 L28 28 V0 L18 -10 H-6 V-18 H26Z M-6 6 H8 V24 H-6Z" fill-rule="evenodd"/><path d="M-32 -2 L-50 -12 L-44 2 L-54 4 L-42 14 L-46 22 L-32 24Z"/></g>';
  return [
    checkers(pen),
    pen.at(-1.37, 0.835, `<g transform="scale(0.82)">${six}<text x="34" y="0" font-size="24" fill="#2b1f12">TH</text></g>`),
    `<g opacity="0.9">${pen.at(1.93, 0.86, '<g font-size="38" fill="#5b6f7d" text-anchor="middle"><text transform="scale(0.8 1)" y="-10">CAB</text><text transform="scale(0.8 1)" y="26">6TH</text></g>', pen.side * 14)}</g>`,
  ].join('');
}

/** 앞 덮개의 글자와 날개 */
const wing = (s) => `<g transform="scale(${s} 1)">${[0, 1, 2, 3].map((i) => `<path d="M96 ${-26 + i * 15} L${206 - i * 22} ${-40 + i * 17} L${190 - i * 22} ${-28 + i * 17} L96 ${-16 + i * 15}Z"/>`).join('')}</g>`;
const crest = `<g fill="#4d6474">${wing(1)}${wing(-1)}</g><g text-anchor="middle" font-size="62" stroke="#3a4b58" stroke-width="4" fill="#5f7a8c"><text transform="scale(0.72 1)" y="-6">COMBAT</text><text transform="scale(0.9 1)" y="52">CAB</text></g><rect x="-70" y="2" width="140" height="6" fill="#b8402c"/>`;

export function buildCombatCabTextures() {
  return buildHellaSurfaces({
    body: paint({ tint: [0.62, 0.285, 0.022], under: [0.12, 0.07, 0.035], rough: 0.48, metal: 0.05, chips: 0.5, seed: 51, grime: 0.12 }),
    roof: paint({ tint: [0.085, 0.074, 0.063], under: [0.05, 0.04, 0.035], rough: 0.55, metal: 0.2, chips: 0.3, seed: 52, grime: 0.15 }),
    face: plain([0.27, 0.34, 0.38], 0.36, 0.75, 53, 0.05, 0.6),
    frame: plain([0.17, 0.22, 0.26], 0.4, 0.7, 54, 0.04),
    handle: plain([0.42, 0.41, 0.39], 0.32, 0.9, 55, 0.04),
    'hub-front': plain([0.035, 0.25, 0.27], 0.45, 0.2, 56, 0.05, 0.6), 'hub-rear': plain([0.05, 0.046, 0.042], 0.4, 0.55, 57, 0.05), cap: plain([0.3, 0.29, 0.27], 0.42, 0.6, 58, 0.05),
  }, { rust: { amount: 0.92, specks: 0.45, colors: [[58, 36, 22], [112, 76, 48]], seed: 14 }, side: marks, hood: onHood(-1.98, 0, crest), fade: 0.35 });
}
