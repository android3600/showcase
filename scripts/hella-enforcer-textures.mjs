// 헬라 인포서의 표면 질감: 청록 칠과 흰 문, 장갑판, 긁힌 쇠 파이프, 경광등, 경찰 표시
import { at, buildHellaSurfaces, onHood, plain } from './hella-textures.mjs';
import { UNIT } from './hella-voyage-textures.mjs';
import { lamp, paint } from './maimai-textures.mjs';

/** 모서리를 깎은 네모난 글자. 높이는 14 칸 */
const LETTERS = {
  P: [10, 'M0 0H8.5L10 1.5V8L8.5 9.5H3V14H0Z M3 3V6.5H7V3Z'], O: [10, 'M1.5 0H8.5L10 1.5V12.5L8.5 14H1.5L0 12.5V1.5Z M3 3V11H7V3Z'], L: [8.5, 'M0 0H3V11H8.5V14H0Z'],
  I: [3, 'M0 0H3V14H0Z'], C: [9.5, 'M1.5 0H9.5V3H3V11H9.5V14H1.5L0 12.5V1.5Z'], E: [9, 'M0 0H9V3H3V5.5H8V8.5H3V11H9V14H0Z'],
};
/** 가운데가 (0, 0) 인 POLICE. 크기는 화소 */
function police(width, height, color) {
  let x = 0;
  const body = [...'POLICE'].map((letter) => {
    const [w, d] = LETTERS[letter];
    const g = `<path d="${d}" transform="translate(${x} 0)" fill-rule="evenodd"/>`;
    x += w + 1.8;
    return g;
  }).join('');
  return `<g fill="${color}" transform="scale(${width / (x - 1.8)} ${height / 14}) translate(${-(x - 1.8) / 2} -7)">${body}</g>`;
}
const PX = 372.4; // 옆면 그림에서 1미터에 해당하는 화소

/** 문의 큰 글자, 줄지어 찍힌 십자 표시, 앞쪽의 짧은 줄 셋, 뒤 옆면의 둥근 표시 */
function sideArt(pen) {
  const cross = '<path d="M-6 0H6M0 -6V6" stroke="#4d4b45" stroke-width="2"/>';
  const crosses = [[0.915, 0.2, 5], [0.735, -0.98, 15], [0.6, -0.98, 15], [0.495, -0.98, 15]].flatMap(([y, from, count]) =>
    Array.from({ length: count }, (_, i) => [from + i * 0.146, y])).filter(([x, y]) => !(y < 0.7 && x > -0.8 && x < 0.13));
  return [
    ...crosses.map(([x, y]) => pen.at(x, y, cross)),
    pen.at(-0.34, 0.572, police(0.8 * PX, 0.165 * PX, '#17150f')),
    ...[0.53, 0.565, 0.6].map((y) => pen.rect(-1.075, y, 0.075, 0.012, '#2b2923')),
    pen.at(1.5, 1.045, '<circle r="15" fill="none" stroke="#d6d4ca" stroke-width="3.5"/><path d="M0 -8 L8 6 H-8Z" fill="none" stroke="#d6d4ca" stroke-width="4" stroke-dasharray="9 5"/>'),
    // 앞 옆면의 노란 칸과 은빛 줄
    pen.rect(-2.135, 0.675, 0.21, 0.011, '#8d9592'),
  ].join('');
}

/** 사분면을 엇갈려 칠한 둥근 표적 */
const target = (x, y, r, color) => `<g transform="translate(${x} ${y})" fill="${color}"><circle r="${r}" fill="none" stroke="${color}" stroke-width="${r * 0.12}"/><path d="M0 0V${-r}A${r} ${r} 0 0 1 ${r} 0Z M0 0V${r}A${r} ${r} 0 0 1 ${-r} 0Z"/></g>`;
const bars = (count, x, y, h) => Array.from({ length: count }, (_, i) => `<rect x="${x + i * 9}" y="${y}" width="${[5, 3, 6, 2][(i * 7) % 4]}" height="${h * [1, 0.7, 0.85, 0.5, 1][(i * 3) % 5]}"/>`).join('');

const pale = '#c4c7bd';
/** 경찰차가 아니어도 붙는 딱지: 표시창 번호, STAND CLEAR, 노란 주의표 */
export function commonBadges() {
  const stand = (x) => `<g transform="translate(${x} 36)" fill="none" stroke="${pale}" stroke-width="5"><circle r="19"/><path d="M0 -24V24M-24 0H24"/></g>`;
  return [
    UNIT,
    at('stand-clear', `${stand(30)}${stand(230)}<g font-size="30" fill="${pale}" text-anchor="middle"><text x="130" y="33">STAND</text><text x="130" y="62">CLEAR</text></g>`),
    at('caution', '<rect x="2" y="2" width="156" height="56" rx="6" fill="#d9a514"/><path d="M30 10 L52 48 H8Z" fill="#211a08"/><g fill="#211a08"><rect x="64" y="14" width="84" height="9"/><rect x="64" y="30" width="60" height="7"/><rect x="64" y="43" width="74" height="5"/></g>'),
  ].join('');
}

