// 다잉 나이트의 표면 질감: 검은 몸체, 형광 연두 부품과 빗금 띠, 검게 칠한 칼, 손으로 긁은 글씨
import sharp from 'sharp';
import { body, stipple } from './lexington-textures.mjs';
import { bake, clamp, createRandom, layered, mix, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

const LIME = [0.42, 0.68, 0.02];
const BLACK = [0.022, 0.024, 0.024];

/** 칠이 군데군데 벗겨진 페인트. 색은 자리마다 고른다 */
async function paint(seed, colorAt, chipped) {
  const size = 512;
  const scratch = await scuffs(size, 50, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const chip = Math.max(chipped * smooth(layered(u * 11 + 5, v * 11, 4, 11, 11), 0.66, 0.72), 0.7 * scratch(x, y));
    return {
      color: colorAt(u, v).map((c, i) => mix(c * (0.85 + 0.3 * cloud), BLACK[i] * 2, chip)),
      ao: 1,
      roughness: clamp(0.5 + 0.2 * (cloud - 0.5)),
      metalness: 0.1,
      height: -0.7 * chip,
    };
  });
}

/** 비스듬한 경고 띠. 한 장에 두 줄이 이어진다 */
function hazard(u, v) {
  const t = ((u + v) * 2) % 1;
  const line = smooth(t, 0, 0.03) * (1 - smooth(t, 0.47, 0.5));
  return LIME.map((c, i) => mix(BLACK[i], c, line));
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, scrawl: [0, 0, 1024, 300], marks: [0, 320, 400, 80] };

/** 못으로 긁어 쓴 듯한 글씨와 흰 표식. 모두 직접 그린다 */
function decals() {
  const random = createRandom(7);
  const shake = (v, amount) => (v + (random() - 0.5) * amount).toFixed(1);
  // 글자마다 꺾은선 [x, y] 목록 (폭 100, 높이 200)
  const letters = [
    [[[0, 200], [4, 0], [84, 200], [88, 0]]], // N
    [[[40, 0], [36, 200]]], // I
    [[[92, 30], [40, 0], [4, 60], [8, 160], [50, 200], [92, 160], [90, 104], [52, 106]]], // G
    [[[6, 0], [2, 200]], [[90, 0], [84, 200]], [[4, 104], [88, 96]]], // H
    [[[0, 6], [100, 0]], [[50, 2], [46, 200]]], // T
  ];
  const strokes = letters.flatMap((lines, k) => lines.flatMap((points) => [0, 1, 2].map((pass) => {
    const path = points.map(([x, y]) => `${shake(130 + k * 158 + x, 9)},${shake(52 + y * 0.92 + k * 3, 9)}`).join(' ');
    return `<polyline points="${path}" stroke-width="${pass ? 4 : 10}" opacity="${pass ? 0.6 : 0.85}"/>`;
  }))).join('');
  const [, top] = DECALS.marks;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <g fill="none" stroke="#9aa19b" stroke-linejoin="round" stroke-linecap="round">${strokes}</g>
    <g transform="translate(0 ${top})" fill="#dfe3e2" opacity="0.85">
      <circle cx="30" cy="54" r="12"/><circle cx="290" cy="54" r="12"/><circle cx="330" cy="54" r="12"/><circle cx="370" cy="54" r="12"/>
      <path d="M100 14 H190 V26 H100 z"/>
    </g>
  </svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildDyingNightTextures() {
  const [bodyMaps, grip, lime, stripes, blade, edge, dark, steel, decal] = await Promise.all([
    body([0.72, 0.84, 0.74]), stipple(0.22), paint(5, () => LIME, 0.35), paint(8, hazard, 1),
    plainMetal([0.05, 0.053, 0.055], 0.5, 11), plainMetal([0.2, 0.205, 0.21], 0.32, 13),
    plainMetal([0.035, 0.036, 0.038], 0.42, 6), plainMetal([0.36, 0.365, 0.37], 0.24, 9), decals(),
  ]);
  return { body: bodyMaps, grip, lime, hazard: stripes, blade, edge, dark, steel, decal };
}
