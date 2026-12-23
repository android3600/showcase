// 바게스트 헬라의 표면 질감: 먼지 앉은 연회색 칠, 황토색 강철 휠, 연두색 사냥개 표시
import { armorSurfaces, commonBadges, plate } from './hella-enforcer-textures.mjs';
import { at, buildHellaSurfaces, plain } from './hella-textures.mjs';
import { paint } from './maimai-textures.mjs';

/** 둥근 연두 바탕에 이를 드러낸 사냥개 머리. 새로 그렸다 */
const hound = '<circle cx="75" cy="75" r="72" fill="#a9d420"/><circle cx="75" cy="75" r="61" fill="none" stroke="#1a1f0c" stroke-width="5"/><g fill="#1a1f0c"><path d="M42 34 L62 50 L82 46 L100 30 L102 56 L122 74 L118 84 L96 84 L112 94 L100 104 L78 96 L70 116 L48 104 L38 78Z"/></g><path d="M80 60 L94 64 L82 69Z" fill="#a9d420"/><path d="M92 84 L95 92 L99 84Z M104 84 L107 91 L111 84Z" fill="#a9d420"/>';

/** 앞쪽의 짧은 줄 셋과 옆면을 가로지르는 접힌 선 */
const sideArt = (pen) => [...[0.53, 0.565, 0.6].map((y) => pen.rect(-1.075, y, 0.075, 0.012, '#2b2923')), pen.rect(-2.135, 0.675, 0.21, 0.011, '#6d675c')].join('');

export function buildBarghestTextures() {
  return buildHellaSurfaces({
    body: paint({ tint: [0.235, 0.21, 0.18], under: [0.13, 0.11, 0.09], rough: 0.56, metal: 0.1, chips: 0.35, seed: 121, grime: 0.22, swell: 0 }),
    ...armorSurfaces(),
    wheel: plain([0.2, 0.135, 0.088], 0.62, 0.3, 122, 0.18, 0.8),
  }, { rust: { amount: 0.3, specks: 0.15, colors: [[74, 60, 48], [112, 92, 72]], seed: 58 }, side: sideArt, fade: 0.25, badges: commonBadges() + plate('NC.77') + at('emblem', hound) });
}
