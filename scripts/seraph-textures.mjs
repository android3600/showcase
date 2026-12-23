// 세라프의 표면 질감: 검은 몸체, 금빛 슬라이드, 벌집무늬 손잡이, 직접 그린 수녀 그림
import sharp from 'sharp';
import { bake, clamp, layered, mix, scuffs, smooth } from './texture-tools.mjs';
import { frame, plainMetal } from './unity-textures.mjs';

/** 앞뒤로 결이 난 금. 오목한 자리처럼 군데군데 올리브빛으로 그을려 있다 */
async function gold() {
  const size = 1024;
  const scratch = await scuffs(size, 70, 17);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const brushed = layered(u * 4, v * 160, 3, 4, 160);
    const patina = smooth(layered(u * 4 + 1, v * 5, 4, 4, 5), 0.5, 0.8);
    const s = scratch(x, y);
    const tone = 0.94 + 0.12 * brushed + 0.12 * s;
    return {
      color: [[0.68, 0.4], [0.45, 0.3], [0.13, 0.09]].map(([bright, dull]) => mix(bright, dull, patina) * tone),
      ao: 1,
      roughness: clamp(0.33 + 0.12 * (brushed - 0.5) + 0.1 * patina),
      metalness: 1,
      height: 0.14 * brushed - 0.4 * s,
    };
  });
}

