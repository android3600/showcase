// 디바이디드 위 스탠드의 표면 질감: 겨자색 칠, 초록 끝동, 탄창을 덮은 별과 줄무늬
import sharp from 'sharp';
import { paint } from './grit-textures.mjs';
import { buildSidewinderTextures } from './sidewinder-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 그림 모음에서 깃발의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, flag: [0, 0, 1024, 974] };

/** 가운데와 반지름으로 그린 별 */
const star = (cx, cy, radius, turn = 0) => `<polygon points="${Array.from({ length: 10 }, (_, i) => {
  const [r, angle] = [i % 2 ? radius * 0.4 : radius, turn + (i * Math.PI) / 5 - Math.PI / 2];
  return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
}).join(' ')}"/>`;

/** 탄창 옆면의 깃발. 총 그림의 화소 위치로 적었고, 직접 그렸으며 게임 이미지는 쓰지 않는다 */
function flag() {
  // 줄은 탄창의 기울기를 따라 흐른다
  const stripes = Array.from({ length: 11 }, (_, i) => 172.4 + i * 5.4)
    .map((x) => `<polygon points="${x},97.6 ${x + 2.7},97.6 ${x + 2.7 - 23.6},137.4 ${x - 23.6},137.4"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="149 87 53 53">
    <defs><clipPath id="side"><path d="M171.8 97.4H186.4L190.4 88H199.2L199.6 90L176.6 128.2L174 133.8H151.4Z"/></clipPath>
      <filter id="worn" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.35 0.5" numOctaves="4" seed="17"/>
        <feColorMatrix values="0 0 0 0 0.03  0 0 0 0 0.03  0 0 0 0 0.03  0 0 0 4.5 -2.45"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs>
    <g clip-path="url(#side)"><g id="cloth"><path d="M149 87H202V138H149Z" fill="#aeaba3"/><g fill="#7c1525">${stripes}</g>
      <path d="M171.6 87H202V96L181 118.4L171.2 124.6Z" fill="#1d2354"/>
      <g fill="#b9b7b0">${star(180.6, 105, 5.4, 0.1)}${star(188.2, 95.4, 1.1)}${star(190.6, 98.6, 1.1)}${star(188.4, 101.8, 1.1)}${star(186.4, 98.6, 1.1)}${star(192.4, 94.6, 1.1)}</g></g>
      <path d="M149 87H202V138H149Z" filter="url(#worn)"/></g></svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildDividedTextures() {
  const [base, mustard, green, cloth, decal] = await Promise.all([
    buildSidewinderTextures(), paint([0.15, 0.098, 0.015], 531), paint([0.03, 0.17, 0.06], 532), satin([0.13, 0.018, 0.028], 0.1, 0.5, 533), flag(),
  ]);
  const { body, stock, lamp, magazine, ...rest } = base; // 칠과 깃발이 대신하는 표면은 뺀다
  return { ...rest, paint: mustard, green, cloth, decal };
}
