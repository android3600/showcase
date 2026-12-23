// 신겐의 표면 질감: 붉은 옻칠 개머리판, 은회색 윗면, 검은 몸체, 오돌토돌한 손잡이, 조준경, 각인
import sharp from 'sharp';
import { matte, pebbles } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024,
  model: [0, 0, 700, 120], bar: [720, 0, 300, 40],
  small: [0, 130, 160, 200], plate: [170, 130, 560, 200], seven: [740, 130, 280, 180],
  sight: [0, 340, 700, 110], name: [0, 460, 800, 130], emblem: [0, 610, 300, 300],
};

/**
 * 글자와 딱지. 원본에서 읽히지 않는 글은 지어냈고, 둥근 표식도 새로 그렸다. 게임 이미지는 쓰지 않는다
 * @param {{ ink?: string, label?: string, mark?: string }} [colors] 글자, 딱지 바탕, 둥근 표식의 색
 */
export function decals({ ink = '#dfe5e2', label = '#8d8781', mark = '#c8323c' } = {}) {
  const text = (x, y, size, value, fill, spacing = 4) =>
    `<text x="${x}" y="${y}" font-family="Liberation Sans, Arial, sans-serif" font-weight="700" font-size="${size}" fill="${fill}" letter-spacing="${spacing}">${value}</text>`;
  const dark = '#1d1a19';
  const petals = [0, 120, 240].map((angle) => `<path transform="rotate(${angle} 150 760)" d="M150 748 C112 726 116 682 150 658 C184 682 188 726 150 748 Z" fill="${mark}"/>`).join('');
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    ${text(10, 98, 112, 'TKI-20 S', ink, 14)}
    <rect x="722" y="2" width="296" height="36" fill="${ink}"/>
    <rect x="2" y="132" width="156" height="196" rx="8" fill="${label}"/>
    <path d="M30 160 H126 V214 H30 Z M30 244 H70 V300 H30 Z M92 244 H126 V300 H92 Z" fill="none" stroke="${dark}" stroke-width="13"/>
    <rect x="172" y="132" width="556" height="196" rx="8" fill="${label}"/>
    ${text(192, 196, 54, 'SMART LINK', dark)}${text(192, 248, 34, 'TARGETING OPTIC', dark, 3)}${text(192, 300, 34, 'LOCK 1.1 SEC', dark, 3)}
    <rect x="742" y="132" width="276" height="176" rx="6" fill="${label}"/>
    <path d="M892 164 H996 L936 280" fill="none" stroke="${dark}" stroke-width="28"/>
    ${text(758, 210, 34, 'TYPE', dark, 2)}${text(758, 268, 34, 'S-20', dark, 2)}
    ${text(8, 430, 84, 'SIGHT UNIT 07', '#8f8a87', 6)}
    ${text(10, 562, 104, 'SHINGEN', '#8b8f8d', 34)}
    <circle cx="150" cy="760" r="126" fill="none" stroke="${mark}" stroke-width="26"/>${petals}</svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildShingenTextures() {
  const [lacquer, black, upper, body, frame, grip, magazine, scope, lid, light, dark, glass, accent, decal] = await Promise.all([
    satin([0.17, 0.004, 0.009], 0.35, 0.27, 201), satin([0.012, 0.011, 0.012], 0.4, 0.3, 202), satin([0.27, 0.285, 0.275], 0.85, 0.36, 203),
    satin([0.034, 0.035, 0.041], 0.6, 0.38, 204), matte([0.062, 0.065, 0.064], 0.3, 205), pebbles(1.15), matte([0.04, 0.041, 0.042], 0.25, 206),
    satin([0.052, 0.045, 0.044], 0.4, 0.42, 207), satin([0.68, 0.67, 0.66], 0.8, 0.3, 208), plainMetal([0.5, 0.51, 0.5], 0.32, 209),
    plainMetal([0.02, 0.02, 0.022], 0.46, 210), satin([0.03, 0.05, 0.07], 0.9, 0.08, 211), satin([0.2, 0.01, 0.018], 0.3, 0.35, 212), decals(),
  ]);
  return { lacquer, black, upper, body, frame, grip, magazine, scope, lid, light, dark, glass, accent, decal };
}
