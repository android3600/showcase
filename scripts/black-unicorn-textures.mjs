// 검은 유니콘의 표면 질감: 푸른 룬 문자가 빛나는 검은 칼날, 갈색 가죽끈을 촘촘히 감은 손잡이
import { katanaSteel } from './katana-tools.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, createRandom, layered, mix, noise } from './texture-tools.mjs';

const WINDING = 1.55; // 가죽끈 한 가닥의 폭 (화소)

/** 가죽끈이 돋은 높이 (0~1). 한 바퀴에 한 가닥씩 비스듬히 넘어간다 */
export const windingAt = (px, turn) => Math.abs(Math.sin(Math.PI * (px / WINDING + turn))) ** 0.6;

/** 가죽끈 여덟 가닥을 펴 놓은 질감. 손잡이 두 구간이 함께 쓴다 */
function buildGrip() {
  const [w, h] = [1024, 512];
  return bake(w, h, 1.4, (x, y) => {
    const [u, v] = [x / w, y / h];
    const cloud = layered(u * 8, v * 5, 4, 8, 5);
    const pore = noise(u * 260, v * 180, 260, 180);
    return {
      color: [0.075, 0.034, 0.022].map((c) => c * (0.5 + 0.8 * cloud + 0.25 * (pore - 0.5))),
      ao: 1, roughness: clamp(0.6 + 0.25 * (cloud - 0.5)), metalness: 0, height: 0.4 * pore + 0.4 * cloud,
    };
  });
}

const COLORS = ['#2fc7ad', '#5fe3cf', '#a6f3ea', '#2b8fc4'];

/** 룬처럼 보이는 글자의 획. 한 글자는 가로 6, 세로 8 칸이다 */
const RUNES = [
  'M0.6 0V8 M0.6 1L5.2 3.6L0.6 6.2', 'M0.6 0V8 M5.2 0V8 M0.6 2.6L5.2 5.4', 'M3 0V8 M0.4 1.6L3 4L5.6 1.6', 'M0.6 0V8 M0.6 4L5.2 0 M0.6 4L5.2 8',
  'M0.6 0.6H5.2V3.6H0.6V7.4H5.2', 'M0.6 8V0L5.2 3V8', 'M3 0V8 M0.4 6.4L3 4L5.6 6.4', 'M0.6 0V8 M0.6 0.6L5.2 2.6 M0.6 3.4L5.2 5.4',
];

/**
 * 칼날 옆면에 새긴 무늬: 마름모, 두 줄로 늘어선 짧은 금, 룬 문자
 * @param {{ top: Function, edge: Function }} lines 칼날의 윤곽. 무늬는 휜 칼날의 가운데를 따라간다
 */
const runes = (lines) => () => {
  const random = createRandom(4);
  const pick = () => COLORS[Math.floor(random() * COLORS.length)];
  const middle = (px) => mix(lines.top(px), lines.edge(px), 0.5);
  const marks = [];
  const eye = middle(134.4);
  marks.push(`<path d="M129.2 ${eye}H132 M136.8 ${eye}H139.6 M134.4 ${eye - 2.3}L136.7 ${eye}L134.4 ${eye + 2.3}L132.1 ${eye}Z" stroke="${COLORS[0]}" stroke-width="0.55" fill="none"/>`);
  for (let px = 153; px < 203; px += px < 168 ? 4.1 : 2.5) {
    const [wide, color] = [0.8 + random() * 0.6, pick()];
    for (const side of [-1, 1]) {
      const [height, faint] = [2.4 + random() * 1, 0.55 + random() * 0.45];
      marks.push(`<rect x="${px - wide / 2}" y="${middle(px) + side * 2.35 - height / 2}" width="${wide}" height="${height}" fill="${color}" fill-opacity="${faint}"/>`);
    }
  }
  const glyph = (px, index, stroke, color) => {
    const lean = Math.atan(middle(px + 1) - middle(px)) * (180 / Math.PI);
    return `<path transform="translate(${px} ${middle(px + 2.5)}) rotate(${lean}) scale(0.88 0.82) translate(0 -4)" d="${RUNES[index]}" stroke="${color}" stroke-width="${stroke}" fill="none"/>`;
  };
  [0, 4, 6, 1, 7, 3].forEach((index, i) => marks.push(glyph(204 + i * 6.7, index, 1.1, COLORS[i % 2 ? 1 : 2])));
  [2, 5, 3, 1].forEach((index, i) => marks.push(glyph(245.4 + i * 5.6, index, 0.7, COLORS[i % 3])));
  return marks.join('');
};

export async function buildUnicornTextures({ lines, region }) {
  const [blade, grip, black, silver] = await Promise.all([
    katanaSteel(lines, region, {
      tint: [0.018, 0.018, 0.021], rough: 0.3, metal: 0.8, seed: 13, scratches: 50, calm: 0.5, keen: [0.16, 0.16, 0.17], hone: 0.6,
      draw: runes(lines), light: ({ print }) => print.color.map((c) => 0.75 * c * print.alpha),
    }),
    buildGrip(), satin([0.02, 0.02, 0.022], 0.6, 0.4, 81), satin([0.68, 0.69, 0.7], 1, 0.22, 82),
  ]);
  return { blade, grip, black, silver };
}
