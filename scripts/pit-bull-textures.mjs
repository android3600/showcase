// 핏불의 표면 질감: 검은 몸체 앞뒤로 거칠게 뿌린 붉은 칠. 나머지는 아약스와 같다
import { buildAjaxTextures } from './ajax-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

const RED = [0.27, 0.014, 0.013];
const BASE = [0.05, 0.054, 0.055];
const STEEL = [0.24, 0.245, 0.25];

/**
 * 아약스 그림의 화소 자리에서 붉은 칠 경계까지의 거리. 양수면 칠한 쪽이다
 * 뒤쪽 칠은 rear 보다 뒤, 앞쪽 칠은 front 보다 앞이다
 */
function paintedDepth(px, py) {
  if (px > 315 && py > 58) return 328 - px; // 총열
  const [rear, front] =
    py < 45.6 ? [0, 214] // 윗막대
      : py < 49.9 ? [156, px < 250 ? 193 : 214] // 받침 레일
        : py < 56 ? [172, 250] // 위 몸체와 앞덮개 지붕
          : py < 60.2 ? [168, 248 + (py - 56) * 1.2]
            : [157, py < 70 ? 253 + (py - 60) * 1.8 : 294];
  return Math.max(rear - px, px - front);
}

/** 총 전체를 옆에서 덮는 그림 한 장. 경계가 들쭉날쭉하고, 벗겨진 점에서 바탕이 비친다 */
export async function coat() {
  const [width, height] = [2048, 1024];
  const scratch = await scuffs(width, 130, 91);
  return bake(width, height, 1, (x, y) => {
    const [px, py] = [(x / width) * 384, (y / height) * 192];
    const ragged = 15 * (layered(px / 7, py / 7, 5) - 0.5) + 5 * (layered(px / 1.6 + 40, py / 1.6, 3) - 0.5);
    const cloud = layered(px / 34 + 3, py / 34, 4);
    const grain = noise(x / 2.2, y / 2.2);
    const s = scratch(x, y);
    const chip = smooth(layered(px / 5 + 70, py / 5, 5), 0.76, 0.8);
    // 뒤쪽 틀의 윗면은 칠이 거의 닳아 은빛이 돈다
    const rubbed = smooth(121 - px + 8 * (cloud - 0.5), 0, 2) * smooth(56 - py, 0, 1.5);
    const red = smooth(paintedDepth(px, py) + ragged, -0.4, 0.5) * (1 - chip) * (1 - 0.9 * rubbed) * (1 - 0.6 * s);
    const barrel = px > 316.4 && py > 58 ? 1 : 0;
    const under = BASE.map((c, i) => mix(mix(c, 0.2, rubbed), STEEL[i], barrel) + 0.07 * s);
    const shade = 0.82 + 0.36 * cloud;
    return {
      color: under.map((c, i) => mix(c, RED[i], red) * shade),
      ao: 1,
      roughness: clamp(mix(mix(0.5, 0.29, barrel), 0.45, red) + 0.14 * (cloud - 0.5) + 0.05 * grain),
      metalness: mix(mix(0.45, 0.95, barrel), 0.1, red),
      height: 0.13 * (1 - barrel) * grain + 0.5 * red - 0.4 * s,
    };
  });
}

export async function buildPitBullTextures() {
  const [common, painted] = await Promise.all([buildAjaxTextures(), coat()]);
  return { ...common, coat: painted };
}
