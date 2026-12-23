// 오스프레이의 표면 질감: 녹이 도는 잿빛 몸체, 검은 수지, 닦인 강철 총열, 탄창의 바랜 붉은 칠, 직접 그린 각인
import sharp from 'sharp';
import { paint } from './grit-textures.mjs';
import { sandRubber } from './metel-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, name: [0, 0, 160, 620], caution: [200, 0, 420, 150], calibre: [200, 180, 420, 90] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/** 탄창에 세로로 선 이름, 몸체의 작은 표지. 원본 글자는 읽히지 않아 새로 지었고 게임 이미지는 쓰지 않는다 */
export const labels = `<g fill="#aab09f">
    <text ${FONT} font-size="118" fill-opacity="0.75" transform="translate(124 606) rotate(-90) scale(1.18 1)">OSPREY</text>
    <g transform="translate(200 0)" fill-opacity="0.6">
      <text ${FONT} font-size="66" x="6" y="62">NOKOTA NDI</text>
      <path d="M6 84H414V94H6Z"/>
      <text ${FONT} font-size="38" x="6" y="138">HEAVY RIFLE  D-04</text>
    </g>
    <text ${FONT} font-size="62" fill-opacity="0.55" x="206" y="246">EXPLOSIVE</text>
  </g>`;

/** 각인 모음 한 장. more 는 변형 모델이 더 그려 넣는 그림 */
export const decals = (more = '', size = DECALS.size) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${labels}${more}</svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();

/** 각인을 뺀 나머지 표면 */
export async function commonTextures() {
  const [body, roof, polymer, grip, panel, magazine, rib, dark, edge, steel, bright, red, brass, glass] = await Promise.all([
    matte([0.062, 0.068, 0.066], 0.4, 61), matte([0.13, 0.139, 0.135], 0.55, 62), matte([0.04, 0.043, 0.042], 0.3, 63),
    sandRubber([0.034, 0.038, 0.036]), sandRubber([0.075, 0.084, 0.08]), matte([0.018, 0.019, 0.018], 0.35, 64),
    matte([0.03, 0.032, 0.029], 0.4, 65), matte([0.011, 0.012, 0.012], 0.4, 66), matte([0.2, 0.21, 0.205], 0.75, 67),
    satin([0.19, 0.195, 0.2], 0.95, 0.27, 68), satin([0.6, 0.61, 0.6], 0.95, 0.24, 69),
    paint([0.07, 0.012, 0.017], 70, { tint: [0.035, 0.03, 0.028], amount: 0.5 }), satin([0.52, 0.45, 0.25], 0.9, 0.3, 71),
    satin([0.2, 0.25, 0.04], 0.5, 0.12, 72),
  ]);
  return { body, roof, polymer, grip, panel, magazine, rib, dark, edge, steel, bright, red, brass, glass };
}

export async function buildOspreyTextures() {
  const [common, decal] = await Promise.all([commonTextures(), decals()]);
  return { ...common, decal };
}
