// 에레보스의 표면 질감: 잿빛 몸체, 윤이 나는 검은 통, 닳은 은빛 레일, 직접 그린 표식
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 표식 모음에서 각 그림의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 512, emblem: [0, 0, 512, 128], rail: [0, 160, 512, 32] };

/** 겹친 활 모양 표식과 레일의 눈금. 모두 직접 그렸고 게임 이미지는 쓰지 않는다 */
function decals() {
  const arcs = [40, 66, 92].map((r) => `<path d="M${-r} 0A${r} ${r} 0 0 1 ${-r * 0.42} ${-r * 0.91}M${r} 0A${r} ${r} 0 0 0 ${r * 0.42} ${-r * 0.91}"/>`).join('');
  const marks = Array.from({ length: 5 }, (_, i) =>
    `<path d="M${14 + i * 102} 6h26M${66 + i * 102} 6l8 20" stroke-width="5"/>`).join('');
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <g transform="translate(256 116)" fill="none" stroke="#b4bab7" stroke-width="13">${arcs}<path d="M0 -84L20 -6H-20Z" fill="#b4bab7" stroke="none"/></g>
    <g transform="translate(0 160)" fill="none" stroke="#23282a">${marks}</g></svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildErebusTextures() {
  const [cover, tube, frame, panel, grip, plate, silver, pale, dark, decal] = await Promise.all([
    satin([0.105, 0.115, 0.111], 0.7, 0.4, 101),
    satin([0.04, 0.044, 0.045], 0.75, 0.3, 102),
    matte([0.043, 0.049, 0.052], 0.35, 103),
    matte([0.054, 0.063, 0.064], 0.3, 104),
    matte([0.047, 0.056, 0.056], 0.15, 105),
    matte([0.058, 0.061, 0.066], 0.45, 106),
    satin([0.58, 0.6, 0.6], 1, 0.26, 107),
    satin([0.42, 0.47, 0.455], 0.5, 0.36, 108),
    plainMetal([0.02, 0.021, 0.022], 0.45, 109),
    decals(),
  ]);
  return { cover, tube, frame, panel, grip, plate, silver, pale, dark, decal };
}
