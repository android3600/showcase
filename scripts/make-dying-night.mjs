// 다잉 나이트 모델 만들기: 렉싱턴 몸체에 긴 총열과 칼을 달아 models/dying-night.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:dying-night 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { buildDyingNightTextures, DECALS } from './dying-night-textures.mjs';
import { BARREL_Y, buildLexingtonParts, FRAME_HALF, plates, shapes, SLIDE_HALF } from './make-lexington.mjs';
import { both, writeModel } from './model-tools.mjs';

const { X, Y, pipe, rail, ring, screw, slab } = shapes;
const BLADE_HALF = 0.036;

/** 칼날의 비스듬한 면: 두꺼운 안쪽 선(inner)에서 얇은 날 끝 선(edge)까지. 두 선은 점의 수가 같고 +X 로 간다 */
function grind(inner, edge) {
  const points = [];
  const at = ([px, py], z) => new THREE.Vector3(X(px), Y(py), z);
  const upward = edge[1][1] < inner[1][1]; // 날이 위쪽에 있으면 면을 뒤집는다
  for (const side of [1, -1]) {
    for (let i = 1; i < inner.length; i += 1) {
      const [a, b] = [at(inner[i - 1], side * BLADE_HALF), at(inner[i], side * BLADE_HALF)];
      const [c, d] = [at(edge[i - 1], side * 0.003), at(edge[i], side * 0.003)];
      points.push(...((side > 0) === upward ? [a, b, d, a, d, c] : [a, d, b, a, c, d]));
    }
  }
  return new THREE.BufferGeometry().setFromPoints(points);
}

/** 총열 아래에 묶은 칼. 등에는 톱니가 있고 배는 안으로 파였다 */
function buildKnife() {
  const spineIn = [[1216, 354], [1300, 368], [1385, 383], [1448, 400]];
  const spineOut = [[1256, 342], [1322, 352], [1388, 369], [1455, 401]];
  const bellyIn = [[937, 489], [953, 449], [990, 423], [1054, 413], [1118, 420], [1161, 434], [1195, 444], [1289, 423], [1375, 408], [1448, 400]];
  const bellyOut = [[928, 501], [953, 486], [990, 472], [1054, 465], [1118, 472], [1166, 489], [1195, 515], [1289, 493], [1375, 457], [1455, 401]];
  const teeth = [1136, 1160, 1184].flatMap((x) => [[x, 340], [x + 8, 349], [x + 16, 350], [x + 23, 340]]);
  return {
    blade: [
      slab([[900, 396], [1124, 396], [1124, 341], ...teeth, ...spineIn, ...bellyIn.toReversed(), [880, 494], [880, 440]], BLADE_HALF, 0.004),
      slab([[832, 452], [880, 440], [912, 396], [975, 396], [952, 440], [932, 501], [856, 501], [834, 478]], 0.085, 0.022), // 손잡이 쪽 두꺼운 부분
    ],
    edge: [grind(spineIn, spineOut), grind(bellyIn, bellyOut)],
  };
}

function buildFront() {
  const { blade, edge } = buildKnife();
  const z = FRAME_HALF + 0.014;
  const section = [[-0.206, 270], [0.206, 270], [0.206, 185], [0.112, 119], [-0.112, 119], [-0.206, 185]];
  return [
    // 슬라이드 앞쪽 끝과 그 아래 턱
    ['collar', 'body', [rail(section, 1029, 1070, 0.01), ...plates([[1000, 256], [1066, 256], [1066, 284], [1010, 284]], 0.12, 0.208, 0.008)], 0.9],
    ['wrap', 'hazard', [slab([[822, 281], [1064, 281], [1070, 268], [1130, 268], [1135, 274], [1135, 393], [908, 395], [900, 368], [822, 322]], z, 0.02)], 0.474],
    ['barrel', 'steel', [pipe(1060, 1278, 0.096, 0.06, BARREL_Y)], 0.4],
    ['blade', 'blade', blade, 0.5],
    ['edge', 'edge', edge, 0.5],
    ['bolts', 'dark', [[942, 366], [1110, 366]].flatMap(([x, y]) => [
      ...both((side) => ring(x, y, side * z, 0.032, 0.008)), ...both((side) => screw(x, y, side * z, 0.024)),
    ]), 0.4],
  ];
}

/** 약실을 덮은 판의 테두리 */
const buildCover = () => plates([[474, 146], [614, 146], [614, 192], [606, 199], [474, 199]], 0.17, SLIDE_HALF + 0.004, 0.006,
  [[[482, 154], [606, 154], [606, 189], [602, 192], [482, 192]]]);

export const buildDyingNightParts = () => buildLexingtonParts({
  trigger: 'lime',
  magazine: 'lime',
  chamber: 'dark',
  sight: -172,
  front: [
    ...buildFront(),
    ['cover', 'body', [slab([[470, 125], [622, 125], [622, 200], [470, 200]], SLIDE_HALF - 0.012, 0.012), ...buildCover()], 0.9],
  ],
  marks: [
    ['scrawl', 0.46, 0.135, 716, 214, SLIDE_HALF + 0.002],
    ['marks', 0.24, 0.048, 752, 255, SLIDE_HALF + 0.002],
  ],
  sheet: DECALS,
});

export async function writeDyingNight(outputPath) {
  const { decal, ...surfaces } = await buildDyingNightTextures();
  await writeModel(outputPath, 'dying-night', buildDyingNightParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/dying-night.glb');
  await writeDyingNight(output);
  const { size } = await stat(output);
  console.log(`models/dying-night.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
