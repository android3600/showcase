// 목스의 표면 질감: 검푸른 껍데기, 손잡이 밑의 파란 물감, 왼쪽 면에 직접 그린 갱단 그림
import { buildMetals, paste, worn } from './carnage-textures.mjs';
import { matte } from './nue-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, name: [0, 0, 1024, 209], heart: [0, 230, 300, 281], scrawl: [320, 230, 700, 164], kiss: [320, 420, 500, 338] };

const PINK = '#f0468c';
const BLUE = '#3fb4e6';
const LIPS = 'M0 60C40 10 78 -6 104 20C116 32 128 32 140 20C166 -6 204 10 244 60C200 122 164 140 122 140C80 140 44 122 0 60ZM30 60C70 50 92 46 122 54C152 46 174 50 214 60C176 74 150 80 122 78C94 80 68 74 30 60Z';
const HEART = 'M100 170C20 110 0 76 0 48C0 14 26 0 50 0C74 0 92 14 100 34C108 14 126 0 150 0C174 0 200 14 200 48C200 76 180 110 100 170Z';

/** 입술과 붓으로 쓴 글자, 하트. 게임 이미지는 쓰지 않고 새로 그렸다 */
const art = () => paste(`
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="${LIPS}" fill="${PINK}" fill-rule="evenodd" transform="translate(24 34)"/>
    <g stroke="${BLUE}" stroke-width="30" transform="translate(8 7)" opacity="0.75"><path d="M330 172L352 40L412 128L472 36L494 172M640 36C560 36 548 172 632 172C716 172 712 36 640 36M768 38L884 172M888 36L764 172"/></g>
    <g stroke="${PINK}" stroke-width="28"><path d="M330 172L352 40L412 128L472 36L494 172M640 36C560 36 548 172 632 172C716 172 712 36 640 36M768 38L884 172M888 36L764 172"/></g>
    <path d="M930 50L1000 50M930 104H984M930 158H1004" stroke="${BLUE}" stroke-width="12"/>
    <g transform="translate(46 262)"><path d="${HEART}" stroke="${PINK}" stroke-width="18"/><path d="M60 60L86 86M86 60L60 86M118 60L144 86M144 60L118 86M70 120Q100 100 132 120" stroke="${BLUE}" stroke-width="12"/></g>
    <g stroke-width="13" transform="translate(320 230)"><path d="M20 120Q60 20 100 120T180 120T260 120" stroke="${BLUE}"/>
      <path d="M330 34L348 84L400 86L358 116L374 148L330 126L288 148L302 116L262 86L312 84Z" transform="translate(40 -6)" stroke="${PINK}"/>
      <path d="M460 40L540 130M540 40L460 130M590 86H680M650 56L682 86L650 118" stroke="${BLUE}"/></g>
    <g transform="translate(362 450) scale(1.7)"><path d="${LIPS}" fill="${PINK}" fill-opacity="0.85" fill-rule="evenodd"/></g>
  </g>`);

/** 총 전체를 옆에서 본 자리(384x192)에 그린 칠: 펌프 손잡이 아래쪽에 파란 물감이 번졌다 */
async function splash() {
  const [width, height] = [2048, 1024];
  const scratch = await scuffs(width, 160, 641);
  return bake(width, height, 1, (x, y) => {
    const [px, py] = [(x / width) * 384, (y / height) * 192];
    const cloud = layered(px / 9, py / 9, 4);
    const grain = noise(x / 2.2, y / 2.2);
    const s = scratch(x, y);
    const run = layered(px / 6 + 9, py / 14, 4);
    const blue = smooth(py + 9 * (run - 0.5), 95.6, 99) * smooth(px + 26 * (cloud - 0.5), 262, 292);
    const light = blue * smooth(layered(px / 4 + 30, py / 4, 4), 0.52, 0.7) * smooth(px, 284, 304) * smooth(324 - px, 0, 10);
    const base = [0.05, 0.053, 0.058].map((c) => c * (0.8 + 0.4 * cloud) + 0.05 * s);
    return {
      color: base.map((c, i) => mix(mix(c, [0.02, 0.03, 0.16][i], blue), [0.05, 0.2, 0.5][i], light)),
      ao: 1, roughness: clamp(0.44 + 0.14 * (cloud - 0.5) + 0.05 * grain), metalness: 0.2, height: 0.06 * grain - 0.4 * s,
    };
  });
}

export async function buildMoxTextures() {
  const [metals, shell, frame, coat, decal] = await Promise.all([
    buildMetals(), worn([0.05, 0.053, 0.058], [0.13, 0.13, 0.13], 642, { metalness: 0.2 }), matte([0.085, 0.072, 0.066], 0.5, 643), splash(), art(),
  ]);
  return { ...metals, shell, frame, coat, decal };
}
