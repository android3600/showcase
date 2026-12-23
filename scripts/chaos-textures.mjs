// 카오스의 표면 질감: 닳은 붉은 칠, 검은 부품, 회색 전등, 오돌토돌한 손잡이, 직접 그린 글자
import sharp from 'sharp';
import { matte, pebbles } from './nue-textures.mjs';
import { bake, clamp, layered, mix, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 군데군데 때가 타고 긁힌 붉은 칠 */
async function wornPaint() {
  const size = 1024;
  const scratch = await scuffs(size, 90, 61);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const grime = smooth(layered(u * 7 + 4, v * 7, 5, 7, 7), 0.56, 0.78);
    const chip = smooth(layered(u * 34, v * 34 + 9, 3, 34, 34), 0.79, 0.84);
    const s = scratch(x, y);
    const tone = (0.86 + 0.28 * cloud) * (1 - 0.5 * grime);
    const paint = [0.43 * tone + 0.1 * s, 0.012 * tone + 0.05 * s, 0.014 * tone + 0.05 * s];
    return {
      color: paint.map((c) => mix(c, 0.05, chip)),
      ao: 1,
      roughness: clamp(0.36 + 0.18 * (cloud - 0.5) + 0.24 * grime + 0.1 * s),
      metalness: 0.42,
      height: 0.1 * cloud - 0.5 * s - 0.9 * chip,
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024, name: [0, 0, 1024, 150], emblem: [0, 170, 256, 256], arrows: [270, 170, 256, 128], lines: [540, 170, 256, 64],
};

// 폭 90, 높이 100 칸에 그린 각진 글자
const LETTERS = {
  M: 'M8 100V0L45 52L82 0V100', A: 'M4 100L48 0H82V100M34 64H82', E: 'M84 8H10V92H84M10 50H70', L: 'M10 0V92H84',
  S: 'M84 8H40L10 50H80L50 92H6', T: 'M0 8H92M46 8V100', R: 'M10 100V8H80V50H10M42 50L84 100', O: 'M10 8H82V92H10Z',
};

/** 슬라이드의 갱단 이름과 표식. 모두 직접 그렸고 게임 이미지는 쓰지 않는다 */
async function decals() {
  const { size } = DECALS;
  const word = [...'MAELSTROM'].map((letter, i) => `<path transform="translate(${i * 109} 0)" d="${LETTERS[letter]}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" fill="none">
    <g transform="translate(40 24) skewX(-16)" stroke="#d9d2c6" stroke-width="22" stroke-linejoin="miter">${word}</g>
    <g stroke="#4a0a0c" stroke-width="13" transform="translate(0 170)">
      <circle cx="128" cy="128" r="106"/><path d="M60 146L104 118M196 146L152 118M128 34V92M92 186L128 160L164 186"/></g>
    <g stroke="#4a0a0c" stroke-width="15"><path d="M340 184L288 234L340 284M408 184L356 234L408 284M424 184L476 234L424 284"/></g>
    <g stroke="#4a0a0c" stroke-width="9"><path d="M546 188h70M632 188h160M546 214h150M712 214h40"/></g>
  </svg>`;
  const { data } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // 글자는 칠이 벗겨져 바탕의 붉은색이 드러난다
  for (let y = 0; y < DECALS.name[3]; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 4 + 3;
      const flake = smooth(layered(x / 46, y / 46, 5), 0.5, 0.62);
      data[i] = Math.round(data[i] * (0.95 - 0.8 * flake));
    }
  }
  return sharp(data, { raw: { width: size, height: size, channels: 4 } }).webp({ quality: 90 }).toBuffer();
}

export async function buildChaosTextures() {
  const [paint, dark, frame, torch, steel, grip, decal] = await Promise.all([
    wornPaint(), plainMetal([0.03, 0.031, 0.034], 0.42, 6), matte([0.028, 0.03, 0.032], 0.6, 23),
    matte([0.2, 0.21, 0.22], 0.85, 14), plainMetal([0.5, 0.53, 0.5], 0.3, 9), pebbles(1.15), decals(),
  ]);
  return { paint, dark, frame, torch, steel, grip, decal };
}
