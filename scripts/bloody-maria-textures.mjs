// 블러디 마리아의 표면 질감: 윗면과 옆면에 덕지덕지 붙인 만화 종이. 모든 그림은 직접 그렸고 게임 이미지는 쓰지 않는다
import { commonTextures, drawDecals } from './tactician-textures.mjs';

/** 그림 모음의 자리 [왼쪽, 위, 폭, 높이] (화소). stripA 는 윗면 뒤쪽, B 와 C 는 앞쪽의 오른편과 왼편 */
export const DECALS = { size: 2048, stripA: [0, 0, 2048, 225], stripB: [0, 240, 2048, 225], stripC: [0, 480, 2048, 225], side: [0, 720, 1560, 514] };
/** 그림 한 줄이 덮는 길이와 높이 (총 그림의 화소) */
export const STRIP = { width: 128.5, height: 14.1 };
/** 옆면 그림이 덮는 자리 (총 그림의 화소) */
export const SIDE = { left: 86, top: 67.6, width: 65, height: 21.4 };

const INK = '#191a1c';
const PAPER = '#c9c5b8';
const [RED, PINK, TEAL, BLUE, ORANGE, YELLOW, GREEN] = ['#972423', '#bf8a92', '#2b686b', '#4a5b88', '#b0703f', '#b8ad4a', '#5f7a59'];
const at = (x, y, size, body, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${body}</g>`;
const burst = (points, inner, fill) => `<polygon points="${Array.from({ length: points * 2 }, (_, i) => {
  const [r, angle] = [i % 2 ? inner : 1, (i * Math.PI) / points];
  return `${(r * Math.cos(angle)).toFixed(3)},${(r * Math.sin(angle)).toFixed(3)}`;
}).join(' ')}" fill="${fill}" stroke="${INK}" stroke-width="0.07" stroke-linejoin="round"/>`;

/** 꽃과 점으로 꾸민 설탕 해골. 반지름 1 안팎 */
const skull = (face = '#d8d5ca', petal = RED) => `<g stroke="${INK}" stroke-width="0.06" stroke-linejoin="round">
  <path d="M-0.86 -0.1C-0.86 -0.72 -0.46 -1 0 -1S0.86 -0.72 0.86 -0.1C0.86 0.22 0.72 0.36 0.54 0.46L0.46 0.94C0.2 1.06 -0.2 1.06 -0.46 0.94L-0.54 0.46C-0.72 0.36 -0.86 0.22 -0.86 -0.1Z" fill="${face}"/>
  ${[-0.38, 0.38].map((x) => `${Array.from({ length: 8 }, (_, i) => `<circle cx="${x + 0.27 * Math.cos(i * 0.785)}" cy="${-0.08 + 0.27 * Math.sin(i * 0.785)}" r="0.1" fill="${petal}"/>`).join('')}<circle cx="${x}" cy="-0.08" r="0.23" fill="${INK}"/>`).join('')}
  <path d="M0 0.12L0.11 0.36H-0.11Z" fill="${INK}"/><path d="M-0.42 0.58H0.42M-0.28 0.46V0.72M-0.1 0.46V0.74M0.1 0.46V0.74M0.28 0.46V0.72" fill="none"/>
  <path d="M0 -0.92L0.1 -0.68L0 -0.46L-0.1 -0.68Z" fill="${petal}"/><path d="M-0.3 -0.72Q-0.5 -0.66 -0.58 -0.46M0.3 -0.72Q0.5 -0.66 0.58 -0.46" fill="none"/></g>`;
const rose = (fill = RED) => `<g stroke="${INK}" stroke-width="0.09">${[0, 72, 144, 216, 288].map((turn) => `<ellipse cx="0" cy="-0.55" rx="0.5" ry="0.46" fill="${fill}" transform="rotate(${turn})"/>`).join('')}
  <circle r="0.5" fill="${fill}"/><path d="M-0.3 0.06Q0 -0.4 0.3 0.02Q0.1 0.36 -0.12 0.12Q0 -0.1 0.12 0.06" fill="none"/></g>`;
const leaf = `<path d="M0 0Q0.5 -0.5 1.3 0Q0.5 0.5 0 0ZM0 0H1.1M0.4 0L0.6 -0.2M0.7 0L0.9 -0.16M0.4 0L0.6 0.2" fill="${GREEN}" stroke="${INK}" stroke-width="0.07"/>`;
const glass = `<g stroke="${INK}" stroke-width="0.09" stroke-linejoin="round"><path d="M-0.6 -0.9H0.6L0.44 0.9H-0.44Z" fill="#b9cfcb"/><path d="M-0.55 -0.45H0.55L0.44 0.9H-0.44Z" fill="${RED}"/>
  <path d="M0.1 -0.5L0.5 -1.5M0.26 -0.5L0.62 -1.4" fill="none"/><path d="M0.2 -0.7Q0.7 -1.5 1.1 -1.2Q0.8 -0.8 0.3 -0.6Z" fill="${GREEN}"/><circle cx="-0.6" cy="-0.85" r="0.3" fill="${YELLOW}"/></g>`;
