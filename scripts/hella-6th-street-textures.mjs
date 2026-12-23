// 식스 스트리트 헬라의 표면 질감: 빛바랜 국방색 위장 칠, 검은 강철 휠, 갱단 표시
import { buildHellaSurfaces, onHood, plain } from './hella-textures.mjs';
import { paint } from './maimai-textures.mjs';
import { layered, mix, smooth } from './texture-tools.mjs';

/** 초록, 검정, 올리브가 섞인 위장 무늬 */
export const camouflage = (colors, seed) => (u, v) => {
  const cloud = (shift) => layered(u * 4 + seed + shift, v * 4 + shift, 3, 4, 4);
  const [a, b] = [smooth(cloud(3), 0.5, 0.56), smooth(cloud(21), 0.54, 0.6)];
  return colors[0].map((c, k) => mix(mix(c, colors[1][k], a), colors[2][k], b));
};

const STAR = 'M0 -10 L2.4 -3.2 L9.5 -3.1 L3.8 1.2 L5.9 8.1 L0 4 L-5.9 8.1 L-3.8 1.2 L-9.5 -3.1 L-2.4 -3.2Z';
const star = (x, y, size, color = '#d9d6cc') => `<path d="${STAR}" transform="translate(${x} ${y}) scale(${size / 10})" fill="${color}"/>`;

/** 앞 덮개의 날개 편 새와 별. 그림은 새로 그렸다 */
const eagle = [
  '<g fill="#cfd2ca">',
  ...[-1, 1].map((s) => `<g transform="scale(${s} 1)">${[0, 1, 2, 3, 4].map((i) => `<path d="M14 ${-34 + i * 15} Q90 ${-78 + i * 20} ${186 - i * 24} ${-48 + i * 24} Q96 ${-50 + i * 21} 14 ${-24 + i * 15}Z"/>`).join('')}</g>`),
  '<path d="M-14 -40 Q-10 -66 8 -66 Q26 -64 30 -50 L16 -48 L16 40 L30 84 L0 70 L-30 84 L-16 40Z"/></g>',
  ...[-3, -2, -1, 0, 1, 2, 3].map((i) => star(i * 46, 112 - Math.abs(i) * 11, 15)),
].join('');

/** 뒷문의 깃발과 이름, 앞 펜더의 붉은 글자 */
function marks(pen) {
  const flag = [
    ...[0, 1, 2].map((i) => pen.rect(0.665, 0.923 - i * 0.052, 0.41, 0.028, '#d8d4c8')),
    pen.rect(0.37, 0.872, 0.18, 0.13, '#8d8f86'),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => pen.at(0.31 + (i % 4) * 0.04, i < 4 ? 0.9 : 0.845, star(0, 0, 7))),
  ];
  return [
    ...flag,
    pen.text(0.57, 0.735, 0.58, 0.085, '#dedacd', '6TH STREET'),
    ...[0.42, 0.55, 0.66, 0.78].map((x) => pen.rect(x, 0.665, 0.06, 0.012, '#c9c4b6')),
    pen.text(-1.35, 0.868, 0.27, 0.06, '#c4392c', 'URBAN'), pen.rect(-1.35, 0.826, 0.28, 0.008, '#c4392c'), pen.text(-1.35, 0.8, 0.27, 0.03, '#c4392c', 'COMMANDOS'),
  ].join('');
}

export function buildSixthStreetTextures() {
  const green = camouflage([[0.026, 0.034, 0.021], [0.01, 0.014, 0.012], [0.04, 0.041, 0.024]], 6);
  return buildHellaSurfaces({
    body: paint({ tint: green, under: [0.17, 0.13, 0.1], rough: 0.5, metal: 0.12, chips: 0.55, seed: 41, grime: 0.12 }),
    face: plain([0.07, 0.095, 0.095], 0.42, 0.55, 42, 0.06),
    frame: plain([0.1, 0.105, 0.1], 0.42, 0.7, 43, 0.05),
    handle: plain([0.03, 0.036, 0.027], 0.48, 0.2, 44, 0.06),
    steel: plain([0.022, 0.021, 0.02], 0.42, 0.5, 45, 0.06), rim: plain([0.03, 0.028, 0.026], 0.4, 0.55, 46, 0.06),
  }, { rust: { amount: 0.6, specks: 0.55, colors: [[92, 64, 45], [140, 112, 88]], seed: 9 }, side: marks, hood: onHood(-1.86, 0, `<g transform="scale(1.02)">${eagle}</g>`), fade: 0.6 });
}
