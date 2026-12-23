// HA-4 그리트 모델 만들기: 도형을 조립해 models/grit.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:grit 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildGritTextures, DECALS } from './grit-textures.mjs';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 10배로 키운 그림에서 잰 위치를 그대로 쓰고, 540화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 540;
const X = (px) => (px - 1990) / SCALE;
const Y = (py) => (900 - py) / SCALE;
const TUBE_PX = 405; // 연두색 통의 가운데 높이
const TUBE = 0.25;
const HOUSING_HALF = 0.235; // 뒤쪽 각진 덮개
const BARREL_PX = 420;
const BARREL_Y = Y(BARREL_PX);
const BARREL = 0.204;
const BORE = 0.075;
const GRIP_HALF = 0.15;
const LEAN = 0.267; // 손잡이가 뒤로 누운 각도

const { block, slab, screw, box, rail, ring, place, tube, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
/** 옆면에서 손잡이 기울기에 맞춘 상자 */
const tilted = (px, py, z, w, h, d, radius) => block(0, 0, 0, w, h, d, radius).rotateZ(-LEAN).translate(X(px), Y(py), z);

/** 원호를 따라가는 단면 점 [z, 화소 y]. 각도는 바로 위가 0, +z 쪽이 양수 */
const arc = (py, radius, from, to, count = 32) => Array.from({ length: count + 1 }, (_, i) => {
  const angle = from + ((to - from) * i) / count;
  return [radius * Math.sin(angle), py - radius * Math.cos(angle) * SCALE];
});

/** 둘레의 일부만 남긴 통의 단면 */
const shell = (py, outer, inner, from, to) => [...arc(py, outer, from, to), ...arc(py, inner, to, from)];

/** 모서리가 둥근 네모 단면. notches 는 옆면을 앞뒤로 지나는 홈 [위, 아래] */
function rounded(half, top, bottom, radius, notches = [], depth = 0.022) {
  const r = radius * SCALE;
  const right = [
    ...arc(top + r, radius, 0, Math.PI / 2, 10).map(([z, py]) => [z + half - radius, py]),
    ...notches.flatMap(([a, b]) => [[half, a], [half - depth, a + 3], [half - depth, b - 3], [half, b]]),
    ...arc(bottom - r, radius, Math.PI / 2, Math.PI, 10).map(([z, py]) => [z + half - radius, py]),
  ];
  return [...right, ...right.map(([z, py]) => [-z, py]).reverse()];
}

/** 노리쇠가 보이게 위가 열린 가운데 통 */
const buildTube = () => [
  rail(shell(TUBE_PX, TUBE - 0.004, 0.226, 1.1, 2 * Math.PI - 1.1), 1716, 1958, 0.005),
];

/** 뒤쪽 각진 덮개 */
const buildHousing = () => [
  rail(rounded(HOUSING_HALF, 264, 550, 0.1, [[322, 340], [468, 494]]), 1450, 1726, 0.012),
  rail(rounded(HOUSING_HALF + 0.006, 258, 330, 0.06), 1716, 1744, 0.008),
  // 윗면의 낮은 턱
  box(1500, 256, 1626, 280, 0.12, 0.01),
  box(1640, 256, 1712, 280, 0.12, 0.01),
];

/** 총열을 물고 있는 앞쪽 통. 옆으로 긴 틈이 나 있다 */
const buildSleeve = () => {
  const cut = Math.acos((TUBE_PX - 440) / SCALE / (TUBE + 0.004));
  const low = Math.acos((TUBE_PX - 470) / SCALE / (TUBE + 0.004));
  return [
    rail(arc(TUBE_PX, TUBE + 0.004, 0, 2 * Math.PI, 56).slice(0, -1), 1950, 2036, 0.008),
    rail(shell(TUBE_PX, TUBE + 0.004, 0.2, -cut, cut), 2026, 2092, 0.006),
    rail(shell(TUBE_PX, TUBE + 0.004, 0.2, low, 2 * Math.PI - low), 2026, 2106, 0.006),
    slab([[1970, 262], [2076, 256], [2090, 262], [2090, 290], [1970, 290]], 0.1, 0.012),
  ];
};

/** 방아쇠울 안쪽 */
const GUARD = smoothOutline([
  [1966, 612], [2070, 610], [2150, 612], [2172, 630], [2174, 680], [2164, 718], [2136, 736], [2060, 738], [2006, 726], [1962, 706],
  [1938, 690], [1946, 650],
], 100);
const PIVOT = Array.from({ length: 28 }, (_, i) => [2246 + 13 * Math.cos((i / 14) * Math.PI), 680 + 13 * Math.sin((i / 14) * Math.PI)]);

/** 손잡이 위 몸통과 방아쇠울 */
const buildFrame = () => [
  slab([
    [1900, 546], [2060, 548], [2250, 562], [2264, 604], [2296, 640], [2312, 690], [2312, 730], [2262, 730], [2222, 744], [2170, 766], [2040, 768],
    [1980, 750], [1920, 718], [1900, 700],
  ], 0.082, 0.02, [GUARD, PIVOT]),
  // 손잡이 뒤 위쪽의 턱
  slab([[1674, 540], [1790, 540], [1790, 760], [1660, 740], [1664, 700], [1642, 656], [1650, 610], [1668, 590]], 0.108, 0.02),
];

const buildGrip = () => [
  slab([
    [1768, 520], [1960, 520], [1958, 620], [1938, 716], [1800, 1262], [1790, 1290], [1710, 1282], [1660, 1246], [1596, 1240], [1520, 1122],
    [1530, 1074], [1570, 964], [1642, 770], [1672, 712], [1730, 660], [1756, 580],
  ], GRIP_HALF, 0.05),
];

/** 손잡이 뒤의 가로 골. 손잡이 뒷선을 따라 내려간다 */
const buildRibs = () => {
  const back = [[740, 1650], [770, 1642], [964, 1570], [1074, 1530]];
  return Array.from({ length: 12 }, (_, i) => {
    const py = 744 + (320 * i) / 11;
    const k = back.findIndex(([y]) => y >= py);
    const [[y0, x0], [y1, x1]] = [back[k - 1], back[k]];
    const px = x0 + ((x1 - x0) * (py - y0)) / (y1 - y0);
    return [tilted(px + 54, py + 14, 0, 0.13, 0.03, 2 * GRIP_HALF + 0.018, 0.012), tilted(px + 14, py + 3, 0, 0.066, 0.03, 0.235, 0.012)];
  }).flat();
};

/** 통 속의 노리쇠, 뒤 덮개 윗면, 방아쇠울 위의 밝은 띠, 탄창 바닥, 손잡이의 걸쇠 */
const buildBright = () => [
  tube([[1730, 0], [1730, 0.222], [1948, 0.222], [1948, 0]], Y(TUBE_PX)),
  rail([...arc(403, 0.196, -0.95, 0.95, 24), [0.1, 362], [-0.1, 362]], 1300, 1456, 0.008),
  slab([[2058, 534], [2096, 532], [2096, 546], [2058, 548]], 0.09, 0.005),
  slab([[2110, 532], [2264, 548], [2264, 560], [2110, 548]], 0.09, 0.005),
  slab([[1402, 1688], [1390, 1722], [1398, 1738], [1606, 1792], [1622, 1782], [1628, 1752]], 0.122, 0.012),
  ...sides((side) => [
    tilted(1690, 1114, side * GRIP_HALF, 0.22, 0.024, 0.04, 0.008),
    tilted(1682, 1146, side * GRIP_HALF, 0.21, 0.026, 0.05, 0.008),
    screw(2500, 480, side * 0.182, 0.026),
    screw(2566, 497, side * 0.182, 0.026),
    // 나사 가운데의 밝은 심
    screw(1935, 417, side * (TUBE - 0.003), 0.013),
    screw(1674, 398, side * (HOUSING_HALF - 0.001), 0.016),
    ring(2275, 502, side * 0.186, 0.028, 0.008),
    ring(2246, 680, side * 0.08, 0.034, 0.008),
  ]),
];

/** 노리쇠 손잡이 */
const buildKnob = () => [
  box(1890, 196, 1974, 250, 0.075, 0.018),
];

/** 매끈한 총열. 앞쪽에 홈 두 줄이 파여 있다 */
const buildBarrel = () => [
  tube([
    [1990, BORE], [1990, BARREL], [2404, BARREL], [2408, BARREL - 0.014], [2424, BARREL - 0.014], [2428, BARREL], [2448, BARREL],
    [2452, BARREL - 0.02], [2468, BARREL - 0.02], [2472, BARREL], [2688, BARREL], [2702, BARREL - 0.01], [2711, BARREL - 0.028],
    [2715, BARREL - 0.052], [2715, 0.128], [2704, 0.12], [2704, BORE + 0.012], [2698, BORE], [1990, BORE],
  ], BARREL_Y),
  slab([[2548, 316], [2560, 288], [2590, 204], [2598, 196], [2632, 196], [2636, 288], [2654, 316]], 0.028, 0.006),
];

const buildCopper = () => [
  tube([[2409, BARREL - 0.03], [2409, BARREL - 0.01], [2423, BARREL - 0.01], [2423, BARREL - 0.03]], BARREL_Y),
  tube([[2453, BARREL - 0.03], [2453, BARREL - 0.015], [2467, BARREL - 0.015], [2467, BARREL - 0.03]], BARREL_Y),
];

/** 뒤 마개, 총열 아래 받침과 레일, 손잡이 앞 띠와 밑동 */
const buildDark = () => [
  // 여러 단으로 된 뒤 마개
  rail(rounded(0.186, 312, 510, 0.07, [[368, 380], [398, 410], [428, 440]], 0.016), 1306, 1456, 0.008),
  rail(rounded(0.16, 336, 480, 0.05), 1284, 1316, 0.008),
  rail(rounded(0.12, 362, 440, 0.04), 1268, 1296, 0.008),
  box(1396, 490, 1448, 530, 0.09, 0.012),
  // 노리쇠 손잡이의 목과 통 속
  box(1904, 240, 1962, 300, 0.05, 0.008),
  // 통 아래를 받치는 등뼈
  box(1456, 500, 2100, 554, 0.15, 0.014),
  box(1466, 540, 1670, 568, 0.1, 0.012),
  // 총열 아래를 감싼 덮개
  rail(shell(BARREL_PX, BARREL + 0.01, BARREL - 0.02, 1.86, 2 * Math.PI - 1.86), 2040, 2606, 0.006),
  box(2208, 476, 2312, 536, 0.18, 0.012),
  slab([[2470, 456], [2600, 456], [2600, 536], [2470, 536]], 0.176, 0.012),
  // 레일과 그 아래 뭉치
  box(2230, 520, 2676, 552, 0.15, 0.008),
  box(2318, 546, 2672, 566, 0.125, 0.006),
  box(2600, 506, 2672, 572, 0.14, 0.01),
  slab([[2322, 562], [2670, 562], [2664, 640], [2644, 692], [2330, 692], [2322, 680]], 0.125, 0.012),
  box(2590, 680, 2642, 740, 0.06, 0.012),
  ...sides((side) => [2362, 2522].map((px) => {
    const g = new THREE.CapsuleGeometry(0.04, 0.17, 3, 14);
    return g.translate(X(px), Y(656), side * 0.118);
  })),
  // 손잡이 앞의 검은 띠
  slab([[1930, 716], [1950, 716], [1812, 1276], [1786, 1276]], 0.07, 0.012),
  // 손잡이 밑동
  slab([
    [1518, 1112], [1600, 1150], [1660, 1200], [1796, 1262], [1794, 1290], [1776, 1340], [1744, 1364], [1690, 1362], [1580, 1296], [1520, 1262],
    [1502, 1230], [1500, 1180],
  ], GRIP_HALF + 0.012, 0.045),
  trigger([[1996, 600, 74], [2004, 640, 60], [2016, 680, 38], [2032, 716, 18]], 0.052),
  ...sides((side) => [
    screw(1935, 417, side * (TUBE - 0.006), 0.034),
    screw(1674, 398, side * (HOUSING_HALF - 0.004), 0.042),
    screw(1514, 334, side * (HOUSING_HALF - 0.004), 0.03),
    screw(1712, 634, side * 0.102, 0.026),
    tilted(1688, 1132, side * GRIP_HALF, 0.13, 0.05, 0.026, 0.006),
    screw(2275, 502, side * 0.178, 0.022),
  ]),
];

/** 손잡이 밖으로 길게 나온 탄창 */
const buildMagazine = () => [
  slab([[1552, 1240], [1722, 1300], [1706, 1370], [1604, 1766], [1406, 1712], [1522, 1312]], 0.108, 0.022),
  // 옆면을 따라 눌린 줄과 남은 총알을 보는 구멍 테
  ...sides((side) => [
    tilted(1640, 1530, side * 0.108, 0.035, 0.68, 0.014, 0.006),
    ...[1410, 1520, 1630].map((py) => ring(1618 - (py - 1410) * 0.274, py, side * 0.107, 0.022, 0.006)),
  ]),
];

const DEFAULT_DECALS = [
  ['warning', 0.82, 0.152, 1777, 838, GRIP_HALF + 0.003, Math.PI / 2 + LEAN],
  ['stencil', 0.33, 0.142, 1553, 404, HOUSING_HALF + 0.003],
  ['plate', 0.43, 0.13, 1507, 1604, 0.111, Math.PI / 2 + LEAN],
];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.body] 통과 손잡이까지 이어지는 칠
 * @param {string} [options.housing] 뒤쪽 각진 덮개
 * @param {string} [options.sleeve] 총열을 문 앞쪽 통
 * @param {string} [options.frame] 방아쇠울과 몸통
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.ribs] 손잡이 뒤의 골
 * @param {string} [options.knob] 노리쇠 손잡이
 * @param {string} [options.barrel] 총열과 가늠쇠
 * @param {string} [options.bright] 노리쇠와 밝은 부품
 * @param {string} [options.accent] 검은 부품
 * @param {string} [options.magazine] 탄창
 * @param {string} [options.signal] 총열의 고리 두 줄
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildGritParts({
  body = 'green', housing = body, sleeve = body, frame = body, grip = body, ribs = grip, knob = body, barrel = 'barrel', bright = 'bright',
  accent = 'dark', magazine = 'magazine', signal = 'copper', decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['tube', body, buildTube(), 1],
    ['housing', housing, buildHousing(), 1],
    ['sleeve', sleeve, buildSleeve(), 1],
    ['frame', frame, buildFrame(), 1],
    ['grip', grip, buildGrip(), 1],
    ['ribs', ribs, buildRibs(), 1],
    ['knob', knob, buildKnob(), 1],
    ['barrel', barrel, buildBarrel(), 0.8],
    ['copper', signal, buildCopper(), 0.4],
    ['bright', bright, buildBright(), 0.6],
    ['dark', accent, buildDark(), 0.6],
    ['magazine', magazine, buildMagazine(), 0.8],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));

  parts.push({ name: 'void', geometry: finish(plug(2480, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({
    name: 'decals',
    geometry: mergeGeometries(decals.flatMap((plate) => place(sheet, ...plate))).toNonIndexed(),
    material: { surface: 'decal' },
  });
  return parts;
}

export async function writeGrit(outputPath) {
  const { decal, ...surfaces } = await buildGritTextures();
  await writeModel(outputPath, 'grit', buildGritParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/grit.glb');
  await writeGrit(output);
  const { size } = await stat(output);
  console.log(`models/grit.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
