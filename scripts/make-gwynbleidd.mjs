// 그윈블리드 모델 만들기: 가지처럼 뻗은 날밑과 검은 거울 같은 양날의 긴 검을 models/gwynbleidd.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:gwynbleidd 로 다시 뽑는다.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { columnsBetween, lineThrough } from './blade-tools.mjs';
import { buildGwynbleiddTextures } from './gwynbleidd-textures.mjs';
import { assemble, createKnife, runDirectly } from './knife-tools.mjs';
import { both, writeModel } from './model-tools.mjs';
import { mix, smooth } from './texture-tools.mjs';

// 그림(400x200)에서 잰 화소 위치를 그대로 쓴다. 손잡이가 -X, 칼끝이 +X
/** 칼날 질감 한 장이 덮는 범위 (화소) */
export const REGION = { left: 124, right: 362, top: 93, bottom: 107 };
const { X, Y, plate, barrel, loft, facets } = createKnife([200, 100], REGION);
export { X, Y };

const AXIS = 100.1;
const TIP = 359.4;
/** 날 끝까지의 거리. 위아래가 같다 [화소 x, 화소] */
export const WIDTH = [[126, 5.4], [202, 4.9], [256, 4.1], [322, 2.8], [352, 2.2], [355.5, 1.7], [TIP, 0.05]];
/** 가운데 홈이 끝나는 자리 */
export const FULLER = { end: 226, half: 1.25 };
const width = lineThrough(WIDTH);

/** 가운데에 얕은 홈이 있는 양날 */
function buildBlade() {
  const thick = (px) => 1.75 * smooth(TIP - px, -4, 60) * mix(1, 0.72, smooth(px, 126, 340));
  const inner = (px) => Math.min(FULLER.half, width(px) * 0.4);
  const groove = (px) => thick(px) * mix(0.55, 1, smooth(px, FULLER.end - 7, FULLER.end + 2));
  const row = (side, reach, half) => (px) => [AXIS + side * reach(px), Math.max(0.04, half(px))];
  const shoulder = (px) => width(px) * 0.84;
  const edgeHalf = (px) => thick(px) * 0.42;
  return facets(columnsBetween(126, TIP, 2, [...WIDTH.map(([px]) => px), FULLER.end - 7, FULLER.end - 3, FULLER.end + 2]), [
    row(-1, width, () => 0.06), row(-1, shoulder, edgeHalf), row(-1, inner, thick), row(-1, (px) => inner(px) * 0.55, groove),
    row(1, (px) => inner(px) * 0.55, groove), row(1, inner, thick), row(1, shoulder, edgeHalf), row(1, width, () => 0.06),
  ]);
}

/** 날밑에서 앞으로 뻗은 가지. 가운데 마디에서 한 번 꺾인다 */
const buildBranches = () => mergeGeometries(both((side) => {
  const at = (list) => list.map(([px, off]) => [px, AXIS - side * off]);
  return mergeGeometries([
    plate(at([[123.6, 7.4], [127.4, 7.4], [128.4, 9.4], [132.8, 14.2], [131.4, 16.6], [128, 13.6], [124.4, 9.6]]), 1.7, 0.6),
    plate(at([[130.8, 14.4], [133.6, 13.6], [136, 14.4], [137.2, 16.2], [135.6, 17.8], [132.6, 17.2]]), 2, 0.8),
    plate(at([[135.2, 15.2], [138.4, 17.4], [146, 25.6], [146.1, 26.6], [145.2, 26.8], [135.4, 17.8]]), 1.2, 0.5),
  ]);
}));

const ring = (points, squash = 0.82) => barrel(points, AXIS, squash);

export function buildGwynbleiddParts() {
  const leather = (from, to, start, end, count) => loft(Array.from({ length: count + 1 }, (_, i) => {
    const px = mix(from, to, i / count);
    const high = mix(start, end, i / count);
    return { x: [px, px], high, wide: high * 0.8 };
  }), AXIS, { power: 1, sides: 40 });
  return assemble([
    ['blade', 'blade', buildBlade()],
    ['grip', 'leather', mergeGeometries([leather(88, 123.4, 4.1, 4.1, 20), leather(57, 86, 2.7, 3.9, 16)])],
    ['branches', 'iron', buildBranches()],
    // 날밑 가운데 토막과 손잡이 허리를 조인 고리
    ['block', 'dark', mergeGeometries([
      plate([[123.3, 92], [127.8, 92], [128.3, 95], [128.3, 105.2], [127.8, 108.2], [123.3, 108.2], [122.9, 105], [122.9, 95.2]], 3.9, 0.7),
      ring([[84.8, 0], [84.8, 4.5], [85.8, 5.1], [87.6, 5.1], [88.6, 4.5], [88.6, 0]]),
      ring([[50.6, 0], [50.6, 2.6], [52, 3.4], [54.6, 3.4], [56.4, 2.6], [57.6, 2.6], [57.6, 0]]),
    ])],
    // 여러 모로 깎아 벌어진 칼자루 끝
    ['pommel', 'iron', mergeGeometries([
      ring([[40, 0], [40.2, 1.8], [41.4, 4.2], [43.4, 6.1], [44.8, 6.3], [46.6, 5.2], [49, 4], [51.4, 3], [51.4, 0]], 0.7),
      ...both((side) => plate([[41.6, AXIS - side * 1], [43.8, AXIS - side * 4.6], [49.6, AXIS - side * 2.4], [49.6, AXIS - side * 0.8]], 4.5, 0.5)),
    ])],
  ], [X(134), X(146)]);
}

export async function writeGwynbleidd(outputPath) {
  await writeModel(outputPath, 'gwynbleidd', buildGwynbleiddParts(), await buildGwynbleiddTextures({ region: REGION, width, axis: AXIS, fuller: FULLER }));
}

await runDirectly(import.meta.url, 'gwynbleidd', writeGwynbleidd);
