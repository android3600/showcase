// 펜리르의 표면 질감: 손때 묻은 붉은 칠과 지워진 글씨. 나머지는 사라토가와 같다
import sharp from 'sharp';
import { paint } from './grit-textures.mjs';
import { buildSaratogaTextures } from './saratoga-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, name: [0, 0, 1024, 160], fang: [0, 180, 160, 160] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/** 형판을 대고 뿌린 글씨. 그림에서 읽히지 않는 글자라 이름을 새로 적었다 */
export function decals(ink = '#241d17') {
  const { size } = DECALS;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" fill="${ink}">
    <defs>
      <filter id="wear" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.035 0.05" numOctaves="4" seed="11"/>
        <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -8 5.1" result="n"/><feComposite in="SourceGraphic" in2="n" operator="in"/></filter>
      <mask id="bridge"><path d="M0 0H1024V160H0Z" fill="#fff"/><path d="M0 74H1024V84H0Z" fill="#000"/></mask>
    </defs>
    <g filter="url(#wear)" mask="url(#bridge)"><text ${FONT} font-size="176" transform="translate(20 142) scale(1.36 1)" letter-spacing="8">FENRIR</text></g>
    <g filter="url(#wear)"><path d="M80 190L150 330H10ZM80 236L52 306H108Z" fill-rule="evenodd"/></g>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer();
}

export async function buildFenrirTextures() {
  const [{ green: _green, ...common }, red, decal] = await Promise.all([buildSaratogaTextures(), paint([0.098, 0.012, 0.014], 222), decals()]);
  return { ...common, red, decal };
}
