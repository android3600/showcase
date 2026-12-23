// 위도우 메이커의 표면 질감: 얼룩지고 긁힌 청록색 칠, 갈색 이름판, 흰 붓글씨. 나머지는 아킬레스와 같다
import { commonTextures, DECALS, decals } from './achilles-textures.mjs';
import { paint } from './grit-textures.mjs';
import { sandRubber } from './metel-textures.mjs';
import { matte } from './nue-textures.mjs';
import { bake, clamp, layered, mix, scuffs, smooth } from './texture-tools.mjs';

/** 각인 모음의 자리표. 아킬레스의 각인에 붓글씨 둘을 더했다 */
export const WIDOW_DECALS = { ...DECALS, name: [0, 680, 1024, 190], initial: [320, 440, 220, 220] };

/** 남색과 청록이 얼룩져 섞인 광택 칠. 긁힌 자리에서 강철이 비친다 */
async function mottledTeal() {
  const size = 1024;
  const scratch = await scuffs(size, 90, 81);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const hue = smooth(layered(u * 5, v * 5, 5, 5, 5), 0.2, 0.85);
    const cloud = layered(u * 9 + 4, v * 9, 4, 9, 9);
    const chip = smooth(layered(u * 70 + 2, v * 70, 3, 70, 70), 0.76, 0.84);
    const bare = clamp(0.45 * chip + 0.45 * scratch(x, y));
    const shade = 0.7 + 0.6 * cloud;
    return {
      color: [[0.01, 0.016], [0.055, 0.13], [0.125, 0.15]].map(([navy, teal], i) => mix(mix(navy, teal, hue) * shade, [0.2, 0.33, 0.37][i], bare)),
      ao: 1,
      roughness: clamp(0.36 + 0.2 * (cloud - 0.5) + 0.1 * chip),
      metalness: mix(0.55, 0.85, bare),
      height: -0.6 * bare,
    };
  });
}

/** 붓으로 그은 글자의 획. 글자마다 가로 80, 세로 130 칸에 들어간다 */
const STROKES = {
  W: 'M4 12L20 122L40 52L58 120L76 8', I: 'M38 10L42 124', D: 'M14 8L18 122M10 12Q78 20 68 74Q60 112 16 122', O: 'M44 10Q6 16 10 70Q14 124 44 120Q76 112 70 58Q66 12 40 12',
  M: 'M8 124L14 12L40 82L64 8L74 122', A: 'M6 124L38 8L74 122M20 82L64 78', K: 'M14 8L18 124M70 12L18 72L74 122', E: 'M70 12L14 14L18 122L74 118M16 66L58 62', R: 'M14 124L12 10Q74 6 68 40Q62 68 16 70L74 124',
};
const write = (text) => [...text].map((c, i) => (c === ' ' ? '' : `<path transform="translate(${i * 92} ${[6, 0, 9, 3][i % 4]}) rotate(${[-2, 2, 0, 3][i % 4]} 40 60)" d="${STROKES[c]}"/>`)).join('');
const chalk = (body, width) => `<g fill="none" stroke="#d9dcda" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="58 4 90 3 34 5">${body}</g>`;

export async function buildWidowMakerTextures() {
  const more = `<g transform="translate(16 700) scale(0.98 1.15)">${chalk(write('WIDOW MAKER'), 15)}</g>
    <g transform="translate(345 465) scale(2.1 1.3)">${chalk(write('W'), 11)}</g>`;
  const [common, teal, frame, guard, grip, plate, stripe, decal] = await Promise.all([
    commonTextures(), mottledTeal(), matte([0.078, 0.08, 0.08], 0.3, 82), matte([0.066, 0.07, 0.069], 0.35, 83), sandRubber([0.062, 0.066, 0.064]),
    matte([0.075, 0.05, 0.043], 0.5, 84), paint([0.4, 0.41, 0.4], 85), decals({ ink: '#d98a4a', more }),
  ]);
  return { ...common, teal, frame, guard, grip, plate, stripe, decal };
}
