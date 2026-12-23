// 셰프스 나이프 모델 만들기: 등이 한 단 파인 넓은 부엌칼을 models/chefs-knife.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:chefs-knife 로 다시 뽑는다.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { columnsBetween, lineThrough } from './blade-tools.mjs';
import { buildChefsKnifeTextures } from './chefs-knife-textures.mjs';
import { arc, assemble, createKnife, runDirectly } from './knife-tools.mjs';
import { writeModel } from './model-tools.mjs';
import { mix, smooth } from './texture-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓴다. 손잡이가 -X, 칼끝이 +X, 위가 +Y
/** 칼날 질감 한 장이 덮는 범위 (화소) */
export const REGION = { left: 128, right: 354, top: 69, bottom: 123 };
const { X, Y, plate, steelPlate, pin, facets } = createKnife([192, 96], REGION);
export { X, Y };

const TIP = 352;
const HALF = 1.9; // 칼날 두께의 절반 (화소)
/** 날을 갈기 시작한 선과 날 끝선 [화소 x, 화소 y] */
export const GRIND = [[137, 110.4], [200, 109.4], [225, 107.8], [250, 105.4], [270, 102.6], [290, 98.8], [305, 94.8], [320, 89.2], [334, 82.6], [TIP, 87.3]];
export const EDGE = [[137, 120.9], [170, 120.4], [210, 119.3], [238, 117.7], [258, 115.6], [272, 113.4], [295.5, 109], [316.5, 103], [328, 98.8], [338.5, 94.6], [TIP, 87.6]];
const [grind, edge] = [GRIND, EDGE].map(lineThrough);

/** 칼날: 손잡이 앞에서 솟고 가운데가 한 단 낮은 판과, 아래에 넓게 갈아 낸 날 */
function buildBlade() {
  const thick = (px) => mix(0.1, HALF, smooth(TIP - px, 0, 30));
  const lower = columnsBetween(137, 333, 6, GRIND.map(([px]) => px)).reverse().map((px) => [px, grind(px)]);
  const body = steelPlate([[132, 75.2], [146.6, 75], [149.4, 71.8], [151.6, 71.3], [154, 72.6], [157.5, 75.2], [175.5, 75.2], [182.5, 82], [255.5, 82], [262.5, 76.2], [283.5, 75.9], [294, 76.6], [304.5, 77.6], [318, 79.6], [328, 81.3], [333, 82.5], ...lower,
    [136, 109.5], [134.8, 98.5], [132.6, 96.2]], HALF, 0.35);
  const ground = facets(columnsBetween(137, TIP, 2, [...GRIND, ...EDGE].map(([px]) => px)), [
    (px) => [grind(px) - (px < 330 ? 0.4 : 0), thick(px) + 0.03],
    (px) => [grind(px) + 0.02, thick(px) + 0.03],
    (px) => [mix(grind(px), edge(px), 0.93), Math.min(thick(px), 0.4)],
    (px) => [edge(px), 0.08],
  ]);
  return mergeGeometries([body, ground]);
}

/** 손잡이를 고정한 못 자리 (화소) */
const RIVETS = [[53, 86.4], [103, 86.4]];
/** 뒤꿈치가 아래로 내려온 손잡이 */
const GRIP = [...arc(37.2, 80, 5.2, 180, 268, 8), [116, 74.8], [116, 98.1], [51.5, 98.1], [48.5, 97.3], [45.6, 97], [43, 98.2], [39.6, 99.8], [36.6, 99.8], [34.2, 98.6], [32.6, 96.4], [32, 94]];

export function buildChefsKnifeParts() {
  return assemble([
    ['blade', 'blade', buildBlade()],
    ['grip', 'grip', plate(GRIP, 5.6, 1.5)],
    ['bolster', 'bolster', plate([[117, 75], [137.4, 75], [122.6, 98.1], [117, 98.1]], 5.2, 0.8)],
    ['spacer', 'steel', plate([[115.4, 75.2], [117.6, 75.2], [117.6, 97.8], [115.4, 97.8]], 5.4, 0.4)],
    // 손잡이와 칼날 사이에 비스듬히 끼운 흰 띠
    ['band', 'band', plate([[137, 75], [146.8, 75], [133, 96.3], [129.4, 96.2], [122.4, 98.1]], 5, 0.8)],
    ['rivets', 'steel', mergeGeometries(RIVETS.flatMap(([px, py]) => [pin(px, py, 3, 5.75), pin(px, py, 2.1, 5.95)]))],
  ], [X(146), X(162)]);
}

export async function writeChefsKnife(outputPath) {
  await writeModel(outputPath, 'chefs-knife', buildChefsKnifeParts(), await buildChefsKnifeTextures({ region: REGION, grind, edge }));
}

await runDirectly(import.meta.url, 'chefs-knife', writeChefsKnife);