const lips = `<g stroke="${INK}" stroke-width="0.08"><path d="M-1 0Q-0.5 -0.6 -0.2 -0.44Q0 -0.3 0.2 -0.44Q0.5 -0.6 1 0Q0.4 0.7 0 0.66T-1 0Z" fill="${RED}"/><path d="M-0.8 0Q0 0.24 0.8 0Q0 -0.16 -0.8 0Z" fill="#dedacf"/></g>`;
const eye = `<g stroke="${INK}" stroke-width="0.09"><path d="M-1 0.1Q0 -0.9 1 0.1Q0 0.6 -1 0.1Z" fill="#dedacf"/><circle cy="0" r="0.34" fill="${BLUE}"/><circle r="0.14" fill="${INK}"/>
  <path d="M-0.9 -0.4Q0 -1.2 1 -0.5M-0.6 -0.3L-0.8 -0.6M-0.1 -0.44V-0.76M0.5 -0.3L0.7 -0.6" fill="none"/></g>`;
const bolt = `<path d="M-0.2 -1L0.5 -1L0.1 -0.2H0.6L-0.4 1L-0.1 0.1H-0.6Z" fill="${YELLOW}" stroke="${INK}" stroke-width="0.09"/>`;

/** 만화 한 칸. edge 는 위아래 기울기 */
const panel = (left, right, fill, body, lean = 1.2) => `<path d="M${left + lean} -1H${right + lean}L${right - lean} 16H${left - lean}Z" fill="${fill}" stroke="${INK}" stroke-width="0.35"/>${body}`;
const words = (text, x, y, size, fill, turn = 0) => `<text font-family="Liberation Sans, Arial, sans-serif" font-weight="bold" font-style="italic" font-size="${size}" fill="${fill}" stroke="${INK}"
  stroke-width="${size * 0.13}" stroke-linejoin="round" paint-order="stroke" transform="translate(${x} ${y}) rotate(${turn})">${text}</text>`;
const rays = (x, y, fill) => at(x, y, 13, Array.from({ length: 12 }, (_, i) => `<path d="M0 0L${Math.cos(i * 0.524).toFixed(3)} ${Math.sin(i * 0.524).toFixed(3)}L${Math.cos(i * 0.524 + 0.24).toFixed(3)} ${Math.sin(i * 0.524 + 0.24).toFixed(3)}Z" fill="${fill}"/>`).join(''));
const hatch = (left, right, top, step = 1) => `<path d="${Array.from({ length: Math.floor((right - left) / step) }, (_, i) => `M${left + i * step} ${top}l1.6 -3`).join('')}" stroke="${INK}" stroke-width="0.18" fill="none"/>`;

/** 아래가 톱니처럼 찢어진 종이. depth 는 찢긴 깊이 */
function torn(depth, seed) {
  const edge = Array.from({ length: 66 }, (_, i) => {
    const wave = Math.sin(i * 1.9 + seed) * 0.5 + Math.sin(i * 0.63 + seed * 2) * 0.5;
    return `L${128.5 - i * 1.98} ${(14.1 - depth * (0.55 + 0.45 * wave)).toFixed(2)}`;
  }).join('');
  return `M0 0H128.5${edge}L0 14Z`;
}

const stripA = [
  panel(-4, 13, PAPER, `${hatch(0, 12, 5)}${at(7, 9, 3.4, rose('#8d8a80'))}`),
  panel(13, 30, PINK, `<rect x="12" y="-1" width="20" height="17" fill="url(#dots)"/>${at(21.5, 8.4, 4.6, skull())}`),
  panel(30, 44, '#d8d5ca', `${at(37, 9, 3.6, rose())}${at(40, 10.6, 2.6, leaf, 20)}${at(33.6, 10.6, 2.6, leaf, 170)}`),
  panel(44, 61, PAPER, `${hatch(45, 60, 4)}${words('NO', 46.6, 11.6, 6.6, '#d8d5ca', -4)}${words('!', 56.6, 11.4, 7, RED)}`),
  panel(61, 77, '#d8d5ca', `<rect x="60" y="-1" width="18" height="17" fill="url(#dots)"/>${at(69, 8.8, 5, eye)}`),
  panel(77, 92, BLUE, `${rays(84.5, 8, '#8797bb')}${at(84.5, 8.6, 4.2, bolt)}`),
  panel(92, 110, PAPER, `${at(97.6, 9, 3.2, skull('#d8d5ca', '#77746b'))}${at(105, 9.4, 3, rose('#77746b'))}${hatch(93, 109, 4.6)}`),
  panel(110, 132, ORANGE, `${rays(120, 9, '#d9a06a')}${at(120, 8.6, 5, burst(9, 0.62, '#d8d5ca'))}${words('BAM', 115.6, 10.2, 4, RED, -6)}`),
].join('');
const FRONT = [
  panel(-2, 14, PAPER, `${at(6, 7.8, 4, glass)}${hatch(9, 13, 9)}`),
  panel(14, 30, PINK, `<rect x="13" y="-1" width="18" height="17" fill="url(#dots)"/>${at(22, 7.6, 4.6, lips, -8)}`),
  panel(30, 46, TEAL, `${rays(38, 8, '#5d9b9b')}${at(38, 7.6, 4, skull('#c3d2c9', PINK))}`),
  panel(46, 62, YELLOW, `${at(54, 7.6, 5, burst(8, 0.6, RED))}${at(54, 7.4, 2.6, skull())}`),
  panel(62, 112, '#d8d5ca', `<rect x="61" y="-1" width="52" height="17" fill="url(#dots)" opacity="0.45"/>${words('BLOODY MARIA', 63.8, 10.6, 6, RED, -1)}`),
  panel(112, 134, PAPER, `${at(119, 8, 2.8, rose(YELLOW))}${hatch(112, 128, 5)}`),
];
const stripB = FRONT.join('');
/** 왼편에서도 이름이 총구 쪽에 오게 칸의 차례를 바꾼다 */
const stripC = [[FRONT[5], -114], [FRONT[4], -48], ...FRONT.slice(0, 4).map((body) => [body, 66])]
  .reverse().map(([body, shift]) => `<g transform="translate(${shift} 0)">${body}</g>`).join('');

