// 큐비의 표면 질감: 잿빛 수지 덮개, 검은 몸체, 고무 손잡이, 강철, 누런 표시 칠, 푸른 불빛, 직접 그린 각인
import sharp from 'sharp';
import { paint } from './grit-textures.mjs';
import { sandRubber } from './metel-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake } from './texture-tools.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 640, 110], art: [0, 130, 1024, 440], crest: [0, 590, 400, 400], band: [420, 590, 600, 160] };

export const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/** 각인 모음 한 장. more 는 변형 모델이 더 그려 넣는 그림, ink 는 제조사 이름의 색 */
export const decals = (more = '', ink = '#aeb4b0') =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <g fill="${ink}" fill-opacity="0.85"><path d="M10 14H60V30H28V80H60V96H10Z"/><text ${FONT} font-size="96" transform="translate(96 90) scale(1.1 1)">TSUNAMI</text></g>${more}</svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();

/** 스스로 빛나는 작은 등 */
export async function lamp(color) {
  const { color: image, orm, normal } = await bake(32, 32, 1, () => ({ color, ao: 1, roughness: 0.3, metalness: 0, height: 0 }));
  return { color: image, orm, normal, glow: image };
}

let common;
/** 각인을 뺀 나머지 표면. 변형 모델은 여기에 제 색을 덧붙인다. 한 번 구운 것을 다시 쓴다 */
export const commonTextures = () => (common ??= bakeCommon());
async function bakeCommon() {
  const [body, frame, stock, grip, magazine, block, dark, edge, steel, bright, accent, led, laser] = await Promise.all([
    matte([0.077, 0.08, 0.069], 0.3, 251), matte([0.036, 0.039, 0.039], 0.35, 40), matte([0.04, 0.043, 0.044], 0.3, 84),
    sandRubber([0.095, 0.099, 0.099]), matte([0.06, 0.063, 0.063], 0.35, 77), matte([0.027, 0.029, 0.03], 0.35, 58),
    matte([0.011, 0.012, 0.013], 0.4, 12), matte([0.2, 0.21, 0.205], 0.7, 31), satin([0.17, 0.175, 0.178], 0.9, 0.34, 19),
    satin([0.56, 0.57, 0.56], 0.95, 0.26, 9), paint([0.44, 0.46, 0.02], 35), lamp([0.03, 0.28, 0.5]), lamp([0.5, 0.008, 0.008]),
  ]);
  return { body, frame, stock, grip, magazine, block, dark, edge, steel, bright, accent, led, laser };
}

export async function buildKyubiTextures() {
  const [surfaces, decal] = await Promise.all([commonTextures(), decals()]);
  return { ...surfaces, decal };
}
