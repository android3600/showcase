// 그리트의 표면 질감: 손때 묻은 연두색 칠, 매끈한 총열 강철, 검은 부품, 구릿빛 고리, 붙임 딱지
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/**
 * 강철 위에 뿌린 무광 칠. 때가 얼룩지고, 긁힌 자리와 벗겨진 점에서 강철이 비친다
 * @param {number[]} tint 칠한 색
 * @param {number} seed 긁힘의 씨앗
 * @param {{ tint: number[], amount: number }} [fade] 바랜 자리의 색과, 바랜 자리가 넓은 정도(0~1)
 */
export async function paint(tint, seed, fade = { tint, amount: 0 }) {
  const size = 1024;
  const scratch = await scuffs(size, 70, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 4, v * 4, 4, 4, 4);
    const grime = smooth(layered(u * 7 + 3, v * 7, 5, 7, 7), 0.5, 0.85);
    const grain = layered(u * 170, v * 170, 2, 170, 170);
    const chip = smooth(layered(u * 26 + 9, v * 26, 3, 26, 26), 0.8, 0.84);
    const pale = smooth(layered(u * 3 + 5, v * 3, 5, 3, 3), 0.78 - 0.6 * fade.amount, 0.9 - 0.6 * fade.amount);
    const s = scratch(x, y);
    const bare = clamp(chip + 0.55 * s);
    const shade = (0.84 + 0.32 * cloud) * mix(1, 0.62, grime);
    return {
      color: tint.map((c, i) => mix(mix(c, fade.tint[i], pale) * shade, [0.27, 0.27, 0.25][i], bare)),
      ao: 1,
      roughness: clamp(0.47 + 0.12 * pale + 0.14 * (cloud - 0.5) + 0.2 * grime + 0.05 * grain - 0.1 * bare),
      metalness: mix(0.12, 0.85, bare),
      height: 0.25 * grain - 0.7 * bare,
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, warning: [0, 0, 1024, 190], stencil: [0, 210, 512, 220], plate: [0, 450, 720, 220] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/**
 * 손잡이의 딱지, 덮개의 글씨, 탄창의 표. 직접 그렸고 게임 이미지는 쓰지 않는다
 * @param {{ warning?: string, name?: string, ink?: string, red?: string, fade?: number }} [options]
 *   warning 손잡이 딱지의 글, name 덮개의 글, ink 딱지 글자색, red 덮개 글자색, fade 글자가 지워진 정도(0~1)
 */
export function decals({ warning = 'DO NOT RELOAD', name = 'HA-4 GRIT', ink = '#1b1b1b', red = '#b3262a', fade = 0 } = {}) {
  const { size } = DECALS;
  // 글자가 군데군데 닳은 자리
  const wear = `<filter id="wear" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.05 0.07" numOctaves="4" seed="7"/>
    <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -9 ${6.6 - 1.6 * fade}" result="n"/><feComposite in="SourceGraphic" in2="n" operator="in"/></filter>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" fill="none">
    <defs>${wear}</defs>
    <path d="M10 14L1012 8L1016 180L12 184Z" fill="#d6d3c4"/>
    <path d="M10 14L1012 8L1013 38L10 44Z" fill="#c4b4a2"/>
    <text ${FONT} font-size="118" fill="${ink}" text-anchor="middle" filter="url(#wear)" x="512" y="146">${warning}</text>
    <g transform="translate(0 210)" filter="url(#wear)">
      <path d="M8 98H504V212H8Z" fill="#77756c" fill-opacity="0.55"/>
      <text ${FONT} font-size="92" fill="${red}" x="10" y="80">${name}</text>
      <path d="M22 124H300M22 154H210M236 154H330M22 184H280" stroke="${red}" stroke-width="13"/>
    </g>
    <g transform="translate(0 450)" stroke="#a9aca6" stroke-width="9">
      <path d="M10 10H710V210H10Z"/><path d="M10 74H710M10 128H480V210"/>
      <path d="M34 42H250M280 42H420M470 42H680M34 100H180M210 100H440M34 168H300M330 168H440" stroke-width="16"/>
      <text ${FONT} font-size="70" fill="#a9aca6" stroke="none" x="512" y="172">HA-4</text>
    </g>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer();
}

/** 칠과 총열, 각인을 뺀 나머지 표면 */
export async function commonTextures() {
  const [bright, dark, magazine, copper] = await Promise.all([
    satin([0.6, 0.61, 0.6], 0.95, 0.26, 9), matte([0.034, 0.036, 0.04], 0.6, 23), matte([0.03, 0.036, 0.036], 0.45, 52),
    plainMetal([0.42, 0.2, 0.1], 0.36, 31),
  ]);
  return { bright, dark, magazine, copper };
}

export async function buildGritTextures() {
  const [common, green, barrel, decal] = await Promise.all([
    commonTextures(), paint([0.118, 0.17, 0.032], 61), satin([0.3, 0.31, 0.32], 0.95, 0.27, 14), decals(),
  ]);
  return { ...common, green, barrel, decal };
}
