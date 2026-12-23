// 토마호크 모델 만들기: 통쇠 한 장에 빗금 무늬 손잡이 판을 덧댄 손도끼를 models/tomahawk.glb 로 내보낸다
// 사용자가 고른 무기의 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:tomahawk 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createAxe } from './axe-tools.mjs';
import { clearShade, lineThrough, refine } from './blade-tools.mjs';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';
import { buildTomahawkTextures } from './tomahawk-textures.mjs';

// 그림(400x200)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 손잡이가 -X, 머리가 +X, 날이 -Y
const SCALE = 100;
export const X = (px) => (px - 198) / SCALE;
export const Y = (py) => (101 - py) / SCALE;
const { box, place, slab } = createShapes(X, Y);
const { bevel, coat, stud } = createAxe(X, Y);

/** 질감 한 장이 덮는 범위 (화소) */
export const GRIP_REGION = { left: 36, right: 316, top: 53, bottom: 109 };
export const HEAD_REGION = { left: 228, right: 362, top: 44, bottom: 158 };

const TANG = 2.9; // 통쇠 두께의 절반 (화소)
const HEAD = 3.4; // 머리 두께의 절반
const GRIP = 8; // 손잡이 판 바깥 면까지의 거리

/** 손잡이 쪽 통쇠. 아래쪽 가장자리와 손가락 받침이 손잡이 판 밖으로 드러난다 */
const TANG_OUTLINE = [[38.8, 87.5], [44.3, 75.7], [75, 70.8], [170.5, 56], [229.6, 56], [234, 53.4], [238, 53.4], [312, 55], [312, 97], [300, 93.4], [297, 91.4], [288, 88.4], [279, 86.7], [270, 85.4], [258, 83.6], [249, 83], [240, 82.6],
  [228, 82.6], [222, 84.2], [216, 87.1], [210, 92.8], [207, 97.7], [204.6, 101.4], [202.6, 102.3], [200.8, 101.4], [198, 96.5], [195, 90.6], [191.6, 88.4], [186, 88.3], [132, 88.5], [110, 89.4], [93, 90.8], [78, 92.6], [69, 93.9],
  [63.4, 96.4], [60, 100.1], [57, 104.6], [54.2, 105.7], [51, 103.7], [45, 96.7], [39.2, 89.8]];

const GRIP_OUTLINE = [[40.4, 87.4], [45.4, 77], [75, 72.2], [170.6, 57.2], [229, 57.2], [232.4, 60.4], [241, 61.6], [279, 61.6], [284, 64.8], [292.6, 68.8], [303, 60.8], [310.6, 60.8], [310.6, 90.4], [308.6, 91.6], [300, 88], [288, 84.7], [270, 81.8], [250, 79.8], [228, 79.6],
  [219.6, 81.4], [214, 84.4], [208, 85.6], [130, 86], [95, 88.3], [72, 91], [64, 93.2], [59.4, 96.6], [56, 101.6], [53.6, 103], [51.4, 101.6], [46, 95.4]];
/** 손잡이 판 두께: 뒤쪽 끝 앞에서 한 번 꺼지고, 앞쪽으로 가며 비탈을 이뤄 두꺼워진다. [화소 x, 배율] */
const SWELL = lineThrough([[60, 0.84], [67, 0.72], [73, 0.72], [75.5, 0.82], [120, 0.86], [156, 0.8], [168, 1], [290, 1], [311, 0.86]]);

function buildGrip() {
  const g = refine(refine(slab(GRIP_OUTLINE, GRIP / SCALE, 0.022)));
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setZ(i, p.getZ(i) * SWELL(p.getX(i) * SCALE + 198));
  return coat(g, GRIP_REGION);
}

/** 날을 갈기 시작하는 선과 날 끝선 [화소 x, 화소 y] */
export const CREASE = { bottom: [[309, 128], [318, 130.4], [330, 132.5], [341, 133.7], [350.3, 134]], front: [[357.4, 61], [354.6, 66], [353.4, 73], [352, 90], [351, 110], [350.3, 134]], back: [[306.4, 111], [309.8, 116], [310.6, 121], [309, 128]] };
export const EDGE = { bottom: [[281.4, 135.9], [285, 139.4], [291, 142.4], [300, 146.5], [309, 149.6], [318, 152.3], [327, 153.8], [336, 154.5], [356.6, 154.5]], front: [[358.4, 60], [358.2, 75], [357.6, 110], [356.6, 154.5]], back: [[305.6, 109.4], [300, 115.5], [291, 125], [281.4, 135.9]] };
/** 머리 앞쪽의 긴 홈. 안쪽 앞면에 작은 돌기가 세 개 있다 */
const SLOT = [[326.7, 47.5], [326.7, 113.4], [328, 115.4], [331, 116.3], [335, 115.5], [339, 113.3], [342, 109.4], [343.8, 104], [343.9, 100.6], [341.9, 99.4], [341.9, 97.6], [343.9, 96.4], [343.9, 84.2], [341.9, 83], [341.9, 81.2], [343.9, 80],
  [343.9, 67.6], [341.9, 66.4], [341.9, 64.6], [343.9, 63.4], [343.6, 57.4], [342, 53.6], [339, 50.6], [337.8, 47.5]];
const circle = (cx, cy, radius, count = 24) => Array.from({ length: count }, (_, i) => [cx + radius * Math.cos((i / count) * 2 * Math.PI), cy + radius * Math.sin((i / count) * 2 * Math.PI)]);

