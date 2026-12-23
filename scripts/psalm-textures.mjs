// 시편 11:6의 표면 질감: 불길이 타오르는 칠, 덩굴을 새긴 손잡이, 덮개에 쓴 흰 글씨
import sharp from 'sharp';
import { commonTextures } from './copperhead-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

/** 불길의 색. [자리, 색] 을 어두운 곳부터 적었다 */
const FIRE = [
  [0.32, [0.022, 0.006, 0.008]], [0.4, [0.1, 0.01, 0.008]], [0.49, [0.23, 0.024, 0.01]], [0.58, [0.4, 0.075, 0.01]], [0.67, [0.6, 0.19, 0.02]], [0.78, [0.8, 0.42, 0.09]],
];
const fireAt = (heat) => {
  const next = FIRE.findIndex(([at]) => at >= heat);
  if (next === 0) return FIRE[0][1];
  if (next < 0) return FIRE.at(-1)[1];
  const [[from, cool], [to, hot]] = [FIRE[next - 1], FIRE[next]];
  const t = smooth(heat, mix(from, to, 0.2), mix(from, to, 0.8)); // 붓으로 겹쳐 칠한 듯 색의 경계를 남긴다
  return cool.map((c, i) => mix(c, hot[i], t));
};

/** 몸체를 뒤덮은 불길 */
export async function flames() {
  const size = 1024;
  const scratch = await scuffs(size, 70, 611);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    // 잡음으로 자리를 비틀어 혀처럼 말려 오르게 한다
    const sway = layered(u * 3, v * 3, 3, 3, 3) - 0.5;
    const curl = layered(u * 5 + 11, v * 5, 3, 5, 5) - 0.5;
    const [a, b] = [u + 0.3 * sway + 0.08 * curl, v + 0.24 * curl - 0.1 * sway];
    const tongue = layered(a * 9 + 40, b * 6 + 40, 3, 9, 6);
    const heat = 0.44 + (tongue - 0.5) * 1.15 + 0.05 * (noise(u * 60, v * 60, 60, 60) - 0.5);
    const s = scratch(x, y);
    const soot = smooth(layered(u * 8 + 2, v * 8, 4, 8, 8), 0.6, 0.78);
    return {
      color: fireAt(heat).map((c) => c * mix(1, 0.4, soot) + 0.05 * s),
      ao: 1,
      roughness: clamp(0.4 + 0.12 * soot - 0.06 * s),
      metalness: 0.2,
      height: 0.25 * tongue - 0.4 * s,
    };
  });
}

/** 손잡이를 덮은 덩굴 새김: 휘어 감기는 줄과 잎을 잿빛으로 드러낸다 */
export function engraving() {
  const size = 768;
  return bake(size, size, 2, (x, y) => {
    const [u, v] = [x / size, y / size];
    const bend = layered(u * 7, v * 7, 2, 7, 7);
    const twist = layered(u * 7 + 31, v * 7 + 5, 2, 7, 7);
    const vine = Math.abs(Math.sin(bend * 44)) * Math.abs(Math.sin(twist * 38 + 1));
    const raised = smooth(vine, 0.16, 0.34);
    const wear = layered(u * 5, v * 5 + 3, 4, 5, 5);
    const tone = mix(0.016, 0.1 + 0.16 * wear, raised);
    return { color: [tone, tone * 1.01, tone], ao: mix(0.6, 1, raised), roughness: 0.55 - 0.12 * raised, metalness: 0.35, height: 1.5 * raised };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, verse: [0, 0, 1024, 250] };

/** 덮개 옆면에 흰 칠로 거칠게 쓴 이름. 글씨는 직접 그렸고 게임 이미지는 쓰지 않는다 */
function decals() {
  const letters = `<path d="M56 214V44Q120 24 134 74Q136 124 60 132"/><path d="M262 58Q202 26 180 74Q176 112 224 124Q276 142 254 190Q226 224 170 192"/>
    <path d="M300 216L352 36L402 214M318 152H388"/><path d="M448 38V206H532"/><path d="M572 216V44L624 132L678 40V214"/>
    <path d="M764 70L792 40V212"/><path d="M834 68L860 42V210"/><path d="M896 104V112M896 178V186"/><path d="M1000 48Q940 78 936 152Q938 210 972 208Q1008 200 1002 158Q988 122 940 148"/>`;
  // 칠이 흘러내린 자국
  const drips = [60, 118, 200, 254, 330, 398, 450, 520, 574, 676, 792, 858, 962].map((x, i) => `<path d="M${x} ${170 + (i % 3) * 12}V${216 + ((i * 17) % 32)}" stroke-width="7"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <defs><filter id="rough" x="-0.02" y="-0.05" width="1.04" height="1.1"><feTurbulence type="fractalNoise" baseFrequency="0.035 0.06" numOctaves="3" seed="11" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="11" result="d"/>
      <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -8 5.6" result="m"/><feComposite in="d" in2="m" operator="in"/></filter></defs>
    <g filter="url(#rough)" fill="none" stroke="#c4c2ba" stroke-opacity="0.92" stroke-width="22" stroke-linecap="round" stroke-linejoin="round">${letters}${drips}</g></svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildPsalmTextures() {
  const [common, fire, etched, decal] = await Promise.all([commonTextures(), flames(), engraving(), decals()]);
  const { body, stock, ...rest } = common; // 불길이 대신하는 표면은 뺀다
  return { ...rest, fire, etched, decal };
}
