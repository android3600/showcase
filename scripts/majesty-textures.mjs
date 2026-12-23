// 여왕 폐하의 표면 질감: 유니티의 질감에 어두운 약실과 새 각인을 쓴다
import sharp from 'sharp';
import { frame, grip, plainMetal, slide } from './unity-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소). caliber 는 유니티와 같은 자리여야 한다 */
export const DECALS = {
  size: 512, logo: [0, 0, 512, 112], plate: [0, 124, 512, 54], laser: [0, 190, 300, 96], caliber: [0, 360, 512, 130],
};

/** 글자와 문양을 직접 그린 각인. 게임 이미지는 쓰지 않는다 */
function decals() {
  const { size, logo, plate, laser, caliber } = DECALS;
  const font = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="700"';
  const at = ([x, y]) => `transform="translate(${x} ${y})"`;
  const fit = (width) => `textLength="${width}" lengthAdjust="spacingAndGlyphs"`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <g ${at(logo)} fill="#b4b6bb">
      <path d="M4 6 h100 v100 h-100 z M54 24 L86 56 L54 88 L22 56 z" fill-rule="evenodd"/>
      <text x="124" y="66" font-size="66" font-style="italic" ${fit(376)} ${font}>MAJESTY</text>
      <rect x="124" y="84" width="250" height="10"/>
    </g>
    <g ${at(plate)}>
      <rect x="3" y="3" width="506" height="48" rx="6" fill="#0d0e10" fill-opacity="0.55" stroke="#8d9096" stroke-width="3"/>
      <text x="256" y="39" text-anchor="middle" font-size="34" ${fit(470)} ${font} fill="#8d9096">CONSTITUTIONAL ARMS</text>
    </g>
    <g ${at(laser)} fill="#9a9da3" ${font}>
      <text x="4" y="42" font-size="42" ${fit(290)}>LASER UNIT</text>
      <text x="4" y="84" font-size="32" ${fit(200)}>CLASS II</text>
    </g>
    <text x="256" y="${caliber[1] + 98}" text-anchor="middle" font-size="96" ${fit(440)} ${font} fill="#c9ccd0">CAL .45</text>
  </svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildMajestyTextures() {
  const [frameMaps, slideMaps, gripMaps, steelMaps, darkMaps, decal] = await Promise.all([
    frame(), slide(), grip(), plainMetal([0.34, 0.345, 0.36], 0.28, 4), plainMetal([0.075, 0.076, 0.082], 0.36, 6), decals(),
  ]);
  return { frame: frameMaps, slide: slideMaps, grip: gripMaps, steel: steelMaps, dark: darkMaps, decal };
}
