// 차오의 표면 질감: 다이아몬드 무늬를 새긴 총열, 닳은 회색 강철, 매끈한 회색 손잡이, 직접 그린 글자
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 손이 미끄러지지 않게 마름모를 촘촘히 새긴 총열. 가로세로로 이어 붙일 수 있다 */
function knurled() {
  const size = 512;
  const cells = 16;
  const wave = (t) => Math.abs((((t % 1) + 1) % 1) * 2 - 1);
  return bake(size, size, 2.4, (x, y) => {
    const [u, v] = [(x / size) * cells, (y / size) * cells];
    const point = Math.min(wave(u + v), wave(u - v));
    const cloud = layered(u / 3.2, v / 3.2, 3, 5, 5);
    const base = 0.06 + 0.26 * smooth(point, 0.12, 0.6) + 0.03 * (cloud - 0.5);
    return {
      color: [base * 0.97, base * 1.01, base],
      ao: 0.55 + 0.45 * smooth(point, 0, 0.4),
      roughness: clamp(0.5 - 0.12 * point + 0.1 * (cloud - 0.5)),
      metalness: 0.8,
      height: 2.6 * Math.min(point, 0.7),
    };
  });
}

/** 둘레를 따라 결이 난 회색 강철. 닳은 곳이 밝다 */
async function wornSteel(tone, seed) {
  const size = 512;
  const scratch = await scuffs(size, 60, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const brushed = layered(u * 120, v * 4, 3, 120, 4);
    const wear = smooth(layered(u * 5, v * 5, 4, 5, 5), 0.5, 0.75);
    const s = scratch(x, y);
    const base = mix(tone, tone * 1.35, wear) + 0.025 * (brushed - 0.5) + 0.1 * s;
    return {
      color: [base * 0.96, base * 1.01, base],
      ao: 1,
      roughness: clamp(0.42 + 0.14 * (brushed - 0.5) - 0.06 * wear),
      metalness: 0.88,
      height: 0.2 * brushed - 0.4 * s,
    };
  });
}

/** 켜진 표시등: 금속이 아니라서 어느 쪽에서 봐도 색이 보인다 */
function lamp(color) {
  const size = 64;
  return bake(size, size, 0, (x, y) => {
    const grain = noise(x / 8, y / 8, 8, 8);
    return { color: color.map((c) => c * (0.94 + 0.06 * grain)), ao: 1, roughness: 0.3, metalness: 0, height: 0 };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, label: [0, 0, 1024, 100] };

// 폭 90, 높이 100 칸에 그린 각진 글자
const LETTERS = {
  K: 'M10 0V100M84 0L14 52L84 100', A: 'M10 100V8H82V100M10 60H82', N: 'M10 100V8H82V100', G: 'M84 8H10V92H82V52H50', T: 'M0 8H92M46 8V100',
  O: 'M10 8H82V92H10Z', 2: 'M8 8H82V50H10V92H84', B: 'M10 8H74V92H10ZM10 50H82V92', '-': 'M20 50H72', ' ': '',
};
const word = (text, pitch) => [...text].map((letter, i) => `<path transform="translate(${i * pitch} 0)" d="${LETTERS[letter]}"/>`).join('');

/** 조준 장치 옆의 작은 글자. 원본은 작아서 읽히지 않아 이름을 새로 새겼고 게임 이미지는 쓰지 않는다 */
function decals() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}" fill="none">
    <g transform="translate(8 14) scale(0.62)" stroke="#9aa19e" stroke-width="15">${word('KANG TAO  A-22B', 107)}</g></svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildChaoTextures() {
  const [barrel, sleeve, knurl, body, frame, grip, optic, dark, steel, red, band, yellow, lens, decal] = await Promise.all([
    wornSteel(0.17, 81), wornSteel(0.2, 82), knurled(), matte([0.032, 0.035, 0.034], 0.6, 83), matte([0.062, 0.062, 0.07], 0.55, 84),
    matte([0.09, 0.101, 0.098], 0.25, 85), wornSteel(0.12, 86), plainMetal([0.022, 0.022, 0.025], 0.45, 87),
    plainMetal([0.62, 0.64, 0.64], 0.28, 88), lamp([0.62, 0.025, 0.06]), plainMetal([0.42, 0.03, 0.05], 0.35, 90), lamp([0.72, 0.68, 0.03]), plainMetal([0.05, 0.03, 0.06], 0.08, 89), decals(),
  ]);
  return { barrel, sleeve, knurl, body, frame, grip, optic, dark, steel, red, band, yellow, lens, decal };
}
