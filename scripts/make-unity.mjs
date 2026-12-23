// 자동 권총 모델 만들기: 도형을 조립해 models/unity.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:unity 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, decalPlane, finish, shade, writeModel } from './model-tools.mjs';
import { buildUnityTextures, DECALS } from './unity-textures.mjs';

// 여섯 배로 키운 그림에서 잰 화소 위치를 그대로 쓰고, 520화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 520;
const X = (px) => (px - 1150) / SCALE;
const Y = (py) => (575 - py) / SCALE;
const NOSE = 1857; // 앞코가 좁아지기 시작하는 자리
const FRONT = 1915; // 앞쪽 끝
const SLIDE_HALF = 0.2;
const FRAME_HALF = 0.185;
const GRIP_HALF = 0.235;

const { tube, block, slab, screw } = createShapes(X, Y);

/** 화소 범위로 만드는 상자 */
const box = (left, top, right, bottom, halfDepth, radius) =>
  block((X(left) + X(right)) / 2, (Y(top) + Y(bottom)) / 2, 0, X(right) - X(left), Y(top) - Y(bottom), 2 * halfDepth, radius);

/** 앞에서 본 단면 [z, 화소 y] 을 앞뒤로 길게 뽑는다 */
function rail(section, left, right, bevel = 0.012) {
  const shape = new THREE.Shape(section.map(([z, py]) => new THREE.Vector2(-z, Y(py))));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: X(right) - X(left) - 2 * bevel,
    bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 3,
  });
  g.rotateY(Math.PI / 2);
  g.translate(X(left) + bevel, 0, 0);
  return g;
}

/** 앞쪽 끝으로 갈수록 좁힌다 */
function narrow(geometry, amount, middleY) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const t = 1 - (amount * (p.getX(i) - X(NOSE))) / (X(FRONT) - X(NOSE));
    p.setY(i, middleY + (p.getY(i) - middleY) * (1 - (1 - t) * 0.35));
    p.setZ(i, p.getZ(i) * t);
  }
  return geometry;
}

/** 옆면에 붙는 고리 */
function ring(px, py, z, radius, thickness) {
  const g = new THREE.TorusGeometry(radius, thickness, 10, 36);
  g.translate(X(px), Y(py), z);
  return g;
}

/** 같은 몸체에 부품을 더하는 변형 모델이 쓰는 도구 */
export const shapes = { X, Y, tube, block, slab, screw, box, rail, ring, place };

/** 위쪽 모서리가 깎인 슬라이드 단면 */
const slideSection = [
  [-SLIDE_HALF, 272], [SLIDE_HALF, 272], [SLIDE_HALF, 180], [SLIDE_HALF - 0.075, 137],
  [-SLIDE_HALF + 0.075, 137], [-SLIDE_HALF, 180],
];

/** 분해용 핀 머리 */
const buildPin = () => both((side) => screw(1428, 322, side * (FRAME_HALF + 0.004), 0.09));

function buildSlide(pin) {
  // 뒤쪽 끝은 위로 갈수록 앞으로 기운다
  const rear = rail(slideSection, 513, 1002);
  const p = rear.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    if (p.getX(i) < X(700)) p.setX(i, p.getX(i) + ((p.getY(i) - Y(272)) / (Y(137) - Y(272))) * (35 / SCALE));
  }
  const serrations = Array.from({ length: 6 }, (_, i) => {
    const x = 622 + i * 50;
    return slab([[x + 5, 184], [x + 44, 184], [x + 28, 262], [x - 11, 262]], SLIDE_HALF + 0.018, 0.014);
  });
  return [
    rear,
    ...serrations,
    rail([[-SLIDE_HALF, 272], [SLIDE_HALF, 272], [SLIDE_HALF, 234], [-SLIDE_HALF, 234]], 996, 1248),
    rail(slideSection, 1243, NOSE + 3),
    narrow(rail(slideSection, NOSE - 1, FRONT), 0.22, Y(205)),
    ...pin,
    // 가늠자와 가늠쇠
    box(588, 119, 730, 146, 0.13, 0.012),
    ...both((side) => box(594, 94, 676, 126, 0.045, 0.01).translate(0, 0, side * 0.078)),
    slab([[1730, 144], [1737, 100], [1750, 95], [1800, 100], [1826, 116], [1828, 144]], 0.042, 0.01),
  ];
}

