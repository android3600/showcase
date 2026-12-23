// 치누크의 표면 질감: 잿빛 몸체에 뿌린 붉은 칠과 손으로 쓴 번호. 나머지는 큐비와 같다
import { commonTextures, decals } from './kyubi-textures.mjs';
import { matte } from './nue-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

const RED = [0.33, 0.014, 0.014];
const [COVER, GRIP, ROD] = [[0.077, 0.08, 0.069], [0.095, 0.099, 0.099], [0.03, 0.032, 0.033]];

/** 큐비 그림의 화소 자리에서 붉은 칠 경계까지의 거리. 양수면 칠한 쪽이다 */
function paintedDepth(px, py) {
  if (px < 105) return (84 - px) / 5; // 어깨받이. 막대로 갈수록 엷어진다
  if (px < 140) return (py - 95) / 3; // 손잡이 끝
  const blob = 1 - ((px - 218) / 15.5) ** 4 - ((py - 63.4) / 9.6) ** 4; // 번호 밑에 칠한 자리
  const front = (px - 250 - 0.9 * Math.max(0, py - 66)) / 3.4;
  return Math.max(blob * 2.4, front);
}

/** 총 전체를 옆에서 덮는 그림 한 장. 뿌린 칠이라 경계가 부드럽게 번진다 */
export async function coat() {
  const [width, height] = [2048, 1024];
  const scratch = await scuffs(width, 110, 91);
  return bake(width, height, 1, (x, y) => {
    const [px, py] = [(x / width) * 384, (y / height) * 192];
    const ragged = 1.5 * (layered(px / 7, py / 7, 4) - 0.5);
    const cloud = layered(px / 34 + 3, py / 34, 4);
    const grain = noise(x / 2.2, y / 2.2);
    const s = scratch(x, y);
    const chip = smooth(layered(px / 5 + 70, py / 5, 5), 0.82, 0.86);
    const red = smooth(paintedDepth(px, py) + ragged + 0.3 * (grain - 0.5), -0.6, 0.7) * (1 - chip) * (1 - 0.5 * s);
    const under = px < 105 ? ROD : px < 140 ? GRIP : COVER;
    return {
      color: under.map((c, i) => (mix(c, RED[i], red) + 0.06 * s) * (0.84 + 0.32 * cloud)),
      ao: 1,
      roughness: clamp(mix(0.5, 0.42, red) + 0.14 * (cloud - 0.5) + 0.05 * grain),
      metalness: mix(0.3, 0.08, red),
      height: 0.07 * grain + 0.3 * red - 0.4 * s,
    };
  });
}

/** 붉은 칠 위에 붓으로 쓴 번호 */
const number = `<defs><filter id="brush"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="14"/></filter></defs>
  <g transform="translate(0 130)" fill="none" stroke="#140c0c" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"><g filter="url(#brush)">
    <path d="M60 90V320M190 100L70 210L200 325"/><path d="M270 325V96Q400 80 400 156Q400 214 280 214L410 325"/><path d="M462 140L510 94V322"/><path d="M572 222H660"/>
    <path d="M840 190Q720 240 722 156Q732 84 800 92Q846 104 838 200L812 330"/><path d="M880 106H1000L922 330"/></g></g>`;

export async function buildChinookTextures() {
  const [common, painted, red, decal] = await Promise.all([commonTextures(), coat(), matte([0.2, 0.01, 0.012], 0.1, 33), decals(number)]);
  return { ...common, coat: painted, red, decal };
}
