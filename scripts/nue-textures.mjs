// 누에의 표면 질감: 회색 몸체, 검은 슬라이드, 은빛 윗면, 오돌토돌한 고무 손잡이, 각인
import sharp from 'sharp';
import { bake, clamp, createRandom, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 고운 모래를 뿌린 듯한 무광 금속. tint 는 색 */
export async function matte(tint, metalness, seed) {
  const size = 512;
  const scratch = await scuffs(size, 40, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const grain = noise(u * 220, v * 220, 220, 220);
    const s = scratch(x, y);
    return {
      color: tint.map((c) => c * (0.86 + 0.28 * cloud) + 0.09 * s),
      ao: 1,
      roughness: clamp(0.46 + 0.16 * (cloud - 0.5) + 0.06 * grain - 0.08 * s),
      metalness,
      height: 0.3 * grain - 0.4 * s,
    };
  });
}

/** 앞뒤로 곱게 결을 낸 은빛 강철. 손이 닿는 곳이 조금 흐리다 */
export async function silver() {
  const size = 1024;
  const scratch = await scuffs(size, 80, 33);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const brushed = layered(u * 4, v * 200, 3, 4, 200);
    const dull = smooth(layered(u * 5 + 3, v * 5, 4, 5, 5), 0.5, 0.8);
    const s = scratch(x, y);
    const base = mix(0.62, 0.5, dull) + 0.06 * (brushed - 0.5) - 0.12 * s;
    return {
      color: [base, base * 1.005, base * 1.02],
      ao: 1,
      roughness: clamp(0.27 + 0.14 * (brushed - 0.5) + 0.12 * dull),
      metalness: 1,
      height: 0.16 * brushed - 0.4 * s,
    };
  });
}

/** 오돌토돌한 고무 손잡이: 칸마다 알갱이를 하나씩 흩어 놓는다. tone 은 밝기 */
export function pebbles(tone = 1) {
  const size = 512;
  const cells = 30;
  const random = createRandom(45);
  const seeds = Array.from({ length: cells * cells }, () => [random(), random(), random()]);
  const wrap = (i) => ((i % cells) + cells) % cells;
  return bake(size, size, 2, (x, y) => {
    const [a, b] = [(x / size) * cells, (y / size) * cells];
    let [near, next] = [9, 9];
    for (let j = Math.floor(b) - 1; j <= Math.floor(b) + 1; j += 1) {
      for (let i = Math.floor(a) - 1; i <= Math.floor(a) + 1; i += 1) {
        const [dx, dy] = seeds[wrap(j) * cells + wrap(i)];
        const d = Math.hypot(i + 0.15 + 0.7 * dx - a, j + 0.15 + 0.7 * dy - b);
        if (d < near) [near, next] = [d, near];
        else if (d < next) next = d;
      }
    }
    const bump = smooth(next - near, 0, 0.45);
    const cloud = layered((x / size) * 6, (y / size) * 6, 4, 6, 6);
    const base = tone * (0.03 + 0.032 * bump + 0.012 * (cloud - 0.5));
    return {
      color: [base, base * 1.04, base * 1.07],
      ao: mix(0.7, 1, bump),
      roughness: clamp(0.62 + 0.16 * (cloud - 0.5) - 0.1 * bump),
      metalness: 0,
      height: 2.6 * bump,
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 160] };

/** 슬라이드 옆면의 제조사 각인. 파도 표식과 글자를 직접 그렸고 게임 이미지는 쓰지 않는다. shine 은 파인 모서리의 색 */
export function decals(shine = '#b9beba') {
  const mark = (ink) => `<g fill="none" stroke="${ink}" stroke-width="13" stroke-linejoin="round">
      <path d="M20 26 H156 V134 H20 z"/>
      <path d="M22 112 C52 112 56 56 96 56 C122 56 128 82 108 86 M70 112 C92 112 96 100 154 104"/></g>
    <g fill="none" stroke="${ink}" stroke-width="23" stroke-linejoin="miter" stroke-miterlimit="6">
      <path d="M196 38 H296 M246 38 V136"/>
      <path d="M410 38 H328 V80 H398 V124 H316"/>
      <path d="M444 26 V124 H528 V26"/>
      <path d="M570 136 V40 L654 122 V26"/>
      <path d="M686 136 L736 40 L786 136 M706 106 H766"/>
      <path d="M826 136 V42 L878 98 L930 42 V136"/>
      <path d="M980 26 V136"/></g>`;
  // 파낸 글자처럼 아래쪽 모서리에 밝은 획을 깐다
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <g transform="translate(3 6)" opacity="0.75">${mark(shine)}</g>${mark('#0c0d0c')}</svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildNueTextures() {
  const [frame, slide, top, grip, dark, rail, decal] = await Promise.all([
    matte([0.1, 0.104, 0.118], 0.6, 21), matte([0.07, 0.073, 0.07], 0.75, 12), silver(), pebbles(),
    plainMetal([0.05, 0.05, 0.055], 0.42, 6), plainMetal([0.1, 0.095, 0.16], 0.4, 9), decals(),
  ]);
  return { frame, slide, silver: top, grip, dark, rail, decal };
}