function buildFrame() {
  const body = [
    [506, 272], [NOSE + 3, 272], [NOSE + 3, 465], [1420, 465], [1392, 428], [1335, 385], [1015, 385], [950, 425],
    [900, 520], [888, 650], [838, 770], [803, 870], [788, 955], [775, 1010], [430, 992], [436, 930], [455, 855],
    [500, 735], [556, 612], [596, 518], [596, 465], [570, 432], [530, 416], [478, 416], [474, 388],
  ];
  // 방아쇠울 안쪽의 뚫린 자리
  const hole = [
    [975, 560], [985, 512], [1030, 474], [1100, 468], [1160, 446], [1290, 442], [1328, 456], [1355, 490],
    [1368, 535], [1362, 590], [1335, 628], [1285, 648], [1060, 648], [1015, 628], [985, 598],
  ];
  return [
    slab(body, FRAME_HALF, 0.03),
    narrow(slab([[NOSE - 10, 272], [FRONT, 272], [FRONT, 465], [NOSE - 10, 465]], FRAME_HALF, 0.02), 0.22, Y(370)),
    slab(
      [[880, 372], [1400, 372], [1440, 455], [1475, 500], [1475, 545], [1432, 597], [1395, 625], [1340, 652],
        [1290, 670], [1058, 670], [985, 642], [940, 638], [870, 672]],
      0.115, 0.03, [hole],
    ),
    // 총열 아래 둥근 띠
    slab([[1428, 455], [FRONT + 2, 455], [FRONT + 2, 548], [1470, 548], [1440, 515]], 0.165, 0.05),
  ];
}

/** 총열 아래의 홈이 난 레일 */
function buildRail() {
  return [
    box(1470, 535, 1908, 572, 0.1, 0.01),
    slab([[1470, 542], [1738, 542], [1730, 598], [1428, 598]], 0.14, 0.018),
    box(1752, 542, 1814, 598, 0.14, 0.014),
    slab([[1828, 542], [1916, 542], [1916, 580], [1902, 598], [1828, 598]], 0.14, 0.014),
  ];
}

function buildGrip() {
  return [
    slab([[748, 378], [913, 378], [874, 495], [792, 650], [737, 800], [694, 998], [468, 984], [480, 900], [552, 750],
      [625, 590], [695, 450]], GRIP_HALF, 0.055),
  ];
}

function buildSteel(emblem) {
  return [
    box(998, 143, 1246, 246, SLIDE_HALF - 0.03, 0.03), // 약실
    tube([[1905, 0.06], [1905, 0.098], [1922, 0.098], [1926, 0.09], [1926, 0.066], [1905, 0.06]], Y(208)), // 총구 테
    slab([[434, 1005], [768, 1017], [768, 1031], [434, 1019]], 0.215, 0.012), // 탄창 받침의 밝은 띠
    ...both((side) => ring(1428, 322, side * FRAME_HALF, 0.094, 0.009)),
    ...(emblem ? both((side) => ring(1637, 368, side * FRAME_HALF, 0.147, 0.0035)) : []),
  ];
}

