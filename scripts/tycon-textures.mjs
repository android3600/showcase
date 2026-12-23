// 타이콘의 표면 질감: 고운 알갱이가 있는 검은 몸체, 가죽 같은 뒤쪽 덮개, 빗금 새긴 회색 덮개, 직접 그린 글자
import sharp from 'sharp';
import { matte, pebbles } from './nue-textures.mjs';
import { bake, clamp, layered, noise, scuffs } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 손에 미끄러지지 않게 고운 알갱이를 뿌린 몸체 */
async function stipple(tone, seed) {
  const size = 512;
  const scratch = await scuffs(size, 24, seed);
  return bake(size, size, 1.4, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const grain = layered(u * 110, v * 110, 2, 110, 110);
    const s = scratch(x, y);
    const base = tone * (0.7 + 0.3 * cloud + 0.34 * grain) + 0.05 * s;
    return {
      color: [base * 0.97, base * 1.01, base],
      ao: 1,
      roughness: clamp(0.62 + 0.14 * (cloud - 0.5) - 0.12 * grain),
      metalness: 0.2,
      height: 0.9 * grain - 0.3 * s,
    };
  });
}

/** 가로로 짧은 빗금을 촘촘히 새긴 회색 덮개 */
function ribbed(tone) {
  const size = 512;
  const rows = 24;
  return bake(size, size, 2, (x, y) => {
    const [u, v] = [x / size, y / size];
    const row = Math.floor(v * rows);
    const across = Math.abs((((u * 12 + (row % 2) / 2) % 1) * 2) - 1);
    const along = Math.abs(((v * rows) % 1) * 2 - 1);
    const ridge = clamp((1 - along) * 2.4) * clamp((1 - across) * 5);
    const grain = noise(u * 200, v * 200, 200, 200);
    const base = tone * (0.55 + 0.5 * ridge + 0.1 * grain);
    return { color: [base * 0.97, base * 1.01, base], ao: 0.7 + 0.3 * ridge, roughness: 0.55, metalness: 0.5, height: 1.6 * ridge + 0.2 * grain };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 140], label: [0, 160, 1024, 80], mark: [0, 260, 160, 160], plate: [180, 260, 320, 160], glow: [520, 260, 500, 60] };

// 폭 90, 높이 100 칸에 그린 각진 글자
const LETTERS = {
  M: 'M8 100V6H84V100M46 6V70', I: 'M46 0V100', L: 'M10 0V92H84', T: 'M0 8H92M46 8V100', E: 'M84 8H10V92H84M10 50H74',
  C: 'M84 8H10V92H84', H: 'M10 0V100M82 0V100M10 50H82', Y: 'M8 0V48H84M84 0V100', O: 'M10 8H82V92H10Z', N: 'M10 100V8H82V100',
  P: 'M10 100V8H82V56H10', A: 'M10 100V8H82V100M10 60H82', R: 'M10 100V8H82V56H10M48 56L84 100',
};
const word = (text, pitch) => [...text].map((letter, i) => `<path transform="translate(${i * pitch} 0)" d="${LETTERS[letter]}"/>`).join('');

/** 제조사와 모델 이름(model), 탄창 표식. 모두 직접 그렸고 게임 이미지는 쓰지 않는다 */
function decals(model) {
  const maker = `<path d="M10 8H108V106H10ZM32 88L88 26"/><g transform="translate(176 8)">${word('MILITECH', 104)}</g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}" fill="none">
    <g stroke-width="17"><g transform="translate(6 14)" stroke="#8a908d" opacity="0.45">${maker}</g><g transform="translate(6 8)" stroke="#070808">${maker}</g></g>
    <g transform="translate(6 172) scale(0.56)" stroke="#8b908f" stroke-width="16">${word('MILITECH', 104)}<g transform="translate(960 0)">${word(model, 104)}</g></g>
    <g stroke="#c4cac7" stroke-width="16"><circle cx="46" cy="306" r="24"/><circle cx="112" cy="374" r="24"/><path d="M118 284L40 396"/></g>
    <g stroke="#9ba19e" stroke-width="9"><rect x="196" y="282" width="288" height="112" rx="44"/><path d="M244 338H436"/></g>
    <g stroke="#ff2b3a" stroke-width="10"><path d="M524 270H1016M560 300H660M700 300H730M800 300H930"/></g>
  </svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

/** @param {string} [model] 윗몸 옆에 작게 새길 모델 이름. LETTERS 에 있는 글자만 쓴다 */
export async function buildTyconTextures(model = 'TYCON') {
  const [frame, upper, wrap, cover, ribs, base, dark, steel, yellow, red, decal] = await Promise.all([
    stipple(0.036, 71), matte([0.034, 0.032, 0.04], 0.8, 72), pebbles(0.8), stipple(0.095, 73), ribbed(0.1), matte([0.04, 0.045, 0.043], 0.5, 74),
    plainMetal([0.03, 0.031, 0.034], 0.42, 75), plainMetal([0.62, 0.64, 0.64], 0.28, 76), plainMetal([0.62, 0.6, 0.03], 0.45, 77),
    plainMetal([0.7, 0.02, 0.05], 0.4, 78), decals(model),
  ]);
  return { frame, upper, wrap, cover, ribs, base, dark, steel, yellow, red, decal };
}
