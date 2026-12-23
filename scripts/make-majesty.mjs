// 여왕 폐하 모델 만들기: 유니티 몸체에 소음기와 레이저 장치를 더해 models/her-majesty.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:majesty 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildMajestyTextures, DECALS } from './majesty-textures.mjs';
import { buildUnityParts, shapes } from './make-unity.mjs';
import { both, writeModel } from './model-tools.mjs';

const { X, Y, tube, block, slab, screw, box, rail, ring, place } = shapes;
const SILENCER_HALF = 0.165;
const UNIT_HALF = 0.19; // 레이저 장치 몸통
const POD_HALF = 0.215; // 그 위로 도드라진 뭉치
const BARREL_Y = Y(208);

/** 총구에 끼운 각진 소음기. 앞쪽 끝은 아래로 갈수록 뒤로 기운다 */
function buildSilencer() {
  const section = [
    [-SILENCER_HALF, 300], [-SILENCER_HALF + 0.035, 319], [SILENCER_HALF - 0.035, 319], [SILENCER_HALF, 300],
    [SILENCER_HALF, 190], [SILENCER_HALF - 0.075, 124], [-SILENCER_HALF + 0.075, 124], [-SILENCER_HALF, 190],
  ];
  const body = rail(section, 1962, 2643, 0.014);
  const p = body.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    if (p.getX(i) > X(2400)) p.setX(i, p.getX(i) - ((Y(124) - p.getY(i)) / (Y(124) - Y(319))) * 0.06);
  }
  return [body, box(1938, 262, 1980, 316, 0.12, 0.012)];
}

/** 총열 아래에 매단 레이저 장치 */
function buildUnit() {
  return [
    slab([[1478, 477], [1915, 477], [1915, 745], [1867, 786], [1800, 800], [1640, 800], [1478, 640]], UNIT_HALF, 0.025),
    slab([[1471, 495], [1524, 495], [1767, 658], [1787, 731], [1767, 812], [1718, 853], [1583, 853], [1439, 706],
      [1455, 597]], POD_HALF, 0.03),
    ...both((side) => block((X(1856) + X(1912)) / 2, Y(664), side * UNIT_HALF, 0.105, 0.16, 0.02, 0.008)),
  ];
}

function buildUnitDark() {
  return [
    slab([[1690, 780], [1867, 780], [1863, 824], [1828, 820], [1785, 850], [1690, 850]], 0.15, 0.02),
    ...both((side) => screw(1655, 752, side * POD_HALF, 0.1)),
    ...both((side) => screw(1535, 688, side * POD_HALF, 0.036)),
    ...both((side) => {
      const slot = block(0, 0, 0, 0.1, 0.028, 0.016, 0.007);
      slot.rotateZ(-0.6);
      return slot.translate(X(1572), Y(605), side * POD_HALF);
    }),
    tube([[2600, 0], [2600, 0.062], [2634, 0.062], [2634, 0]], BARREL_Y), // 소음기 구멍
    tube([[1900, 0], [1900, 0.06], [1921, 0.06], [1921, 0]], Y(610)), // 레이저 렌즈
  ];
}

function buildShiny() {
  return [
    tube([[1912, 0], [1912, 0.105], [1932, 0.105], [1934, 0.096], [1950, 0.096], [1952, 0.108], [1968, 0.108], [1968, 0]], BARREL_Y),
    tube([[2600, 0.062], [2600, 0.082], [2636, 0.082], [2636, 0.062], [2600, 0.062]], BARREL_Y),
    tube([[1900, 0.06], [1900, 0.082], [1924, 0.082], [1924, 0.06], [1900, 0.06]], Y(610)),
    ...[[2215, 206], [2566, 206]].flatMap(([px, py]) => both((side) => ring(px, py, side * (SILENCER_HALF + 0.003), 0.038, 0.012))),
    ...[[2215, 206], [2566, 206]].flatMap(([px, py]) => both((side) => screw(px, py, side * SILENCER_HALF, 0.02))),
    ...both((side) => ring(1655, 752, side * POD_HALF, 0.118, 0.014)),
    ...both((side) => ring(1535, 688, side * POD_HALF, 0.048, 0.009)),
    ...[[1737, 522], [1845, 522]].flatMap(([px, py]) => both((side) => screw(px, py, side * UNIT_HALF, 0.026))),
  ];
}

export function buildMajestyParts() {
  return buildUnityParts({
    emblem: false,
    rail: null,
    pin: 'steel',
    extra: {
      frame: buildUnit(),
      steel: buildShiny(),
      dark: [...buildSilencer(), ...buildUnitDark()],
      decal: [
        ...place(DECALS, 'logo', 0.5, 0.109, 2388, 252, SILENCER_HALF + 0.002),
        ...place(DECALS, 'plate', 0.72, 0.076, 1610, 222, 0.202),
        ...place(DECALS, 'laser', 0.235, 0.075, 1822, 583, UNIT_HALF + 0.002),
      ],
    },
  });
}

export async function writeMajesty(outputPath) {
  const { decal, ...surfaces } = await buildMajestyTextures();
  await writeModel(outputPath, 'her-majesty', buildMajestyParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/her-majesty.glb');
  await writeMajesty(output);
  const { size } = await stat(output);
  console.log(`models/her-majesty.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
