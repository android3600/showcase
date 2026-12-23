// 아라사카 카타나의 표면 질감: 한 가지 색으로 칠한 손잡이와 칼날, 직접 그린 각인
import sharp from 'sharp';
import { katanaSteel, facing } from './katana-tools.mjs';
import { satin, word } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 156], seal: [0, 180, 620, 200] };

/** 손잡이 옆면에 찍는 각인. 그림에서 읽히지 않는 세 글자는 모양만 비슷하게 지어냈다 */
export const decals = ({ maker = '#000', seal = '#000' }) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
  <g fill="none" stroke="${maker}" stroke-width="21" stroke-linejoin="round">${word('arasaka', 145, 1)}</g>
  <g transform="translate(0 180)" fill="none" stroke="${seal}" stroke-width="20" stroke-linejoin="round">
    <path d="M20 40H170 M60 14V66 M130 14V66 M20 92H170 M95 66V118 M50 118V180 M95 118V180 M140 118V160Q140 180 172 176"/>
    <path d="M232 30H382V180H232Z M232 104H382 M307 30V180"/>
    <path d="M442 40H600 M470 40V110Q470 160 440 184 M520 78H586Q570 150 500 184 M516 96Q548 160 604 184"/></g></svg>`))
  .ensureAlpha().webp({ quality: 90 }).toBuffer();

/** 칼날 뿌리에 찍힌 작은 글씨 */
const label = (back) => facing(back, 124, `<g transform="translate(118.8 93.7) scale(0.0072)" fill="none" stroke="#c9cdcb" stroke-width="24">${word('arasaka', 145, 1)}</g>
  <path d="M126.6 94.2H129.4" stroke="#c9cdcb" stroke-width="0.9"/>`);

/**
 * @param {{ lines: object, region: object }} layout 칼날의 윤곽과 질감 범위
 * @param {{ handle: number[], collar: number[], blade: number[], keen: number[], maker?: string, seal?: string, marked?: boolean, seed: number }} look
 */
export async function buildKatanaTextures({ lines, region }, look) {
  const [blade, handle, collar, dark, decal] = await Promise.all([
    katanaSteel(lines, region, { tint: look.blade, rough: 0.34, metal: look.marked ? 0.8 : 0.72, seed: look.seed, scratches: 40, calm: 0.55, keen: look.keen, draw: look.marked ? label : undefined }),
    satin(look.handle, 0.45, 0.36, look.seed + 1), satin(look.collar, 0.5, 0.4, look.seed + 2), satin([0.014, 0.014, 0.016], 0.3, 0.5, 3), decals(look),
  ]);
  return { blade, handle, collar, dark, decal };
}