/** 번호판. 글자를 바꿔 쓴다 */
export const plate = (letters) => at('plain-plate', `<rect x="2" y="2" width="356" height="186" rx="12" fill="#cfdde0"/><text x="30" y="60" font-size="52" fill="#16202a">${letters}</text><path d="M14 76 H346" stroke="#16202a" stroke-width="6"/><g fill="#16202a">${bars(33, 30, 92, 74)}</g>`);

function badges() {
  const white = '#dcdacf';
  return [
    commonBadges(),
    // 뒤에서 읽히는 트렁크 글자
    at('trunk', `<g transform="translate(310 170)">${police(560, 106, white)}</g>${target(52, 62, 27, pale)}${target(566, 268, 24, pale)}<g fill="${pale}"><g font-size="13"><text x="470" y="62">PROPERTY OF NCPD</text><text x="470" y="80">AUTHORIZED USE ONLY</text></g><path d="M438 46 L458 80 M458 46 L438 80" stroke="${pale}" stroke-width="4"/></g>`),
    at('roof-code', `<g fill="none" stroke="${white}" stroke-width="9"><path d="M22 70V28H64 M22 268V310H64 M348 70V52 M348 268V286"/><path d="M100 168 L142 96 H262 L304 168" stroke-width="11"/></g><g fill="${white}"><rect x="22" y="120" width="10" height="38"/><rect x="22" y="172" width="10" height="16"/><text x="202" y="164" font-size="50" text-anchor="middle">N54</text>${bars(17, 100, 206, 60)}</g><path d="M266 206H308V262H266Z M266 262 L308 206" fill="none" stroke="${white}" stroke-width="4"/>`),
    at('police', `<g transform="translate(180 36)">${police(330, 54, white)}</g>`),
    at('shield', `<path d="M8 22 L55 6 L102 22 V78 L55 124 L8 78Z" fill="none" stroke="${pale}" stroke-width="6"/><g fill="${pale}"><rect x="24" y="34" width="62" height="9"/><path d="M24 74V60L38 50H72L86 60V74Z"/><rect x="34" y="82" width="42" height="7"/><path d="M44 94H66L55 106Z"/></g>`),
    plate('NCPD'),
  ].join('');
}

/** 인포서와 그 변형이 함께 쓰는 쇠와 장갑판 */
export const armorSurfaces = () => ({
  face: plain([0.12, 0.13, 0.135], 0.34, 0.75, 103, 0.05, 0.6),
  frame: plain([0.2, 0.25, 0.28], 0.34, 0.8, 104, 0.04),
  handle: plain([0.3, 0.33, 0.35], 0.32, 0.9, 105, 0.05, 0.6),
  bar: plain([0.125, 0.112, 0.1], 0.42, 0.8, 106, 0.08, 0.6),
  armor: plain([0.042, 0.036, 0.032], 0.55, 0.45, 107, 0.1, 0.22),
  bolt: plain([0.42, 0.41, 0.39], 0.35, 0.9, 108, 0.05),
  steel: plain([0.13, 0.118, 0.105], 0.45, 0.75, 109, 0.1, 0.4),
  tail: plain([0.04, 0.047, 0.054], 0.2, 0.75, 110, 0.02),
});
/** 바퀴의 연두색 고리 */
export const lime = () => plain([0.28, 0.5, 0.04], 0.5, 0, 111, 0.05);

export function buildEnforcerTextures() {
  return buildHellaSurfaces({
    body: paint({ tint: [0.046, 0.08, 0.082], under: [0.12, 0.08, 0.05], rough: 0.42, metal: 0.25, chips: 0.35, seed: 101, grime: 0.12, swell: 0 }),
    doors: paint({ tint: [0.56, 0.525, 0.45], under: [0.13, 0.1, 0.075], rough: 0.5, metal: 0.05, chips: 0.3, seed: 102, grime: 0.12, swell: 0 }),
    ...armorSurfaces(), lime: lime(),
    'siren-red': lamp([1, 0.015, 0.01], 0.2, 0.45), 'siren-blue': lamp([0.01, 0.2, 1], 0.24, 0.45),
  }, {
    rust: { amount: 0.42, specks: 0.12, colors: [[62, 40, 26], [118, 78, 48]], seed: 47 },
    side: sideArt, hood: onHood(-2.03, 0, police(1.06 * PX, 0.17 * PX, '#dcdacf')), fade: 0.3, badges: badges(),
  });
}
