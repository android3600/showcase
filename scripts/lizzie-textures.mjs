// 리지의 표면 질감: 반들거리는 자줏빛 칠, 검은 슬라이드와 탄창 받침, 손잡이의 둥근 스티커
import sharp from 'sharp';
import { matte, pebbles } from './nue-textures.mjs';
import { bake, clamp, layered, scuffs } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 금속 가루가 섞인 자줏빛 칠. 잔 긁힘만 옅게 있다 */
async function purplePaint() {
  const size = 1024;
  const scratch = await scuffs(size, 60, 29);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const fleck = layered(u * 240, v * 240, 2, 240, 240);
    const s = scratch(x, y);
    const tone = 0.88 + 0.16 * cloud + 0.12 * (fleck - 0.5);
    return {
      color: [0.25 * tone + 0.12 * s, 0.014 * tone + 0.06 * s, 0.29 * tone + 0.12 * s],
      ao: 1,
      roughness: clamp(0.32 + 0.12 * (cloud - 0.5) + 0.08 * s),
      metalness: 0.45,
      height: 0.05 * fleck - 0.3 * s,
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024, sticker: [0, 0, 720, 720], marks: [0, 740, 480, 240], stamp: [740, 0, 200, 200], arrow: [740, 220, 200, 200], maker: [500, 740, 480, 80],
};

/** 원 둘레를 따라 한 글자씩 돌려 놓는다. 각도는 위쪽이 0 이고 시계 방향이다 */
const around = (text, from, step, radius) => [...text].map((letter, i) =>
  `<text transform="rotate(${from + i * step}) translate(0 ${-radius})" text-anchor="middle">${letter}</text>`).join('');

/** 양 갈래 머리에 방망이를 멘 만화풍 인물. 원본은 작아서 읽히지 않아 새로 그렸다 */
const girl = () => `<g stroke="#241a22" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
  <path d="M-172 -196 L-150 -214 L64 96 L46 108 Z" fill="#8d4350"/>
  <path d="M-150 206 C-160 120 -110 84 -52 74 H52 C110 84 160 120 150 206 C90 232 -90 232 -150 206 Z" fill="#2f97a3"/>
  <path d="M-34 76 L0 132 L34 76 L26 216 H-26 Z" fill="#d8437f"/>
  <path d="M-52 74 L-34 76 L-4 140 L-50 128 Z M52 74 L34 76 L4 140 L50 128 Z" fill="#46b6bf"/>
  <path d="M-24 50 H24 V84 L0 100 L-24 84 Z" fill="#eebfa6"/>
  <path d="M-92 -78 C-166 -112 -190 -20 -160 56 C-150 84 -128 96 -112 106 C-122 60 -92 20 -84 -30 Z" fill="#ecc88a"/>
  <path d="M92 -78 C166 -112 190 -20 160 56 C150 84 128 96 112 106 C122 60 92 20 84 -30 Z" fill="#ecc88a"/>
  <path d="M-84 -84 V-30 C-84 40 -46 70 0 72 C46 70 84 40 84 -30 V-84 Z" fill="#f6cfb6"/>
  <path d="M-94 -14 C-104 -104 -56 -146 0 -146 C56 -146 104 -104 94 -14 C78 -30 70 -48 66 -66 C30 -48 -26 -48 -60 -72 C-66 -46 -78 -28 -94 -14 Z" fill="#f3d49a"/>
  <path d="M-106 -92 L-84 -62 M106 -92 L84 -62" stroke="#d8437f" stroke-width="20"/>
  <path d="M-58 -14 C-50 -30 -28 -30 -20 -14 M20 -14 C28 -30 50 -30 58 -14" fill="none" stroke-width="9"/>
  <g stroke="none"><circle cx="-39" cy="-4" r="14" fill="#5a2a6a"/><circle cx="39" cy="-4" r="14" fill="#5a2a6a"/>
    <circle cx="-34" cy="-9" r="5" fill="#fff"/><circle cx="44" cy="-9" r="5" fill="#fff"/>
    <circle cx="-56" cy="22" r="12" fill="#ee8f97"/><circle cx="56" cy="22" r="12" fill="#ee8f97"/></g>
  <path d="M-20 32 C-6 46 12 44 24 28" fill="none" stroke="#a3264c"/>
  <path d="M-150 206 C-160 160 -120 130 -86 134 C-62 138 -58 160 -72 176 L-110 214 Z" fill="#46b6bf"/>
</g>`;

/** 스티커와 옆면의 작은 글자를 모두 직접 그린다. 게임 이미지는 쓰지 않는다 */
function decals() {
  const { size, marks, stamp, arrow, maker } = DECALS;
  const at = ([x, y]) => `transform="translate(${x} ${y})"`;
  const pale = '#e6c6ea';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" font-family="Liberation Sans, Arial, sans-serif" font-weight="700">
    <g transform="translate(360 360)">
      <circle r="354" fill="#d5dcd8"/><circle r="340" fill="none" stroke="#a9b3ae" stroke-width="5"/>
      <g fill="#20262a" font-size="82">${around('MOXES', 24, 17, 262)}${around('BITES', 124, 16, 262)}${around('BACK', 222, 17, 262)}${around('***', 291, 15, 262)}</g>
      <g transform="translate(0 6) scale(0.98)">${girl()}</g>
    </g>
    <g ${at(marks)}><path d="M292 36H456V74H292Z" fill="#d78a2c"/><path d="M308 92H456V122H308Z" fill="${pale}"/>
      <path d="M308 126H456V140H300Z" fill="#2a0a2e"/>
      <g stroke="${pale}" fill="none" opacity="0.75"><path d="M20 137H288" stroke-width="5"/><path d="M96 52H210" stroke-width="7" stroke-dasharray="26 8 44 6"/></g>
      <text x="96" y="204" font-size="44" fill="${pale}" opacity="0.8">M-76E</text></g>
    <g ${at(stamp)}><path d="M10 40H190V160H10Z" fill="${pale}"/><path d="M34 136V64L62 104L90 64V136M112 64H166M112 100H166M112 136H166" fill="none" stroke="#5b1763" stroke-width="16"/></g>
    <g ${at(arrow)}><path d="M14 14H186V186H14Z" fill="none" stroke="#4a1052" stroke-width="14"/><path d="M52 66H148L100 142Z" fill="#4a1052"/></g>
    <text ${at(maker)} x="240" y="62" text-anchor="middle" font-size="66" fill="#8b918e">MILITECH</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 92 }).toBuffer();
}

export async function buildLizzieTextures() {
  const [paint, slide, dark, steel, grip, decal] = await Promise.all([
    purplePaint(), matte([0.05, 0.055, 0.052], 0.7, 41), matte([0.024, 0.026, 0.026], 0.6, 23),
    plainMetal([0.36, 0.38, 0.37], 0.34, 9), pebbles(1.1), decals(),
  ]);
  return { paint, slide, dark, steel, grip, decal };
}