function buildDark() {
  const z = FRAME_HALF + 0.002;
  const dimple = GRIP_HALF - 0.002;
  return [
    box(872, 190, 1006, 220, SLIDE_HALF + 0.004, 0.006), // 약실 뒤의 긴 틈
    // 방아쇠: 앞으로 굽은 얇은 판
    slab([[1022, 440], [1104, 440], [1098, 484], [1080, 512], [1052, 536], [1040, 570], [1050, 626], [1032, 612],
      [1014, 575], [1019, 530], [1040, 500]], 0.045, 0.014),
    // 공이치기: 구멍 뚫린 고리
    slab(
      [[388, 335], [393, 292], [428, 252], [455, 238], [482, 260], [540, 290], [540, 352], [402, 352]], 0.055, 0.014,
      [[[418, 312], [426, 296], [441, 291], [455, 300], [458, 316], [448, 331], [432, 332]]],
    ),
    slab([[796, 575], [800, 552], [820, 545], [872, 547], [913, 585], [908, 622], [884, 632], [815, 594]], GRIP_HALF + 0.012, 0.02),
    slab([[436, 1026], [770, 1036], [764, 1053], [745, 1060], [458, 1046], [440, 1038]], 0.205, 0.02), // 탄창 받침
    ...both((side) => screw(1068, 345, side * z, 0.028)),
    ...both((side) => screw(569, 363, side * z, 0.022)),
    ...both((side) => ring(640, 705, side * GRIP_HALF, 0.056, 0.012)),
    ...both((side) => ring(640, 865, side * GRIP_HALF, 0.056, 0.012)),
    ...both((side) => screw(640, 705, side * dimple, 0.026)),
    ...both((side) => screw(640, 865, side * dimple, 0.026)),
    tube([[1900, 0], [1900, 0.064], [1918, 0.064], [1918, 0]], Y(208)), // 총구 안쪽
    tube([[1900, 0], [1900, 0.05], [1919, 0.05], [1919, 0]], Y(345)), // 총구 아래 막대 끝
  ];
}

/** 옆면 좌우에 각인을 붙인다. 반대쪽도 글자가 뒤집히지 않는다 */
function place(sheet, name, width, height, px, py, z) {
  return both((side) => {
    const g = decalPlane(sheet, name, width, height);
    if (side < 0) g.rotateY(Math.PI);
    return g.translate(X(px), Y(py), side * z);
  });
}

function buildDecals(emblem) {
  return [
    ...(emblem ? place(DECALS, 'emblem', 0.27, 0.27, 1637, 368, FRAME_HALF + 0.002) : []),
    ...place(DECALS, 'caliber', 0.27, 0.0686, 1100, 205, SLIDE_HALF - 0.028),
  ];
}

/**
 * 같은 몸체를 쓰는 변형을 만들 수 있게 일부를 고를 수 있다
 * @param {object} options
 * @param {number} options.frameTile 몸체 질감 한 장이 덮는 길이
 * @param {boolean} options.emblem 옆면 문양을 넣을지
 * @param {string | null} options.rail 총열 아래 레일을 칠할 표면 이름. null 이면 뺀다
 * @param {string} options.pin 분해용 핀을 칠할 표면 이름
 * @param {Record<string, THREE.BufferGeometry[]>} options.extra 표면 이름마다 덧붙일 부품
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildUnityParts({ frameTile = 0.7, emblem = true, rail: railSurface = 'frame', pin = 'slide', extra = {} } = {}) {
  const join = (name, pieces, tile) => mergeGeometries([
    ...pieces,
    ...(railSurface === name ? buildRail() : []),
    ...(pin === name && name !== 'slide' ? buildPin() : []),
    ...(extra[name] ?? []),
  ].map((g) => finish(g, tile)));
  const parts = [
    ['frame', buildFrame(), frameTile],
    ['slide', buildSlide(pin === 'slide' ? buildPin() : []), 1.1],
    ['grip', buildGrip(), 0.5],
    ['steel', buildSteel(emblem), 0.4],
    ['dark', buildDark(), 0.4],
  ].map(([name, pieces, tile]) => ({ name, geometry: join(name, pieces, tile), material: { surface: name } }));
  shade(parts.map((part) => part.geometry));
  const decals = mergeGeometries([...buildDecals(emblem), ...(extra.decal ?? [])]).toNonIndexed();
  parts.push({ name: 'decals', geometry: decals, material: { surface: 'decal' } });
  return parts;
}

export async function writeUnity(outputPath) {
  const { decal, ...surfaces } = await buildUnityTextures();
  await writeModel(outputPath, 'unity', buildUnityParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/unity.glb');
  await writeUnity(output);
  const { size } = await stat(output);
  console.log(`models/unity.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
