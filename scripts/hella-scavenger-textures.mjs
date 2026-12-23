// 스캐빈저 헬라의 표면 질감: 짝이 맞지 않는 문과 앞 덮개, 녹슨 휠, 앞문을 뒤덮은 낙서
import { camouflage } from './hella-6th-street-textures.mjs';
import { buildHellaSurfaces, onHood, plain, SCALE } from './hella-textures.mjs';
import { paint } from './maimai-textures.mjs';
import { createRandom } from './texture-tools.mjs';

const COLORS = ['#d8442f', '#e07a2c', '#3f8fb8', '#e8dfcc', '#c9a33a', '#7d4a9a', '#4a9a78', '#e8dfcc', '#d0d6da'];

/** 낙서 하나: 고리, 얼굴, 번개, 화살표, 갈겨쓴 글자. 크기는 약 40 화소 */
const DOODLES = [
  (c, d) => `<circle r="16" fill="none" stroke="${c}" stroke-width="5"/><circle r="7" fill="${d}"/>`,
  (c, d) => `<path d="M-14 -4 Q-14 -18 0 -18 Q14 -18 14 -4 L9 4 V14 H-9 V4Z" fill="${c}"/><circle cx="-6" cy="-4" r="4" fill="#1a1512"/><circle cx="6" cy="-4" r="4" fill="#1a1512"/><path d="M-5 14 V6 M0 14 V6 M5 14 V6" stroke="${d}" stroke-width="2"/>`,
  (c) => `<path d="M4 -20 L-12 4 H-1 L-5 20 L13 -5 H2Z" fill="${c}"/>`,
  (c, d) => `<path d="M-18 12 Q-10 -20 0 0 T18 -12" fill="none" stroke="${c}" stroke-width="6"/><path d="M-18 16 Q-10 -14 0 5 T18 -7" fill="none" stroke="${d}" stroke-width="3"/>`,
  (c, d) => `<path d="M-16 -14 H16 M-16 -4 H10 M-16 6 H16 M-16 16 H4" stroke="${c}" stroke-width="5"/><path d="M12 -8 L20 10" stroke="${d}" stroke-width="4"/>`,
  (c, d) => `<text text-anchor="middle" y="11" font-size="32" fill="${c}" stroke="${d}" stroke-width="1.5">X!</text>`,
  (c, d) => `<path d="M0 -18 L5 -6 L18 -5 L8 3 L12 16 L0 9 L-12 16 L-8 3 L-18 -5 L-5 -6Z" fill="none" stroke="${c}" stroke-width="4"/><circle r="3" fill="${d}"/>`,
  (c, d) => [0, 1, 2, 3].map((i) => `<rect x="-20" y="${-17 + i * 9}" width="40" height="6" rx="3" fill="${i % 2 ? c : d}" transform="rotate(18)"/>`).join(''),
];

/** 접힌 선 위쪽을 빽빽하게 덮고 아래로는 드문드문 흘러내린다 */
function scrawl(pen) {
  const random = createRandom(pen.side > 0 ? 71 : 72);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const one = (x, y, size) => pen.at(x, y, `<g transform="scale(${size.toFixed(2)})">${pick(DOODLES)(pick(COLORS), pick(COLORS))}</g>`, Math.round(random() * 80 - 40));
  const dense = Array.from({ length: 330 }, () => one(-1.09 + random() * 1.21, 0.7 + random() * 0.27, 0.3 + random() * 0.5));
  const loose = Array.from({ length: 26 }, () => one(-1.05 + random() * 1.15, 0.6 + random() * 0.08, 0.25 + random() * 0.3));
  // 앞문 안에만 그린다
  const [left, right] = [pen.X(-1.118), pen.X(0.155)].sort((a, b) => a - b);
  const window = `<clipPath id="door${pen.side}"><rect x="${left}" y="${pen.Y(1.0)}" width="${right - left}" height="${0.55 * SCALE}"/></clipPath>`;
  return `${window}<g clip-path="url(#door${pen.side})"><g opacity="0.82">${dense.join('')}</g><g opacity="0.5">${loose.join('')}</g></g>`;
}

function marks(pen) {
  const patch = '<path d="M-46 -18 L30 -24 L50 4 L36 22 L-40 18Z" fill="#cbb49a"/><path d="M-34 8 Q-24 -18 -12 6 T10 2 T34 6" fill="none" stroke="#b5382b" stroke-width="7"/><path d="M-30 -8 H20" stroke="#6b5a4c" stroke-width="4"/>';
  const tag = '<g fill="none" stroke="#b9ada0" stroke-width="3"><path d="M-34 10 L-26 -14 L-18 10 M-12 -12 V10 H-2 M4 10 L10 -12 L16 10 L22 -12 M30 -12 L28 10"/></g>';
  return [scrawl(pen), pen.at(1.6, 0.985, patch), pen.at(-1.34, 0.835, tag)].join('');
}

const splash = '<g fill="none" stroke="#a9a08c" stroke-width="9"><path d="M-120 30 Q-60 -60 0 10 T120 -20"/><path d="M-90 60 L-40 20 M20 66 L70 8"/></g><g fill="#8f8a72"><circle cx="-60" cy="-26" r="13"/><circle cx="64" cy="40" r="17"/></g>';

export function buildScavengerTextures() {
  return buildHellaSurfaces({
    body: paint({ tint: [0.038, 0.027, 0.029], under: [0.14, 0.085, 0.055], rough: 0.4, metal: 0.4, chips: 0.6, seed: 61, grime: 0.25 }),
    doors: paint({ tint: [0.125, 0.09, 0.066], under: [0.06, 0.04, 0.03], rough: 0.38, metal: 0.55, chips: 0.4, seed: 62, grime: 0.2 }),
    hood: paint({ tint: camouflage([[0.04, 0.042, 0.022], [0.018, 0.017, 0.013], [0.035, 0.055, 0.062]], 12), under: [0.15, 0.08, 0.045], rough: 0.45, metal: 0.2, chips: 0.65, seed: 63, grime: 0.25 }),
    skirt: paint({ tint: [0.036, 0.032, 0.03], under: [0.11, 0.1, 0.09], rough: 0.5, metal: 0.2, chips: 0.45, seed: 64, grime: 0.2 }),
    line: plain([0.1, 0.092, 0.086], 0.42, 0.5, 65, 0.06, 0.6),
    face: plain([0.075, 0.057, 0.04], 0.42, 0.6, 66, 0.07, 0.6),
    frame: plain([0.24, 0.215, 0.185], 0.36, 0.8, 67, 0.05, 0.6),
    handle: plain([0.075, 0.07, 0.066], 0.34, 0.6, 68, 0.05),
    steel: plain([0.026, 0.022, 0.02], 0.5, 0.45, 69, 0.08), rim: plain([0.12, 0.062, 0.04], 0.62, 0.4, 70, 0.15, 0.2),
  }, { rust: { amount: 0.95, specks: 0.8, colors: [[66, 40, 26], [118, 78, 50]], seed: 23 }, side: marks, hood: onHood(-1.9, -0.05, splash), fade: 0.55 });
}