/** 자줏빛 벌집무늬 손잡이 판 */
function honeycomb() {
  const size = 512;
  const [columns, rows] = [18, 10]; // 가로와 세로로 반복되는 수. 육각형 두 개가 한 묶음이다
  const ratio = columns / rows; // 정육각형(√3)에 가까운 비율
  /** 육각형 가운데 0, 변 0.5 */
  const reach = (dx, dy) => Math.max(Math.abs(dx), Math.abs(dx) / 2 + Math.abs(dy) * ratio / 2);
  const wrap = (t) => t - Math.round(t);
  return bake(size, size, 2.2, (x, y) => {
    const [u, v] = [x / size, y / size];
    const [a, b] = [u * columns, v * rows];
    const edge = Math.min(reach(wrap(a), wrap(b)), reach(wrap(a + 0.5), wrap(b + 0.5)));
    const cell = 1 - smooth(edge, 0.36, 0.49);
    const cloud = layered(u * 6, v * 6, 4, 6, 6);
    const tone = mix(0.3, 1, cell) * (0.85 + 0.3 * cloud);
    return {
      color: [0.2 * tone, 0.014 * tone, 0.05 * tone],
      ao: mix(0.6, 1, cell),
      roughness: clamp(0.42 + 0.2 * (cloud - 0.5) + 0.2 * (1 - cell)),
      metalness: 0.1,
      height: 2.4 * cell,
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 2048, vine: [0, 0, 2048, 160], nun: [0, 180, 740, 1836], emblem: [800, 180, 340, 340], caliber: [1180, 180, 512, 130],
};

const at = ([x, y]) => `transform="translate(${x} ${y})"`;
/** 가운데 세로선으로 접은 짝을 함께 그린다 */
const mirrored = (content, axis) => `${content}<g transform="translate(${2 * axis} 0) scale(-1 1)">${content}</g>`;

/** 슬라이드 옆면에 새긴 덩굴무늬: 물결 줄기마다 말린 덩굴과 잎이 난다 */
function vine() {
  const step = 128;
  const waves = Array.from({ length: 15 }, (_, i) => {
    const flip = i % 2 ? -1 : 1;
    return `<g transform="translate(${64 + i * step} 80) scale(1 ${flip})">
      <path d="M0 0 C22 -58 92 -62 104 -22 C110 6 74 18 66 -4 C62 -18 78 -26 84 -14"/>
      <path d="M0 0 C34 -6 70 22 ${step} 0" stroke-width="7"/>
      <g stroke="none">
        <path d="M30 -38 C20 -62 34 -72 48 -70 C44 -58 42 -48 30 -38 z"/>
        <path d="M46 8 C48 34 66 46 88 44 C82 24 66 12 46 8 z"/>
        <path d="M22 4 C12 26 18 44 34 56 C40 36 36 18 22 4 z"/>
        <circle cx="100" cy="34" r="6"/>
      </g>
    </g>`;
  }).join('');
  const draw = (ink) => `<g fill="none" stroke="${ink}" stroke-width="12" stroke-linecap="round"><g fill="${ink}">
    ${waves.replaceAll('<path d="M0 0', '<path fill="none" d="M0 0')}</g></g>`;
  // 파낸 것처럼 보이게 밝은 획을 살짝 어긋나게 깐다
  return `<g ${at(DECALS.vine)}><g transform="translate(2 3)" opacity="0.3">${draw('#ffe9a6')}</g>${draw('#120d04')}</g>`;
}

/** 타원 둘레를 따라 도는 금빛 잎 장식 */
function leaves() {
  const count = 26;
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI;
    const [x, y] = [250 + 186 * Math.sin(angle), 620 - 352 * Math.cos(angle)];
    const lean = (Math.atan2(Math.sin(angle) / 186, Math.cos(angle) / 352) * 180) / Math.PI;
    const turn = Math.sin(angle) < 0 ? -1 : 1;
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${lean.toFixed(1)}) scale(${turn} 1)">
      <path d="M-26 8 C-34 -26 -10 -56 22 -52 C40 -48 42 -24 24 -22 C14 -22 12 -34 20 -36 C2 -40 -8 -18 6 8 z"
        fill="url(#gilt)" stroke="#3a1c06" stroke-width="4"/>
      <path d="M-14 2 C-18 -22 -6 -38 10 -42" fill="none" stroke="#fff0b4" stroke-width="4" stroke-linecap="round"/>
    </g>`;
  }).join('');
}

const rose = (x, y, r) => `<g transform="translate(${x} ${y}) scale(${r / 40})" stroke="#3c0508" stroke-width="4">
  ${[0, 72, 144, 216, 288].map((a) => `<circle r="22" transform="rotate(${a}) translate(0 -20)" fill="#a8141d"/>`).join('')}
  <circle r="20" fill="#cf2a2c"/><path d="M-10 2 C-8 -12 10 -12 10 0 C10 10 -4 10 -3 1" fill="none" stroke="#5d090d"/></g>`;

const crown = () => `<g stroke="#3a1c06" stroke-width="5" stroke-linejoin="round">
  <path d="M150 232 L128 118 L190 170 L250 78 L310 170 L372 118 L350 232 C290 212 210 212 150 232 z" fill="url(#gilt)"/>
  <path d="M150 232 C210 212 290 212 350 232 L346 258 C290 238 210 238 154 258 z" fill="#b3202a"/>
  ${[[128, 112, 13], [250, 70, 16], [372, 112, 13]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffe28a"/>`).join('')}
  <path d="M250 142 l14 24 l-14 24 l-14 -24 z" fill="#c4202c"/>
  <path d="M250 54 V18 M236 32 H264" fill="none" stroke="#f3c34f" stroke-width="9"/></g>`;

const heart = () => `<g stroke="#3a0a06" stroke-width="5" stroke-linejoin="round">
  <path d="M250 1030 C214 994 232 966 246 936 C250 960 262 960 262 938 C286 968 288 996 250 1030 z" fill="#f08a1e"/>
  <path d="M250 1142 C176 1090 170 1012 214 1002 C236 998 248 1014 250 1026 C252 1014 264 998 286 1002 C330 1012 324 1090 250 1142 z" fill="#c21a22"/>
  <path d="M206 1034 C206 1022 212 1016 222 1016" fill="none" stroke="#ff9a8a" stroke-width="7" stroke-linecap="round"/>
  <path d="M186 1062 C220 1082 280 1082 314 1062" fill="none" stroke="#e8c04c" stroke-width="8" stroke-dasharray="12 7"/></g>`;

/** 눈을 감고 두 손을 모은 수녀. 좌우 대칭인 부분은 왼쪽만 그려 접는다 */
function sister() {
  const rays = Array.from({ length: 36 }, (_, i) =>
    `<path d="M-5 -122 L0 ${i % 2 ? -196 : -240} L5 -122 z" transform="rotate(${i * 10})"/>`).join('');
  return `
    <g transform="translate(250 490)" fill="#f2b93c" opacity="0.8">${rays}</g>
    <circle cx="250" cy="490" r="124" fill="#e9aa30" stroke="#6b3a08" stroke-width="5"/>
    <circle cx="250" cy="490" r="108" fill="none" stroke="#fff0b0" stroke-width="5" stroke-dasharray="3 10" stroke-linecap="round"/>
    <path d="M250 384 C176 384 158 452 160 520 C160 590 132 640 96 690 C70 740 62 830 60 1000 H440 C438 830 430 740 404 690
      C368 640 340 590 340 520 C342 452 324 384 250 384 z" fill="url(#habit)" stroke="#060406" stroke-width="5"/>
    ${mirrored(`<path d="M196 424 C172 470 184 560 150 640 C134 680 112 720 104 780" fill="none" stroke="#5b5268" stroke-width="6" stroke-linecap="round"/>
      <path d="M140 720 C120 780 116 860 112 960 M176 850 C168 900 168 940 166 980" fill="none" stroke="#443c50" stroke-width="5" stroke-linecap="round"/>`, 250)}
    <path d="M250 404 C194 404 182 456 186 520 C188 580 176 620 150 660 C190 712 310 712 350 660 C324 620 312 580 314 520
      C318 456 306 404 250 404 z" fill="url(#linen)" stroke="#4a4038" stroke-width="4"/>
    <path d="M250 434 C212 434 202 470 204 510 C206 552 226 588 250 592 C274 588 294 552 296 510 C298 470 288 434 250 434 z" fill="url(#skin)" stroke="#5b2e1c" stroke-width="4"/>
    ${mirrored(`<path d="M214 508 C222 518 234 518 241 509" fill="none" stroke="#2a130c" stroke-width="5" stroke-linecap="round"/>
      <path d="M212 487 C220 479 232 479 240 485" fill="none" stroke="#53291a" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="220" cy="534" rx="11" ry="8" fill="#d9644e" opacity="0.35"/>
      <path d="M196 604 C202 636 200 652 190 676" fill="none" stroke="#a89c8c" stroke-width="4" stroke-linecap="round"/>`, 250)}
    <path d="M250 500 C248 520 242 530 244 536 C248 541 254 540 257 536" fill="none" stroke="#8a4a32" stroke-width="4" stroke-linecap="round"/>
    <path d="M234 558 C242 552 247 552 250 555 C253 552 258 552 266 558 C258 568 242 568 234 558 z" fill="#a8262c"/>
    ${mirrored(`<path d="M96 900 C120 830 170 800 226 800 L240 868 C196 880 160 912 140 960 z" fill="#17131c" stroke="#5b5268" stroke-width="5"/>
      <path d="M214 802 L240 790 L248 868 L228 878 z" fill="#ece4d4" stroke="#4a4038" stroke-width="4"/>
      <path d="M249 700 C238 704 232 740 228 770 C224 796 226 822 236 840 L249 842 z" fill="url(#skin)" stroke="#5b2e1c" stroke-width="4"/>
      <path d="M239 736 C236 760 235 780 237 800" fill="none" stroke="#a56a4c" stroke-width="3"/>`, 250)}
    <path d="M214 818 C196 880 220 930 250 944 C280 930 304 880 286 818" fill="none" stroke="#e8b84a" stroke-width="9" stroke-dasharray="1 13" stroke-linecap="round"/>
    <path d="M250 944 V1000 M232 962 H268" stroke="#f3c34f" stroke-width="10"/>`;
}

function nun() {
  const oval = 'cx="250" cy="620" rx="180" ry="344"';
  return `<defs>
    <linearGradient id="gilt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="0.5" stop-color="#d9932a"/><stop offset="1" stop-color="#8a4a10"/></linearGradient>
    <linearGradient id="habit" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2b2534"/><stop offset="0.5" stop-color="#15111a"/><stop offset="1" stop-color="#0b090e"/></linearGradient>
    <linearGradient id="linen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#cfc3b0"/></linearGradient>
    <linearGradient id="skin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f6d2b0"/><stop offset="1" stop-color="#d59a74"/></linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.32" r="0.7"><stop offset="0" stop-color="#d8812a"/><stop offset="0.6" stop-color="#7a2a16"/><stop offset="1" stop-color="#2c0a10"/></radialGradient>
    <clipPath id="oval"><ellipse ${oval}/></clipPath></defs>
  <g ${at(DECALS.nun)}><g transform="scale(1.48)">
    ${leaves()}
    <ellipse ${oval} fill="url(#glow)"/><g clip-path="url(#oval)">${sister()}</g>
    <ellipse ${oval} fill="none" stroke="#3a1c06" stroke-width="24"/>
    <ellipse ${oval} fill="none" stroke="url(#gilt)" stroke-width="16"/>
    <ellipse ${oval} fill="none" stroke="#fff3c0" stroke-width="3"/>
    ${crown()}${rose(150, 984, 46)}${rose(350, 984, 46)}${rose(112, 916, 32)}${rose(388, 916, 32)}${heart()}
  </g></g>`;
}

/** 몸체 옆면의 둥근 문양: 여섯 날개를 단 별. 이름(세라핌)에서 따와 직접 그렸다 */
function emblem() {
  const wing = '<path d="M0 -30 C-34 -58 -26 -96 0 -118 C26 -96 34 -58 0 -30 z M0 -44 V-100"/>';
  return `<g ${at(DECALS.emblem)} fill="none" stroke="#b9bcc2" stroke-width="7" opacity="0.6">
    <circle cx="170" cy="170" r="160"/><circle cx="170" cy="170" r="138" stroke-width="12" stroke-dasharray="4 10"/>
    <g transform="translate(170 170)" stroke-width="6">${[0, 60, 120, 180, 240, 300].map((a) => `<g transform="rotate(${a})">${wing}</g>`).join('')}
      <circle r="20" fill="#b9bcc2"/></g></g>`;
}

const caliber = () => `<text ${at(DECALS.caliber)} x="256" y="98" text-anchor="middle" font-size="96" textLength="440"
  lengthAdjust="spacingAndGlyphs" font-family="Liberation Sans, Arial, sans-serif" font-weight="700" fill="#f4e6bd">CAL .45</text>`;

/** 그림과 각인을 모두 직접 그린다. 게임 이미지는 쓰지 않는다 */
const decals = () => sharp(Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">${vine()}${nun()}${emblem()}${caliber()}</svg>`,
)).ensureAlpha().webp({ quality: 90 }).toBuffer();

export async function buildSeraphTextures() {
  const [body, goldMaps, grip, dark, chamber, lip, copper, decal] = await Promise.all([
    frame(), gold(), honeycomb(), plainMetal([0.06, 0.06, 0.065], 0.32, 6), plainMetal([0.62, 0.5, 0.26], 0.24, 4),
    plainMetal([0.5, 0.48, 0.46], 0.28, 9), plainMetal([0.55, 0.23, 0.13], 0.26, 5), decals(),
  ]);
  return { body, gold: goldMaps, grip, dark, chamber, lip, copper, decal };
}
