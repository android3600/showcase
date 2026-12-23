// 유키무라의 표면 질감: 회색 조준 장치와 슬라이드, 검은 몸체, 붉은 노리쇠와 탄창, 고무 손잡이, 각인
import sharp from 'sharp';
import { pebbles } from './nue-textures.mjs';
import { satin, word } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 스키피의 칠 질감 한 장이 덮는 길이. 총 전체보다 길어 무늬가 되풀이되지 않는다 */
export const PAINT_TILE = 4;

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024, print: [0, 0, 1024, 210], maker: [0, 220, 1024, 156], model: [0, 390, 1024, 140], circuit: [0, 540, 760, 464], select: [820, 540, 140, 150],
};

/** 동그란 단자를 가는 선으로 이은 조준 장치의 무늬. 좌표는 원본 그림의 화소 */
const CIRCUIT = `<circle cx="235.9" cy="29.1" r="4.9"/><circle cx="219.1" cy="37.7" r="4.9"/>
  <path d="M212.4 20.4A4.5 4.5 0 1 0 220.2 20.4M204.6 44A4.5 4.5 0 1 1 212.8 44"/>
  <path d="M231 29.3H213.2L211 27.2H206.8V33.4L208.7 36.2V37.4"/>`;

/**
 * 제조사와 모델 이름, 회로 무늬. 모두 직접 그렸고 게임 이미지는 쓰지 않는다
 * @param {{ line: string, shine: string, letter: string, shadow: string }} inks 회로의 홈과 빛, 도드라진 글자와 그늘의 색
 */
export function decals({ line, shine, letter, shadow }) {
  const at = (name, body, width, color, shift = 0) =>
    `<g transform="translate(${DECALS[name][0]} ${DECALS[name][1] + shift})" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round">${body}</g>`;
  const raised = (name, body, width) => at(name, body, width, shadow, 8) + at(name, body, width, letter);
  const circuit = (color, width, shift) => `<svg x="0" y="${DECALS.circuit[1] + shift}" width="760" height="464" viewBox="203 20 40 24.4">
    <g fill="none" stroke="${color}" stroke-width="${width}">${CIRCUIT}</g></svg>`;
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    ${at('print', `${word('arasaka', 145, 1)}<path d="M150 184H1010" stroke-width="34"/>`, 22, '#a9b0ae')}
    ${raised('maker', word('arasaka', 145, 1), 22)}${raised('model', word('yukimura', 126, 0.8), 18)}
    ${circuit(shine, 0.4, 7)}${circuit(line, 0.55, 0)}
    ${at('select', word('s', 0, 0.9), 20, '#c4cac8')}</svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildYukimuraTextures() {
  const [module, slide, frame, edge, red, grip, neck, dark, lens, decal] = await Promise.all([
    satin([0.074, 0.073, 0.07], 0.75, 0.42, 91), satin([0.17, 0.172, 0.168], 0.85, 0.36, 92), satin([0.05, 0.056, 0.056], 0.55, 0.46, 93),
    satin([0.5, 0.52, 0.52], 0.75, 0.3, 94), satin([0.1, 0.003, 0.006], 0.6, 0.36, 95), pebbles(0.8), pebbles(0.62),
    plainMetal([0.03, 0.031, 0.033], 0.45, 96), plainMetal([0.05, 0.075, 0.11], 0.08, 97),
    decals({ line: '#1d1d1b', shine: '#77776f', letter: '#646c6a', shadow: '#0c0e0e' }),
  ]);
  return { module, slide, frame, edge, red, grip, neck, dark, lens, decal };
}
