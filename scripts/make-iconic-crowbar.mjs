// 신화 크로우바 모델 만들기: 붉은 칠을 한 육각 쇠막대와 크게 휜 은빛 갈고리를 models/iconic-crowbar.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:iconic-crowbar 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createSweep, forked, lengthOf, sectionOf, stationsAlong } from './bar-tools.mjs';
import { buildIconicCrowbarTextures } from './iconic-crowbar-textures.mjs';
import { shade, writeModel } from './model-tools.mjs';

// 그림(400x200)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 납작한 끝이 -X, 갈고리가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 200) / SCALE;
export const Y = (py) => (100 - py) / SCALE;
const sweep = createSweep(X, Y);
const AXIS = 82.3; // 곧은 자루의 축 (화소 y)
const [HALF, WIDE] = [5.6, 6.4]; // 육각 자루의 위아래, 좌우 두께 절반 (화소)

// 막대가 지나는 길: [화소 x, 화소 y, 위아래 두께 절반, 좌우 너비 절반, 납작한 정도(0 육각 ~ 1 판)]
const PATH = [
  [41.6, 51.2, 0.9, 7.6, 1], [45.4, 55.6, 2.4, 7.7, 1], [49.8, 60.6, 3.7, 7.6, 1], [55, 66.6, 4.7, 7.2, 0.9], [60.4, 72.6, 5.3, 6.8, 0.6],
  [66, 78, 5.6, WIDE, 0.25], [72.4, 81.4, HALF, WIDE, 0], [80, AXIS, HALF, WIDE, 0], [110, AXIS, HALF, WIDE, 0], [160, AXIS, HALF, WIDE, 0],
  [210, AXIS, HALF, WIDE, 0], [260, AXIS, HALF, WIDE, 0], [309, AXIS, HALF, WIDE, 0], [328, 82.4, HALF, WIDE, 0],
  [338, 84.8, HALF, WIDE, 0.05], [346.4, 90.2, HALF, WIDE, 0.1], [352, 98, HALF, WIDE, 0.15], [353.6, 107, HALF, 6.5, 0.25],
  [351, 116, 5.5, 6.6, 0.4], [345.6, 124, 5.2, 6.9, 0.6], [339.4, 131.6, 4.7, 7.3, 0.85], [333.4, 139, 3.4, 7.8, 1], [327, 146.4, 1.3, 8.2, 1],
];
const SPLIT = 19; // 갈고리 끝이 두 갈래로 갈라지기 시작하는 점의 번호
const GAP = 3.3; // 갈라진 틈의 너비 절반 (화소)
/** 칠이 시작하고 끝나는 자리 (화소 x). 왼쪽은 검은 쇠, 오른쪽은 은빛 쇠 */
export const PAINT = { from: 112, to: 309.4 };

const bar = stationsAlong(PATH);

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildIconicCrowbarParts() {
  const parts = [{ name: 'bar', geometry: forked(sweep, bar, SPLIT, GAP), material: { surface: 'bar' } }];
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.12, strength: 1.5 });
  return parts;
}

/** 질감을 그릴 때 쓰는 막대의 치수: 길이(화소), 칠의 경계, 길이 비율 u 마다 모서리가 지나는 둘레 자리 */
function layout() {
  const length = lengthOf(bar);
  const edges = bar.map(sectionOf).map((section) => section.edges);
  const alongAt = (px) => bar.find(({ at }) => at.x >= px).along;
  return {
    length, from: alongAt(PAINT.from), to: alongAt(PAINT.to),
    edgesAt: (u) => edges[Math.max(0, bar.findIndex(({ along }) => along >= u * length - 1e-6))],
  };
}

export async function writeIconicCrowbar(outputPath) {
  await writeModel(outputPath, 'iconic-crowbar', buildIconicCrowbarParts(), await buildIconicCrowbarTextures(layout()));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/iconic-crowbar.glb');
  await writeIconicCrowbar(output);
  const { size } = await stat(output);
  console.log(`models/iconic-crowbar.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
