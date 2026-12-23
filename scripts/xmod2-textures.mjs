// 렉싱턴 X-MOD2 의 표면 질감: 바랜 갈색 몸체 위의 깃발 도색, 금빛 부품, 매끈한 손잡이
import { body, decals, paintJob, stipple } from './lexington-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

const RED = '#a3203a';
const WHITE = '#e2ddd6';
const BLUE = '#27315f';

/** 다섯 갈래 별 */
const star = (cx, cy, r, fill) => `<polygon fill="${fill}" points="${Array.from({ length: 10 }, (_, i) => {
  const angle = (i * Math.PI) / 5 - Math.PI / 2;
  const d = i % 2 ? r * 0.42 : r;
  return `${(cx + d * Math.cos(angle)).toFixed(1)},${(cy + d * Math.sin(angle)).toFixed(1)}`;
}).join(' ')}"/>`;

/** 비스듬한 줄무늬. 가로 left~right 를 채운다 */
const stripes = (left, right, top, bottom, width, lean) => Array.from(
  { length: Math.ceil((right - left + lean) / width) },
  (_, i) => {
    const x = left + i * width;
    return `<path fill="${i % 2 ? WHITE : RED}" d="M${x} ${bottom} L${x + lean} ${top} h${width + 1} L${x + width + 1} ${bottom} z"/>`;
  },
).join('');

/** 옆모습 화소 좌표로 그린 깃발. 슬라이드에서 손잡이 어깨로 이어진다 */
const flag = () => `<defs>
    <clipPath id="top"><path d="M650 168 L668 142 L688 118 L1010 116 L960 134 L948 154 L880 158 L822 152 L806 176 L792 206 L778 236 L742 232 L712 240 L690 222 L664 214 z"/></clipPath>
    <clipPath id="tail"><path d="M548 206 L584 196 L590 236 L604 262 L588 300 L574 322 L578 352 L562 392 L552 366 L562 330 L542 296 L556 262 L538 236 z"/></clipPath>
  </defs>
  <g clip-path="url(#top)">${stripes(560, 1010, 110, 244, 34, 96)}
    <path fill="${BLUE}" d="M866 112 H1012 V160 H842 z"/>
    ${[[884, 128], [908, 143], [932, 126], [956, 142], [980, 127]].map(([x, y]) => star(x, y, 8, WHITE)).join('')}
  </g>
  <g clip-path="url(#tail)">${stripes(440, 640, 190, 400, 24, 150)}</g>
  <circle cx="716" cy="198" r="28" fill="${BLUE}"/><circle cx="716" cy="198" r="24" fill="none" stroke="${WHITE}" stroke-width="3"/>
  ${star(716, 198, 19, '#d9b14a')}
  <circle cx="662" cy="246" r="13" fill="${BLUE}"/>${star(662, 246, 10, WHITE)}`;

export async function buildXmod2Textures() {
  const [paint, bronze, bodyMaps, grip, gold, bracket, dark, steel, brass, decal] = await Promise.all([
    paintJob(flag(), [0.105, 0.088, 0.074], 0.95), body([1.2, 1, 0.84]), body(), stipple(0.18), plainMetal([0.46, 0.285, 0.095], 0.38, 15),
    plainMetal([0.17, 0.172, 0.165], 0.4, 3), plainMetal([0.035, 0.036, 0.038], 0.42, 6),
    plainMetal([0.5, 0.5, 0.5], 0.26, 9), plainMetal([0.5, 0.36, 0.15], 0.28, 4),
    decals({ model: 'X-MOD2', opacity: 0.5 }),
  ]);
  return { paint, bronze, body: bodyMaps, grip, gold, bracket, dark, steel, brass, decal };
}
