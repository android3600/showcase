// 체서피크의 표면 질감: 붉은 바탕에 잿빛 얼룩무늬, 검은 강철 통, 열에 물든 총열. 모양은 블랙월 건과 같다
import sharp from 'sharp';
import { decals, rubber } from './blackwall-textures.mjs';
import { CAMO_TILE } from './make-blackwall.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

// 잿빛 얼룩의 자리 [화소 x, 화소 y]. 원본 그림에서 읽었다
const GREY = [
  '310 240 403 240 412 262 434 298 462 325 310 325', '545 287 590 287 590 325 552 325', // 뒤쪽 받침
  '595 226 684 205 790 205 790 220 737 246 690 270 661 294 644 326 628 326 585 300 585 284 614 279 623 265 628 249 612 236', '734 178 790 190 790 214 740 214', // 몸체 가운데
  '962 314 1000 309 1012 296 1006 262 1022 266 1032 304 1010 326 962 326', // 몸체 앞쪽 아래
  '628 498 655 512 672 498 694 499 698 524 735 543 790 566 790 585 640 526', // 아래 팔
  '845 562 888 566 911 588 921 610 845 610', // 원통 마개
  '1030 366 1059 372 1063 455 1086 468 1096 493 1108 497 1117 522 1147 556 1030 556', '1212 255 1255 255 1255 345 1236 336 1220 316', // 앞손잡이
];

/**
 * 얼룩무늬 칠. 질감의 한 점이 원본 그림의 어느 화소인지 맞춰 얼룩을 놓는다
 * @param {{ patches: string[], base: number[], shade?: number[], patch: number[], seed: number }} options
 *   patches 는 얼룩의 자리, base 는 바탕색, shade 는 바탕에 섞이는 두 번째 색, patch 는 얼룩색
 */
export async function camouflage({ patches, base, shade = base, patch, seed }) {
  const size = 2048;
  const span = CAMO_TILE * 270; // 질감 한 장이 덮는 원본 화소
  // 질감의 원점은 원본의 (756, 330) 이다. 가운데로 옮겨 그린 뒤 되짚어 읽는다
  const shapes = patches.map((points) => `<polygon points="${points}"/>`).join('');
  const mask = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${756 - span / 2} ${330 - span / 2} ${span} ${span}">
    <rect x="-999" y="-999" width="4000" height="4000" fill="#000"/><g fill="#fff">${shapes}</g></svg>`)).blur(4).greyscale().raw().toBuffer();
  const scratch = await scuffs(size, 150, seed);
  const wrap = (i) => ((Math.round(i) % size) + size) % size;
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    // 가장자리를 들쭉날쭉하게 흔든다
    const shift = (seed) => (layered(u * 60 + seed, v * 60, 3) - 0.5) * 26;
    const spot = smooth(mask[wrap(y + size / 2 + shift(31)) * size + wrap(x + size / 2 + shift(7))] / 255, 0.25, 0.75);
    const tone = smooth(layered(u * 9 + 3, v * 9, 3), 0.5, 0.54);
    const cloud = layered(u * 16, v * 16, 4, 16, 16);
    const grain = noise(u * 1024, v * 1024, 1024, 1024);
    const s = scratch(x, y);
    const chip = smooth(layered(u * 150, v * 150, 3), 0.85, 0.88);
    return {
      color: base.map((c, i) => mix(mix(mix(c, shade[i], tone), patch[i], spot) * (0.8 + 0.4 * cloud) + 0.05 * s, 0.05, chip * 0.8)),
      ao: 1,
      roughness: clamp(0.42 + 0.18 * (cloud - 0.5) + 0.05 * grain - 0.05 * s),
      metalness: mix(0.25, 0.6, chip),
      height: 0.08 * grain - 0.25 * s - 0.3 * chip,
    };
  });
}

/** 열을 받아 푸른빛, 보랏빛, 누런빛이 번진 어두운 강철 */
function blued() {
  const size = 512;
  const tints = [[0.045, 0.04, 0.1], [0.085, 0.045, 0.1], [0.1, 0.075, 0.045]];
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const heat = smooth(layered(u * 3, v * 3, 3, 3, 3), 0.25, 0.75) * 2;
    const [from, to] = heat < 1 ? [tints[0], tints[1]] : [tints[1], tints[2]];
    const grain = noise(u * 128, v * 128, 128, 128);
    return {
      color: from.map((c, i) => mix(c, to[i], heat % 1)),
      ao: 1, roughness: clamp(0.32 + 0.06 * grain), metalness: 0.9, height: 0.12 * grain,
    };
  });
}

export async function buildChesapeakeTextures() {
  const [camo, gunmetal, barrel, violet, polymer, cable, cord, silver, dark, decal] = await Promise.all([
    camouflage({ patches: GREY, base: [0.21, 0.026, 0.024], patch: [0.07, 0.069, 0.058], seed: 201 }), satin([0.13, 0.132, 0.128], 0.9, 0.34, 202), blued(), satin([0.2, 0.07, 0.15], 0.8, 0.36, 203),
    rubber(0.034, 1), rubber(0.02, 2), satin([0.085, 0.03, 0.032], 0.1, 0.5, 204),
    satin([0.68, 0.68, 0.67], 0.9, 0.3, 93), plainMetal([0.04, 0.041, 0.044], 0.42, 94),
    decals({ ink: '#d9a59a', serial: '#c78f86', line: '#c98078', groove: '#240a09' }),
  ]);
  return { camo, gunmetal, blued: barrel, violet, polymer, cable, cord, silver, dark, decal };
}