/** 날을 깎지 않은 머리 몸통 */
const HEAD_OUTLINE = [[300, 56.2], [306, 55.4], [309.4, 53], [311.8, 49.6], [315, 47.5], ...SLOT, [358.4, 47.5], [358.4, 60], [357.8, 61.2], [355, 66.2], [353.9, 73], [352.5, 90], [351.5, 110], [350.8, 134.4],
  [341, 134.2], [330, 133], [318, 130.9], [308.6, 128.4], [310.1, 121], [309.3, 116], [306.2, 110.6], [307.3, 104], [306, 100.4], [303, 96.5], [300.6, 94], [309, 90], [309, 62]];
const buildHead = () => coat(slab(HEAD_OUTLINE, HEAD / SCALE, 0.004, [circle(321.6, 52, 2), circle(353.9, 51.8, 2)]), HEAD_REGION);
/** 깎은 면 셋: 아래 날, 앞쪽 날, 뒤쪽 비탈 */
const buildEdges = () => mergeGeometries([
  bevel(CREASE.bottom, EDGE.bottom, HEAD + 0.03, 0.12, 48),
  bevel(CREASE.front, EDGE.front, HEAD + 0.03, 0.12, 48),
  bevel(CREASE.back, EDGE.back, HEAD + 0.03, 0.9, 24),
].map((g) => coat(g, HEAD_REGION)));

const buildTang = () => coat(slab(TANG_OUTLINE, TANG / SCALE, 0.007), { ...GRIP_REGION, top: 48 });

/** 등 쪽에 달린 스위치 상자와 미끄럼 막대 */
const buildHousing = () => mergeGeometries([
  slab([[230, 58], [237.4, 50.2], [271, 49.8], [271.4, 62], [231, 62]], 0.062, 0.012),
  slab([[270, 54.8], [284, 54.8], [284, 62], [270, 62]], 0.045, 0.006),
  slab([[284, 57.4], [292, 57.4], [292, 62], [284, 62]], 0.045, 0.004),
  ...both((side) => stud(295.4, 55, [[3.4, 3.7], [4.4, 3.7], [4.8, 3.2], [4.8, 2.3], [4, 2.1], [4, 0]], side)),
].map((g) => finish(g, 0.5)));
const buildFins = () => mergeGeometries([255.4, 258.8, 262.2, 265.6, 269].map((px) => finish(box(px - 1, 51, px + 1, 58.2, 0.069, 0.006), 0.5)));
const buildSwitch = () => mergeGeometries([[244.6, 251.4]].flatMap(([a, b]) => [finish(box(a, 51.8, b, 58, 0.069, 0.008), 0.5)]));

export const SCREWS = [[49.6, 84.8, 0.84], [153.6, 71.8, 0.83], [225.2, 67, 1], [301.4, 74, 0.9]];
/** 손잡이 판의 나사: 테가 두른 둥근 머리와 가운데 구멍 */
const buildScrews = () => mergeGeometries(SCREWS.flatMap(([px, py, swell]) => both((side) => {
  const face = GRIP * swell;
  return stud(px, py, [[face - 0.9, 0], [face - 0.9, 1.1], [face + 0.3, 1.4], [face + 0.5, 1.7], [face + 0.5, 2.6], [face + 0.1, 3], [face + 0.1, 3.4], [face + 0.4, 3.7], [face + 0.2, 4.3], [face - 1.6, 4.3]].toReversed(), side);
})).map((g) => finish(g, 0.5)));

/** 손잡이 판 앞을 막은 밝은 쇠 띠 */
const buildRim = () => mergeGeometries([finish(slab([[311, 60.4], [313.2, 60.4], [313.2, 91.4], [311.4, 93], [308.6, 92], [311, 90.6]], 0.066, 0.006), 0.5)]);

export const SHEET = { size: 512, mark: [0, 0, 512, 104] };
const buildMark = () => mergeGeometries(place(SHEET, 'mark', 0.36, 0.073, 320.4, 85, (HEAD + 0.06) / SCALE, Math.PI / 2).map((g) => g.toNonIndexed()));

/**
 * 토마호크 계열의 부품을 만든다
 * @param {[string, string, import('three').BufferGeometry][]} [extra] 덧붙일 부품 [이름, 표면, 도형]
 * @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]}
 */
export function buildTomahawkParts(extra = [], { mark = true } = {}) {
  const parts = [
    ['grip', 'grip', buildGrip()],
    ['tang', 'tang', buildTang()],
    ['head', 'head', buildHead()],
    ['edges', 'head', buildEdges()],
    ['housing', 'black', buildHousing()],
    ['fins', 'black', buildFins()],
    ['switch', 'steel', buildSwitch()],
    ['screws', 'screw', buildScrews()],
    ['rim', 'steel', buildRim()],
    ...extra,
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.1, strength: 1.4 });
  clearShade(parts[3].geometry, X(260), X(265)); // 얇은 날에는 틈새 그림자가 얼룩으로 남는다
  if (mark) parts.push({ name: 'mark', geometry: buildMark(), material: { surface: 'decal' } });
  return parts;
}

/** 질감을 그릴 때 쓰는 자리들 */
export const LAYOUT = { gripRegion: GRIP_REGION, headRegion: HEAD_REGION, grip: GRIP_OUTLINE, crease: CREASE, edge: EDGE, sheet: SHEET };

export async function writeTomahawk(outputPath) {
  const { decal, ...surfaces } = await buildTomahawkTextures(LAYOUT, { steel: [0.095, 0.097, 0.093], ground: [0.18, 0.17, 0.158], front: [0.42, 0.46, 0.44], rust: 0.04, blood: 0.5, seed: 9 });
  await writeModel(outputPath, 'tomahawk', buildTomahawkParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/tomahawk.glb');
  await writeTomahawk(output);
  const { size } = await stat(output);
  console.log(`models/tomahawk.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
