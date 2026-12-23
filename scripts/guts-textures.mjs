// 거츠의 표면 질감: 선명한 초록 칠과 비스듬한 분홍 띠, 자줏빛 방아쇠
import { buildMetals } from './carnage-textures.mjs';
import { matte } from './nue-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

const GREEN = [0.012, 0.2, 0.07];
const PINK = [0.3, 0.045, 0.125];
const PRIMER = [0.09, 0.1, 0.095];

/** 분홍 띠의 자리. 거츠 그림(400x200)에서 잰 화소를 카니지 그림 자리로 옮겼다 */
const BANDS = [
  [[204, 64], [214, 60], [226, 60], [234, 66], [234, 70], [226, 81], [218, 90], [216, 104], [208, 97], [194, 89], [198, 78]],
  [[302, 58], [326, 58], [321, 67], [311, 78], [303, 86], [293, 94], [290, 102], [280, 108], [268, 95], [273, 89], [281, 83], [283, 79], [292, 71]],
];
/** 다각형 안쪽이면 양수인, 가장자리까지의 거리 */
function inside(polygon, x, y) {
  let [distance, within] = [Infinity, false];
  polygon.forEach(([ax, ay], i) => {
    const [bx, by] = polygon[(i + 1) % polygon.length];
    const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2));
    distance = Math.min(distance, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) within = !within;
  });
  return within ? distance : -distance;
}

/** 총 전체를 옆에서 덮는 그림 한 장(384x192) */
export async function coat() {
  const [width, height] = [2048, 1024];
  const scratch = await scuffs(width, 200, 651);
  return bake(width, height, 1, (x, y) => {
    const [px, py] = [(x / width) * 384, (y / height) * 192];
    const cloud = layered(px / 20, py / 20, 4);
    const grain = noise(x / 2.2, y / 2.2);
    const s = scratch(x, y);
    const near = px > 185 && px < 335 ? Math.max(...BANDS.map((band) => inside(band, px, py))) : -9;
    const pink = smooth(near + 1.6 * (layered(px / 3, py / 3, 3) - 0.5), -0.3, 0.3);
    const chip = Math.max(smooth(layered(px / 4 + 50, py / 4, 5), 0.8, 0.83), 0.5 * s);
    return {
      color: GREEN.map((c, i) => mix(mix(c, PINK[i], pink) * (0.82 + 0.36 * cloud), PRIMER[i], chip)),
      ao: 1, roughness: clamp(0.4 + 0.16 * (cloud - 0.5) + 0.05 * grain + 0.1 * chip), metalness: mix(0.08, 0.5, chip), height: 0.05 * grain - 0.4 * chip,
    };
  });
}

export async function buildGutsTextures() {
  const [metals, painted, plum, pink] = await Promise.all([buildMetals(), coat(), matte([0.09, 0.03, 0.1], 0.3, 652), matte(PINK, 0.1, 653)]);
  return { ...metals, coat: painted, plum, pink };
}
