// 진추-마루의 표면 질감: 제조사 이름이 찍힌 윤나는 검은 칼날, 빗금이 파인 고무 손잡이
import { facing, katanaSteel } from './katana-tools.mjs';
import { satin, word } from './tamayura-textures.mjs';
import { bake, clamp, layered, noise, smooth } from './texture-tools.mjs';

/** 엇갈린 빗금이 파인 고무 */
function rubber() {
  const size = 1024;
  return bake(size, size, 1.6, (x, y) => {
    const [u, v] = [x / size, y / size];
    const groove = (phase) => smooth(Math.abs(((phase % 1) + 1) % 1 - 0.5), 0.08, 0.22);
    const bumps = Math.min(groove((u + v) * 40), groove((u - v) * 40));
    const cloud = layered(u * 6, v * 6, 4, 6, 6);
    const grain = noise(u * 300, v * 300, 300, 300);
    return {
      color: [0.034, 0.037, 0.037].map((c) => c * (0.45 + 0.55 * bumps + 0.5 * cloud)),
      ao: 1, roughness: clamp(0.62 + 0.2 * (cloud - 0.5) - 0.08 * bumps), metalness: 0.05, height: 1.3 * bumps + 0.25 * grain,
    };
  });
}

/** 칼날에 인쇄된 제조사 이름과 그 뒤로 흐려지는 회로 무늬. 직접 그렸다 */
const print = (back) => `${facing(back, 148.6, `<g transform="translate(127 97.2) scale(0.043)" fill="none" stroke="#9aa3a0" stroke-opacity="0.7" stroke-width="19" stroke-linejoin="round">${word('arasaka', 145, 1)}</g>`)}
  <g fill="none" stroke="#6f7b77" stroke-width="0.35" stroke-opacity="0.55">
    <path d="M176 99H184L186 97.4H199 M180 101.2H193L195 99.8H207 M190 95.8H196 M203 97.6H214L215.5 96.4H224"/>
    <path d="M187.4 99.3L189 97.8L190.6 99.3L189 100.8Z M209.4 99L210.8 97.7L212.2 99L210.8 100.3Z"/></g>`;

export async function buildJinchuTextures({ lines, region }) {
  const [blade, grip, black, silver] = await Promise.all([
    katanaSteel(lines, region, { tint: [0.018, 0.02, 0.021], rough: 0.17, metal: 0.75, seed: 27, scratches: 24, calm: 0.7, keen: [0.2, 0.205, 0.21], hone: 0.6, draw: print }),
    rubber(), satin([0.019, 0.02, 0.021], 0.6, 0.4, 91), satin([0.4, 0.41, 0.41], 1, 0.36, 92),
  ]);
  return { blade, rubber: grip, black, silver };
}
