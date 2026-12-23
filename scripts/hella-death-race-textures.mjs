// 데스레이스 헬라의 표면 질감: 긁히고 흙먼지 앉은 검은 칠, 갈색 장갑판, 붉은 둥근 표시
import { armorSurfaces, commonBadges, lime, plate } from './hella-enforcer-textures.mjs';
import { at, buildHellaSurfaces, plain } from './hella-textures.mjs';
import { paint } from './maimai-textures.mjs';

/** 붉은 둥근 표시. 새로 그렸다 */
const mark = '<circle cx="75" cy="75" r="64" fill="none" stroke="#b3282a" stroke-width="13"/><path d="M30 104 L52 42 H70 L62 66 H92 L112 46 L102 104 H84 L90 82 H56 L48 104Z" fill="#b3282a"/>';

/** 허리 아래로 짙어지는 흙먼지와 앞쪽의 짧은 줄 */
const DUST = 24;
const sideArt = (pen) => [
  ...Array.from({ length: DUST }, (_, i) => pen.rect(0, 0.86 - (i + 0.5) * 0.018, 5.2, 0.0185, '#857563', `opacity="${(0.42 * ((i + 1) / DUST)).toFixed(3)}"`)),
  ...[0.53, 0.565, 0.6].map((y) => pen.rect(-1.075, y, 0.075, 0.012, '#14120f')),
].join('');

export function buildDeathRaceTextures() {
  return buildHellaSurfaces({
    body: paint({ tint: [0.05, 0.044, 0.039], under: [0.2, 0.17, 0.14], rough: 0.46, metal: 0.4, chips: 0.28, seed: 131, grime: 0.18, swell: 0 }),
    ...armorSurfaces(),
    armor: plain([0.085, 0.066, 0.052], 0.55, 0.45, 132, 0.1, 0.35), handle: plain([0.2, 0.185, 0.165], 0.4, 0.8, 133, 0.06, 0.6), frame: plain([0.2, 0.18, 0.155], 0.4, 0.8, 134, 0.05),
    lime: lime(),
  }, { rust: { amount: 0.4, specks: 0.3, colors: [[92, 78, 64], [128, 110, 92]], seed: 71 }, side: sideArt, fade: 0.35, badges: commonBadges() + plate('NC.77') + at('emblem', mark) });
}