/** 옆면: 붉은 조각, 해골 분장을 한 마리아, 이파리 */
const side = `<path d="M86 66H152V90H86Z" fill="${PAPER}"/><path d="M86 66H152V90H86Z" fill="url(#dots)" opacity="0.5"/>
  ${at(95.6, 71, 3.6, rose('#8c3040'))}${at(101.4, 70, 2.4, rose(PINK))}${at(99, 73.6, 3, leaf, 20)}${at(90.6, 74.4, 2.6, leaf, 150)}
  <path d="M87 82L104.6 74.4L108 78L111 90H93Z" fill="${RED}" stroke="${INK}" stroke-width="0.6"/><path d="M97 79.6L105 86M101 77.6L107.6 83M93.6 82.4L100.6 87.8" stroke="#6b1013" stroke-width="0.8"/>
  <path d="M107 75L131 75L127.6 90H110.6Z" fill="#a9b9b4" stroke="${INK}" stroke-width="0.5"/>
  <path d="M107.8 90C105.6 80 110 74 118 73.6S131 80 128.6 90Z" fill="#14363e" stroke="${INK}" stroke-width="0.4"/>
  ${at(118, 82.6, 6, skull('#a8c3bf', TEAL))}${[[112, 77.4, RED], [116, 76.2, PINK], [120.4, 76.2, RED], [124.2, 77.6, PINK]].map(([x, y, fill]) => at(x, y, 1.9, rose(fill))).join('')}
  <path d="M130 75H146L141 90H127.4Z" fill="#9fa795" stroke="${INK}" stroke-width="0.4"/>
  ${[[131, 86, -30], [134, 81, 10], [135, 87, -12], [138, 84, -50], [131.6, 79.6, 0], [138, 78.4, 20]].map(([x, y, turn]) => at(x, y, 3.2, leaf, turn)).join('')}
  <path d="M142 66H152V90H139Z" fill="#d8d5ca" stroke="${INK}" stroke-width="0.4"/><path d="M144 87C149 84 143 81 146 78S144 73 148.6 70" stroke="${RED}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;

const DEFS = `<defs>
  <pattern id="dots" width="1.3" height="1.3" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="0.65" cy="0.65" r="0.24" fill="${INK}" fill-opacity="0.45"/></pattern>
  <clipPath id="edgeA"><path d="${torn(1.4, 1)}"/></clipPath><clipPath id="edgeB"><path d="${torn(4.6, 4)}"/></clipPath>
  <clipPath id="edgeS"><path d="M88.6 67.6H104V76.8H139.6V67.6H149.4V73L146 86.4L144.8 88.6L128 88L110.4 88.7L93.4 87.8L87.6 82.2L91 77.4Z"/></clipPath>
  <filter id="worn" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.02 0.035" numOctaves="5" seed="23"/>
    <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -11 8.3" result="n"/><feComposite in="SourceGraphic" in2="n" operator="in"/></filter></defs>`;

/** 자리 하나에 그림을 그린다. 좌표는 총 그림의 화소 */
const sheetOf = (name, box, clip, body) => {
  const [left, top, width, height] = DECALS[name];
  return `<g filter="url(#worn)"><svg x="${left}" y="${top}" width="${width}" height="${height}" viewBox="${box.join(' ')}" preserveAspectRatio="none"><g clip-path="url(#${clip})">${body}</g></svg></g>`;
};

export async function buildBloodyMariaTextures() {
  const strip = [0, 0, STRIP.width, STRIP.height];
  const [{ panel: _panel, ...common }, decal] = await Promise.all([
    commonTextures(),
    drawDecals(DECALS.size, `${DEFS}${sheetOf('stripA', strip, 'edgeA', stripA)}${sheetOf('stripB', strip, 'edgeB', stripB)}${sheetOf('stripC', strip, 'edgeB', stripC)}
      ${sheetOf('side', [SIDE.left, SIDE.top, SIDE.width, SIDE.height], 'edgeS', side)}`),
  ]);
  return { ...common, decal };
}
