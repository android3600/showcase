// SOR-22 의 표면 질감: 밝은 강철 덮개, 잿빛 몸체, 무광 손잡이, 놋쇠 탄, 각인
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 640, 340], mark: [660, 0, 260, 260] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/** 앞덮개의 둥근 표식과 이름, 손잡이의 세모 표식. 직접 그렸고 게임 이미지는 쓰지 않는다 */
export const markings = (ink = '#d5d8d5') => `<g fill="${ink}" fill-opacity="0.88">
    <path d="M110 10H262A112 112 0 0 0 262 222H110A106 106 0 0 1 110 10ZM378 10H530A106 106 0 0 1 530 222H378A112 112 0 0 0 378 10Z"/>
    <circle cx="320" cy="116" r="50"/>
    <text ${FONT} font-size="70" transform="translate(14 318) scale(1.08 1)">MIDNIGHT ARMS</text>
    <path d="M900 20V240L850 190L820 120ZM800 140L835 222L700 240Z"/>
  </g>`;

/** 각인 그림을 투명한 딱지 모음으로 만든다 */
export const drawDecals = (size, body) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${body}</svg>`)).webp({ quality: 90 }).toBuffer();

export async function buildSor22Textures() {
  const [cover, steel, body, frame, housing, edge, dark, brass, decal] = await Promise.all([
    satin([0.3, 0.306, 0.3], 0.6, 0.42, 401),
    satin([0.42, 0.43, 0.43], 0.95, 0.28, 402),
    satin([0.082, 0.087, 0.081], 0.6, 0.42, 403),
    satin([0.055, 0.057, 0.056], 0.4, 0.5, 404),
    satin([0.036, 0.037, 0.038], 0.6, 0.38, 405),
    plainMetal([0.2, 0.205, 0.2], 0.36, 406),
    matte([0.012, 0.012, 0.013], 0.4, 407),
    plainMetal([0.62, 0.42, 0.14], 0.26, 408),
    drawDecals(DECALS.size, markings()),
  ]);
  return { cover, steel, body, frame, housing, edge, dark, brass, decal };
}
