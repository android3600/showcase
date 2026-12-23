// 아메리칸 스태퍼드셔 테리어의 표면 질감: 숯빛 몸체에 붉은 칠을 군데군데 뿌리고, 탄창은 검다
import { commonTextures, decals } from './crusher-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

const [RED, GRAY, STEEL] = [[0.2, 0.015, 0.014], [0.062, 0.062, 0.058], [0.3, 0.3, 0.295]];

/** 가운데가 진하고 둘레로 옅어지는 칠 자국 (0~1) */
const spot = (px, py, cx, cy, rx, ry) => 1 - smooth(Math.hypot((px - cx) / rx, (py - cy) / ry), 0.6, 1.25);

/**
 * 크러셔 그림(384x192)의 화소 자리에 붉은 칠이 얼마나 덮였는지 (0~1). 원본 그림에서 붉은 곳을 옮겼다
 */
export function redAt(px, py) {
  if (px < 85 && py < 77) return Math.max(1 - smooth(px - 0.45 * (py - 60), 58, 71), 0); // 뒤끝. 비스듬히 잿빛으로 넘어간다
  if (px < 95 && py >= 76) return 0.85 * (1 - smooth(py - 0.1 * (px - 56), 80, 90)); // 손잡이 위쪽
  if (px < 206) {
    const upper = 1 - smooth(py, 55.5, 59.5); // 기관부 윗부분
    const ledge = smooth(px, 138, 162) * (1 - smooth(py, 63, 67)); // 옆면의 턱
    const corner = 0.8 * spot(px, py, 196, 67, 24, 9);
    return Math.max(upper * smooth(px, 80, 90), ledge, corner);
  }
  // 앞쪽 옆판은 뒤쪽 아래만 붉다
  const hood = Math.max(spot(px, py, 283, 54, 22, 17), 0.9 * spot(px, py, 303, 62, 23, 8));
  return px < 278 ? 1 - smooth(px + (31 - py), 280, 296) : hood;
}

/** 은빛 덮개가 앞쪽 옆판 위로 드러난 자리. 칠이 닿지 않은 곳은 강철이 보인다 */
const isCover = (px, py) => px > 212 && py < Math.max(38, 46.4 - Math.max(0, px - 276));

/** 총 전체를 옆에서 덮는 그림 한 장. 뿌린 칠이라 경계가 알갱이지며 번진다 */
function coat(seed) {
  const [width, height] = [2048, 1024];
  return scuffs(width, 90, seed).then((scratch) => bake(width, height, 1, (x, y) => {
    const [px, py] = [(x / width) * 384, (y / height) * 192];
    const grain = noise(x / 1.7, y / 1.7);
    const cloud = layered(px / 30 + 3, py / 30, 4);
    const ragged = layered(px / 9, py / 9, 4) - 0.5;
    const s = scratch(x, y);
    const cover = isCover(px, py) && px > 276 ? 1 - smooth(px, 282, 296) : redAt(px, py);
    const edge = 4 * cover * (1 - cover);
    const red = clamp(cover + edge * (0.7 * ragged + 0.8 * (grain - 0.5))) * (1 - 0.45 * s);
    const base = isCover(px, py) ? STEEL : GRAY;
    return {
      color: base.map((c, i) => (mix(c, RED[i], red) + 0.05 * s) * (0.84 + 0.3 * cloud)),
      ao: 1,
      roughness: clamp(mix(0.47, 0.38, red) + 0.12 * (cloud - 0.5) + 0.05 * grain),
      metalness: mix(0.45, 0.2, red),
      height: 0.18 * grain - 0.4 * s,
    };
  }));
}

export async function buildAmstaffTextures() {
  const [common, painted, magazine, maroon, decal] = await Promise.all([
    commonTextures(), coat(621), matte([0.036, 0.041, 0.04], 0.2, 622), satin([0.13, 0.014, 0.014], 0.3, 0.42, 623), decals('AM STAFF', 'BARGHEST 12 GA'),
  ]);
  const { body: _body, panel: _panel, steel: _steel, ...rest } = common; // 붉은 칠로 덮인 표면은 뺀다
  return { ...rest, coat: painted, magazine, maroon, decal };
}
