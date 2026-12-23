// 팽 모델 만들기: 옆면을 거칠게 파낸 야쿠트 칼과 가죽끈이 달린 손잡이를 models/fang.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:fang 로 다시 뽑는다.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { columnsBetween, lineThrough } from './blade-tools.mjs';
import { buildFangTextures } from './fang-textures.mjs';
import { assemble, createKnife, runDirectly } from './knife-tools.mjs';
import { writeModel } from './model-tools.mjs';
import { layered, mix, smooth } from './texture-tools.mjs';

// 그림(400x200)에서 잰 화소 위치를 그대로 쓴다. 손잡이가 -X, 칼끝이 +X, 위가 +Y
/** 칼날 질감 한 장이 덮는 범위 (화소) */
export const REGION = { left: 200, right: 362, top: 87, bottom: 112 };
const { X, Y, loft, barrel, cord, facets } = createKnife([200, 100], REGION);
export { X, Y };

const TIP = 359.7;
const HALF = 2.9; // 칼날 두께의 절반 (화소)
/** 날 끝선 [화소 x, 화소 y] */
export const EDGE = [[203, 109.9], [287.5, 109.9], [306.5, 108.7], [317, 107.4], [326.5, 105.7], [334, 103.8], [340.5, 101.7], [347.5, 98.8], [353.5, 95.4], [TIP, 89.8]];
const edge = lineThrough(EDGE);
const TOP = 89.4;

/** 앞면에 거칠게 파낸 홈이 닿는 정도 (0~1) */
export function fullerAt(px, py) {
  const wobble = 1.8 * (layered(px / 7, 3.1, 3) - 0.5);
  const low = mix(104.6, 102.6, smooth(px, 285, 322));
  return smooth(px + wobble, 214, 218) * (1 - smooth(px + 2 * wobble, 318, 324)) * smooth(py + wobble, 91.6, 93) * (1 - smooth(py + wobble, low - 1.4, low));
}
/** 홈 바닥에 남은 망치 자국의 높낮이 (0~1) */
export const hammered = (px, py) => layered(px / 5.2, py / 3.6 + 7, 3);

/** 한쪽은 볼록하고 다른 쪽은 거칠게 파인 칼날. 앞면과 뒷면을 따로 돌려준다 */
function buildBlade() {
  const thick = (px) => mix(0.1, HALF, smooth(TIP - px, 0, 46));
  const base = (px) => mix(TOP, edge(px), 0.62);
  const g = facets(columnsBetween(203, TIP, 1.1, EDGE.map(([px]) => px)), [
    (px) => [Math.min(TOP, edge(px) - 0.1), thick(px) * 0.8],
    // 홈을 팔 수 있게 줄을 촘촘히 나눈다
    ...Array.from({ length: 14 }, (_, i) => (px) => [mix(TOP, base(px), (i + 1) / 14), thick(px) * mix(0.86, 1, Math.min(1, (i + 1) / 4))]),
    (px) => [mix(TOP, edge(px), 0.86), Math.min(thick(px), 1.7)],
    (px) => [mix(TOP, edge(px), 0.96), Math.min(thick(px), 0.7)],
    (px) => [edge(px), 0.08],
  ]);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    if (p.getZ(i) <= 0.004) continue;
    const [px, py] = [p.getX(i) * 100 + 200, 100 - p.getY(i) * 100];
    const deep = fullerAt(px, py) * mix(0.35, 1.5, hammered(px, py));
    p.setZ(i, Math.max(0.003, p.getZ(i) - deep / 100));
  }
  const smoothSkin = toCreasedNormals(g, 0.5);
  const [front, back] = [[], []];
  const [triangle, face] = [new THREE.Triangle(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    triangle.setFromAttributeAndIndices(smoothSkin.getAttribute('position'), i, i + 1, i + 2);
    triangle.getNormal(face);
    (face.z > 0.2 ? front : back).push(i, i + 1, i + 2);
  }
  return [front, back].map((index) => {
    const half = smoothSkin.clone();
    half.setIndex(index);
    return half.toNonIndexed();
  });
}

const AXIS = 99.6;
/** 손잡이 토막. 앞뒤가 비스듬하고 가운데가 조금 부풀었다: [위 x, 아래 x], 높이, 두께의 절반 */
const segment = (from, to, high = 12.2, count = 6) => loft(Array.from({ length: count + 1 }, (_, i) => {
  const t = i / count;
  return { x: [mix(from[0], to[0], t), mix(from[1], to[1], t)], high, wide: high * 0.66 };
}), AXIS, { power: 0.86 });

export function buildFangParts() {
  const [front, back] = buildBlade();
  return assemble([
    ['blade', 'blade', front],
    ['blade-back', 'back', back],
    ['wood', 'wood', segment([121.4, 126], [166, 166])],
    ['horn', 'horn', segment([187, 187], [214, 206])],
    ['bone', 'bone', segment([168, 168], [183.6, 183.6], 12.4)],
    // 토막 사이에 끼운 얇은 테
    ['brass', 'brass', segment([165.8, 165.8], [168.2, 168.2], 12.3, 1)],
    ['black', 'horn', mergeGeometries([segment([119.6, 124.2], [120.4, 125], 11.4, 1), segment([184.8, 184.8], [186, 186], 12.1, 1)])],
    ['silver', 'silver', mergeGeometries([
      segment([118.4, 123], [119.8, 124.4], 11.6, 1), segment([120.2, 124.8], [121.6, 126.2], 12.3, 1),
      segment([183.4, 183.4], [185, 185], 12.3, 1), segment([185.8, 185.8], [187.2, 187.2], 12.3, 1), segment([213.6, 205.6], [215.8, 207.2], 12.3, 1),
    ])],
    // 손잡이 끝에 매단 가죽끈: 구슬 하나로 묶고 끝은 두 갈래로 풀렸다
    ['cord', 'cord', mergeGeometries([
      cord([[121, 99.9, 0], [112, 99.6, 0.3], [102, 99.8, -0.2], [92, 99.8, 0]], 1.05),
      cord([[80, 99.4, 0], [74, 98.9, 0.8], [66, 98.8, 1.4], [56, 97.6, 1], [48, 95.8, 0.4], [40.4, 93.9, 0]], 0.75),
      cord([[80, 100.2, 0], [73, 100.6, -0.8], [65, 101.6, -1.6], [58, 103, -1.4], [52, 104.4, -1]], 0.95),
      ...[[47.4, 104.4, -0.4], [47.8, 105.5, -1.4], [49, 106.2, -2]].map((end) => cord([[54, 103.9, -1.1], [51, 104.6, -1.1], end], 0.42, 10)),
    ])],
    ['bead', 'wood', barrel([[79, 0], [79, 2.8], [79.8, 3.5], [81.6, 3.6], [90.6, 3.6], [92.4, 3.5], [93.2, 2.8], [93.2, 0]], 99.8)],
  ], [X(222), X(236)]);
}

export async function writeFang(outputPath) {
  await writeModel(outputPath, 'fang', buildFangParts(), await buildFangTextures({ region: REGION, edge, fuller: fullerAt, hammered }));
}

await runDirectly(import.meta.url, 'fang', writeFang);
