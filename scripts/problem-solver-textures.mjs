// 프로블럼 솔버의 표면 질감: 청록이 도는 칠과 붓으로 그은 청록 표식. 나머지는 사라토가와 같다
import sharp from 'sharp';
import { paint } from './grit-textures.mjs';
import { buildSaratogaTextures } from './saratoga-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 512, mark: [0, 0, 440, 500] };

/** 탄창 삽입구에 붓으로 그은 표식. 그림이 작아 모양이 흐릿해서 획을 새로 그렸다 */
export function decals(ink = '#0b7f80') {
  const { size } = DECALS;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" fill="${ink}">
    <defs><filter id="brush" x="0" y="0" width="1" height="1">
      <feTurbulence type="fractalNoise" baseFrequency="0.05 0.025" numOctaves="4" seed="5" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="26" result="rough"/>
      <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -8 6.1" result="gaps"/><feComposite in="rough" in2="gaps" operator="in"/>
    </filter></defs>
    <g filter="url(#brush)">
      <path d="M40 30L112 26C130 96 190 150 236 210C282 268 330 330 356 408L300 420C276 362 236 316 196 268C150 210 62 130 40 30Z"/>
      <path d="M150 250L212 276C190 340 150 400 96 470L52 456C100 390 136 330 150 250Z"/>
      <path d="M372 92C400 78 424 96 416 122C404 146 372 140 364 120Z"/>
    </g>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer();
}

export async function buildProblemSolverTextures() {
  const [{ green: _green, ...common }, teal, decal] = await Promise.all([buildSaratogaTextures(), paint([0.024, 0.053, 0.046], 223), decals()]);
  return { ...common, teal, decal };
}
