// 나이프 모델 만들기: 긴 홈이 뚫린 두꺼운 칼날과 검지 자리가 파인 손잡이를 models/knife.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:knife 로 다시 뽑는다.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { columnsBetween, lineThrough } from './blade-tools.mjs';
import { arc, assemble, createKnife, runDirectly } from './knife-tools.mjs';
import { buildKnifeTextures } from './knife-textures.mjs';
import { writeModel } from './model-tools.mjs';
import { mix, smooth } from './texture-tools.mjs';

// 그림(400x200)에서 잰 화소 위치를 그대로 쓴다. 손잡이가 -X, 칼끝이 +X, 위가 +Y
/** 칼날 질감 한 장이 덮는 범위 (화소) */
export const REGION = { left: 157, right: 362, top: 72, bottom: 129 };
const { X, Y, plate, steelPlate, rings, pin, facets } = createKnife([200, 100], REGION);
export { X, Y };

const HALF = 2.6; // 칼날 두께의 절반 (화소)
/** 등 아래 꺾인 선, 날을 갈기 시작한 선, 날 끝선 [화소 x, 화소 y] */
export const SWEDGE = [[164, 81.4], [304, 81.4], [359.8, 74.3]];
export const GRIND = [[179, 104], [181, 102], [185, 98.8], [190, 95.8], [197, 93.2], [203, 92.1], [284, 92], [290, 91], [296, 88.4], [301, 84.6], [304, 82.2], [307, 81.2], [359.8, 74.4]];
export const EDGE = [[180.5, 104.6], [192.5, 118], [281, 117.8], [288.5, 116.8], [294.5, 115.8], [303.5, 113.6], [311, 110.9], [318.5, 107.8], [326, 103.9], [332.5, 99.8], [340, 93.9], [346.3, 88.5], [353, 81.8], [359.8, 74.5]];
const [swedge, grind, edge] = [SWEDGE, GRIND, EDGE].map(lineThrough);

/** 손잡이와 칼날을 지나는 긴 홈 */
const SLOT = { left: 78.4, right: 272.4, top: 86.9, bottom: 90 };
const SLOT_AXIS = [(SLOT.top + SLOT.bottom) / 2, (SLOT.bottom - SLOT.top) / 2];
/** 홈은 손잡이 앞쪽과 칼날 뒤쪽으로 열린 틈으로 파서 이어지게 한다 */
const GRIP_SLOT = [[164.6, SLOT.top], ...arc(SLOT.left + SLOT_AXIS[1], ...SLOT_AXIS, 270, 90, 8), [164.6, SLOT.bottom]];
const BLADE_SLOT = [[160, SLOT.bottom], ...arc(SLOT.right - SLOT_AXIS[1], ...SLOT_AXIS, 90, -90, 8), [160, SLOT.top]];

/** 질감이 따라야 하는 선들 */
export const LAYOUT = { region: REGION, swedge, grind, edge, slot: SLOT };

/** 칼날: 홈이 뚫린 윗판, 비스듬한 등, 넓게 갈아 낸 날 */
function buildBlade() {
  const thick = (px) => mix(0.1, HALF, smooth(359.8 - px, 0, 34));
  const lower = columnsBetween(181, 304, 4, GRIND.map(([px]) => px)).reverse().map((px) => [px, grind(px)]);
  // 홈은 손잡이 안쪽(x 160)부터 뚫는다
  const body = steelPlate([[160, 81.2], [304, 81.2], ...lower, [177.2, 106.5], [173.9, 112.5], [172.1, 117.5], [171.4, 122.5], [171.1, 127], [165.6, 127], [164.6, 123.5], [164.6, 119.5], [162, 111], [160, 104], ...BLADE_SLOT],
    HALF, 0.35);
  const spine = facets(columnsBetween(158, 359.8, 3, SWEDGE.map(([px]) => px)), [
    (px) => [Math.min(74, swedge(px)), Math.min(1.5, thick(px))],
    (px) => [swedge(px), thick(px) + 0.02],
  ]);
  // 날 밑동은 갈지 않은 두꺼운 쇠다
  const blunt = (px) => Math.max(0.08, thick(px) - 0.098 * (edge(px) - grind(px)) - 3 * smooth(px, 190, 194));
  const ground = facets(columnsBetween(180.5, 359.8, 2, [...GRIND, ...EDGE].map(([px]) => px)), [
    (px) => [Math.max(swedge(px), grind(px) - 0.5), thick(px) + 0.03],
    (px) => [Math.max(swedge(px), grind(px)), thick(px) + 0.03],
    (px) => [mix(grind(px), edge(px), 0.95), mix(thick(px), blunt(px), 0.86)],
    (px) => [edge(px), blunt(px)],
  ]);
  return mergeGeometries([body, spine, ground]);
}

/** 손잡이 옆모습. 위에는 엄지가 걸리는 홈, 아래에는 검지 자리가 있다 */
const GRIP = [[40.1, 82.5], [46.5, 74.6], [50, 74], [102.5, 74], [105, 75.4], [107.5, 76], [110, 75.2], [111.5, 74], [115.5, 74], [118, 75.4], [120.5, 76], [123, 75.2], [124.5, 74], [130, 74], [132, 75.4], [134.5, 76], [137, 75.2], [138.5, 74],
  [143, 74], [145.4, 75.4], [147.5, 76], [150, 75.2], [152.5, 74], [164.6, 74], ...GRIP_SLOT, [164.6, 119.5], [163.9, 116], [162, 112], [159.5, 109.5], [157, 108], [153, 107.2], [149.5, 107.5], [146.5, 108.8], [143.4, 111.4], [140.5, 114.8], [137.6, 111.8], [134.5, 109.4], [130.5, 107.9],
  [73.5, 107.9], [70.4, 109.2], [68.2, 111.4], [66.5, 113.9], [61.5, 114.1], [56.5, 112.8], [52.5, 110.8], [47.5, 106.8], [43.1, 100.5], [41.3, 96.5], [40.1, 91.5]];
/** 손잡이 끝에 뚫린 초승달 모양 구멍 */
const CRESCENT = [...arc(66.5, 88, 20.2, 178, 102, 14), ...arc(66.5, 88, 18, 104, 178, 14)];

const buildGrip = () => plate(GRIP, 6.2, 1.5, [CRESCENT]);

/** 나이프와 스팅어가 함께 쓰는 몸체 */
export function buildKnifeParts() {
  return assemble([
    ['blade', 'blade', buildBlade()],
    ['grip', 'grip', buildGrip()],
    // 손잡이 끝을 두른 두 겹의 고리와 가운데 못
    ['groove', 'black', plate([...arc(66.5, 88, 15.6, 90, 268, 26), ...arc(66.5, 88, 13.2, 268, 90, 26)], 6.5, 0.4)],
    ['boss', 'steel', rings(66.5, 88, 3.2, 0.9, 6.1)],
    ['pivot', 'steel', pin(66.5, 88, 1.7, 6.6)],
    ['bolster', 'steel', mergeGeometries([
      plate([[157, 75.4], [164.9, 75.4], [164.9, 85], [158, 85], [155.6, 82], [155, 79]], 6.35, 0.4),
      plate([[158, 92], [164.9, 92], [164.9, 107.4], [160, 103], [156, 100], [155, 97]], 6.35, 0.4),
    ])],
  ], [X(168), X(184)]);
}

export async function writeKnife(outputPath) {
  await writeModel(outputPath, 'knife', buildKnifeParts(), await buildKnifeTextures(LAYOUT));
}

await runDirectly(import.meta.url, 'knife', writeKnife);
