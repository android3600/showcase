// RT-46 부르야의 표면 질감: 붉은 합성수지 손잡이, 벗겨진 칠, 닳은 쇠, 직접 그린 각인
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 세로결이 있는 합성수지. relief 는 겉에 돋은 무늬의 높이(0~1) */
export function bakelite(tint, relief = () => 0) {
  const size = 1024;
  return bake(size, size, 2, (x, y) => {
    const [u, v] = [x / size, y / size];
    const streak = layered(u * 90, v * 6, 3, 90, 6);
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const lift = relief(u, v);
    const tone = 0.78 + 0.3 * streak + 0.24 * (cloud - 0.5) + 0.25 * lift;
    return {
      color: tint.map((c) => c * tone),
      ao: 1,
      roughness: clamp(0.5 + 0.16 * (streak - 0.5) + 0.12 * (cloud - 0.5)),
      metalness: 0,
      height: 0.9 * streak + 2.4 * lift,
    };
  });
}

/** 쇠 위에 칠을 입힌 겉면. 모서리가 닳은 듯 점점이 벗겨져 있다 */
export async function chippedPaint(paint, seed) {
  const size = 1024;
  const scratch = await scuffs(size, 90, seed);
  return bake(size, size, 1.4, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 6, v * 6, 4, 6, 6);
    const grime = smooth(layered(u * 9 + 3, v * 9, 4, 9, 9), 0.5, 0.8);
    const chip = smooth(layered(u * 60, v * 60, 3, 60, 60), 0.8, 0.86);
    const s = scratch(x, y);
    return {
      color: paint.map((c) => mix(c * (0.84 + 0.36 * cloud) * (1 - 0.35 * grime), 0.24, chip * 0.7) + 0.05 * s),
      ao: 1,
      roughness: clamp(0.4 + 0.2 * (cloud - 0.5) + 0.16 * grime),
      metalness: mix(0.25, 0.9, chip),
      height: 0.12 * noise(u * 200, v * 200, 200, 200) - 0.8 * chip - 0.4 * s,
    };
  });
}

/** 얼룩덜룩하게 닳은 쇠 */
export async function wornMetal(tint, seed, blotch = 0.5) {
  const size = 1024;
  const scratch = await scuffs(size, 110, seed);
  return bake(size, size, 1.2, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 7, v * 7, 5, 7, 7);
    const stain = smooth(layered(u * 16, v * 16 + 5, 4, 16, 16), 0.45, 0.75);
    const s = scratch(x, y);
    return {
      color: tint.map((c) => c * (1 + blotch * (cloud - 0.5)) * (1 - 0.3 * stain) + 0.1 * s),
      ao: 1,
      roughness: clamp(0.34 + 0.26 * (cloud - 0.4) + 0.14 * stain),
      metalness: 0.85,
      height: 0.25 * cloud - 0.5 * s - 0.2 * stain,
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, caliber: [0, 0, 1024, 200], factory: [0, 220, 1024, 200], mark: [0, 440, 1024, 160], shadow: [0, 640, 256, 256] };

/** 구경 글자와 공장 글자, 노란 표시. 직접 그렸고 게임 이미지는 쓰지 않는다 */
function decals() {
  const { size } = DECALS;
  const font = 'font-family="Liberation Sans, Arial, sans-serif"';
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <defs><radialGradient id="s"><stop offset="0.45" stop-color="#050304" stop-opacity="0.85"/><stop offset="1" stop-color="#050304" stop-opacity="0"/></radialGradient></defs>
    <g ${font} font-weight="700" fill="#e9ebe8"><text transform="translate(14 176) scale(1.16 1)" font-size="215" letter-spacing="10">ИНКП</text>
      <text transform="translate(870 176) scale(1.1 1)" font-size="215">7</text></g>
    <text ${font} transform="translate(20 380) scale(1.22 1)" font-size="185" letter-spacing="8" fill="#a48a80" fill-opacity="0.85">Титан-ЦИ</text>
    <g fill="none" stroke="#8d8a4c" stroke-width="9"><path d="M20 572L92 462L164 572Z" opacity="0.55"/><path d="M330 556H610M680 556H760" stroke-width="16"/></g>
    <path d="M770 566L830 528H862L884 496L910 528H950L1010 566Z" fill="#8d8a4c"/>
    <circle cx="128" cy="768" r="126" fill="url(#s)"/></svg>`)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

/** 이 몸체의 총들이 함께 쓰는 쇠붙이와 각인 */
export const common = (decal = decals()) => Promise.all([
  plainMetal([0.62, 0.62, 0.61], 0.28, 121), plainMetal([0.16, 0.165, 0.17], 0.34, 122), plainMetal([0.03, 0.031, 0.034], 0.45, 123), decal,
]).then(([steel, gun, dark, image]) => ({ steel, gun, dark, decal: image }));

export async function buildBuryaTextures() {
  const [grip, shell, body, drum, cover, frame, rest] = await Promise.all([
    bakelite([0.105, 0.038, 0.031]), chippedPaint([0.118, 0.042, 0.035], 124), wornMetal([0.17, 0.175, 0.18], 125), wornMetal([0.2, 0.225, 0.215], 126, 0.8),
    matte([0.105, 0.095, 0.093], 0.5, 127), matte([0.05, 0.052, 0.054], 0.65, 128), common(),
  ]);
  return { grip, shell, body, drum, cover, frame, ...rest };
}
