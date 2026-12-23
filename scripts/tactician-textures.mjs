// 택티션의 표면 질감: 은빛 윗면, 숯빛 몸체, 검은 앞손잡이와 손잡이, 직접 그린 각인
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 110], model: [0, 120, 660, 110], name: [0, 240, 900, 120], emblem: [0, 380, 300, 300] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/** 제조사, 모델 번호, 이름, 둥근 표식. 직접 그렸고 게임 이미지는 쓰지 않는다 */
export function marks(name = 'TACTICIAN', model = 'M2038  CAL. 12') {
  const text = (words, size, x, y, width, opacity) =>
    `<g transform="translate(${x} ${y}) scale(${width} 1)"><text ${FONT} font-size="${size}" fill-opacity="${opacity}">${words}</text></g>`;
  const points = Array.from({ length: 10 }, (_, i) => {
    const [r, angle] = [i % 2 ? 36 : 88, (i * Math.PI) / 5 - Math.PI / 2];
    return `${150 + r * Math.cos(angle)},${530 + r * Math.sin(angle)}`;
  }).join(' ');
  return `<g fill="#b9bebd">${text('CONSTITUTIONAL ARMS', 76, 8, 82, 1.1, 0.75)}${text(model, 74, 8, 200, 1.05, 0.6)}${text(name, 112, 8, 340, 1.12, 0.7)}
    <g opacity="0.75"><circle cx="150" cy="530" r="128" fill="none" stroke="#b9bebd" stroke-width="16"/>
      <polygon points="${points}"/></g></g>`;
}

export const drawDecals = (size, body) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${body}</svg>`))
  .ensureAlpha().webp({ quality: 90 }).toBuffer();

/** 변형도 함께 쓰는 표면 */
export async function commonTextures() {
  const [steel, silver, trim, body, panel, shroud, cap, polymer, grip, barrel, dark] = await Promise.all([
    satin([0.33, 0.34, 0.35], 0.95, 0.3, 601), satin([0.5, 0.51, 0.52], 0.95, 0.28, 602), satin([0.3, 0.3, 0.295], 0.85, 0.34, 603),
    matte([0.075, 0.077, 0.082], 0.55, 604), matte([0.07, 0.066, 0.06], 0.5, 605), matte([0.06, 0.061, 0.064], 0.45, 606),
    matte([0.085, 0.088, 0.088], 0.3, 607), matte([0.045, 0.047, 0.048], 0.3, 608), matte([0.05, 0.052, 0.052], 0.1, 609),
    satin([0.19, 0.19, 0.195], 0.95, 0.3, 610), matte([0.012, 0.012, 0.013], 0.3, 611),
  ]);
  return { steel, silver, trim, body, panel, shroud, cap, polymer, grip, barrel, dark };
}

export async function buildTacticianTextures(name, model) {
  const [common, decal] = await Promise.all([commonTextures(), drawDecals(DECALS.size, marks(name, model))]);
  return { ...common, decal };
}
