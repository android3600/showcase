// 해머 모델 만들기: 노랗게 칠한 긴 자루와 유압 실린더가 박힌 머리를 조립해 models/hammer.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:hammer 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, decalPlane, finish, shade, writeModel } from './model-tools.mjs';
import { buildSledgeTextures } from './sledge-textures.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 자루가 -X, 머리가 +X, 때리는 면이 -Y
// 해머 그림은 비스듬히 찍혀 있어, 똑바로 찍힌 사스콰치의 해머 그림에서 쟀다
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const AXIS = 94; // 자루의 축 (화소 y)
const CORE = 328; // 실린더의 축 (화소 x)
const GRIPS = [[38, 95], [213, 271]]; // 고무 손잡이 두 개의 양 끝 (화소 x)

const { block, box, rail, slab } = createShapes(X, Y);
const tiled = (pieces) => mergeGeometries(pieces.map((g) => finish(g, 1.1)));

/** 가운데 축에서 자루처럼 여덟 모로 깎은 단면 [z, 화소 y] */
function barSection(halfWide, halfTall, cut, center = AXIS) {
  const [w, c] = [halfWide / SCALE, cut / SCALE];
  return [[w - c, center - halfTall], [w, center - halfTall + cut], [w, center + halfTall - cut], [w - c, center + halfTall],
    [c - w, center + halfTall], [-w, center + halfTall - cut], [-w, center - halfTall + cut], [c - w, center - halfTall]];
}

/**
 * 위에서 본 단면을 세워 만든 기둥
 * @param {[number, number][]} section [화소 x, 앞뒤 위치(화소)]
 * @param {[number, number][]} levels 위에서 아래로 적은 [화소 y, 단면을 안으로 줄이는 길이(화소)]
 */
function pillar(section, levels) {
  const [xs, zs] = [0, 1].map((c) => section.map((p) => p[c]));
  const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
  const [halfX, halfZ] = [Math.max(...xs) - middle, Math.max(...zs)];
  const rings = levels.map(([py, inset]) => section.map(([px, pz]) =>
    new THREE.Vector3(X(middle + (px - middle) * (1 - inset / halfX)), Y(py), (pz * (1 - inset / halfZ)) / SCALE)));
  const points = [];
  for (let i = 0; i < rings.length - 1; i += 1) {
    section.forEach((_, k) => {
      const next = (k + 1) % section.length;
      const [a, b, c, d] = [rings[i][k], rings[i][next], rings[i + 1][k], rings[i + 1][next]];
      points.push(a, c, b, b, c, d);
    });
  }
  const flat = section.map(([px, pz]) => new THREE.Vector2(px, pz));
  const caps = THREE.ShapeUtils.triangulateShape(flat, []);
  for (const [ring, up] of [[rings[0], true], [rings.at(-1), false]]) {
    for (const [a, b, c] of caps) points.push(...(up ? [ring[a], ring[c], ring[b]] : [ring[a], ring[b], ring[c]]));
  }
  return new THREE.BufferGeometry().setFromPoints(points);
}

/** 위에서 본 다각형 단면을 앞뒤로 뒤집어 잇는다. half 는 앞쪽 절반만 왼쪽부터 적은 것이고, 결과는 시계 반대 방향으로 돈다 */
const mirrored = (half) => [...half, ...half.toReversed().map(([px, pz]) => [px, -pz])];

/** 실린더 축을 지나는 세로 통. profile 은 위에서 아래로 적은 [화소 y, 반지름(화소)], sides 가 작으면 각진 기둥이 된다 */
function upright(profile, sides = 40, turn = 0) {
  const g = new THREE.LatheGeometry(profile.toReversed().map(([py, r]) => new THREE.Vector2(r / SCALE, Y(py))), sides);
  return g.rotateY(turn).translate(X(CORE), 0, 0);
}

/** 칠한 자루와, 끝의 고리 */
const buildShaft = () => [
  rail(barSection(4.6, 6, 1.9), 37, 276, 0.004),
  slab([[41, 88], [34.4, 88.2], [32.6, 89.6], [32, 91.5], [32, 96.5], [32.6, 98.4], [34.4, 99.8], [41, 100]], 0.034, 0.004,
    [[[34.6, 90.6], [36.6, 90.6], [36.6, 97.4], [34.6, 97.4]]]),
];

/** 자루에서 머리로 갈라지는 팔: 가운데 얇은 판 위로 굵은 띠가 지난다 */
const buildNeck = () => [
  slab([[286, 90], [290, 88], [296, 85], [302, 76], [310, 61.5], [313.5, 58.5], [320, 58.5], [320, 98], [300, 98]], 0.055, 0.008),
  slab([[274, 88], [290.5, 88], [301, 95.6], [308, 95.6], [308, 114.4], [303, 114.4], [282.5, 98.6], [274, 98.6]], 0.075, 0.011),
  slab([[274, 97], [282, 97], [304, 113], [304, 116.8], [301.5, 116.2], [280.5, 100.2], [274, 100.2]], 0.052, 0.008),
];

/** 실린더를 양쪽에서 잡는 몸통 */
const buildHousing = () => [
  slab([[306, 70.5], [313.8, 58.5], [319.4, 58.5], [319.4, 97], [306, 97]], 0.15, 0.014),
  slab([[336.6, 58.5], [341, 58.5], [350.5, 72.5], [350.5, 75.5], [347.6, 78.6], [347.6, 97], [336.6, 97]], 0.15, 0.014),
  pillar(mirrored([[301, 12], [306, 20], [317, 20], [322.6, 12]]), [[95.6, 0.8], [96.4, 0], [113, 0]]),
  pillar(mirrored([[333.4, 12], [337.6, 20], [346.4, 20], [349.6, 14]]), [[95.6, 0.8], [96.4, 0], [113, 0]]),
  pillar(mirrored([[302.6, 14], [307.4, 21.2], [347, 21.2], [351.6, 14]]), [[111.6, 0.7], [112.3, 0], [116.4, 0], [117, 0.6]]),
  ...both((side) => [313.6, 342.4].map((px) => block(X(px), Y(107.6), side * 0.2, 0.034, 0.078, 0.03, 0.006))).flat(),
];

/** 몸통 안쪽을 막는 검은 판, 걸쇠 옆의 홈, 머리 사이 틈 */
const buildDark = () => [
  box(318, 60, 338.5, 114, 0.02, 0.004),
  ...both((side) => [310.6, 339.4].map((px) => block(X(px), Y(107.6), side * 0.199, 0.026, 0.074, 0.006, 0.002))).flat(),
  pillar(headSection(1.4), [[116.4, 0], [133, 0]]),
  upright([[88, 0], [88, 7.3], [90, 7.3], [90, 0]]),
  upright([[96.6, 0], [96.6, 7.2], [98.2, 7.2], [98.2, 0]]),
];

/** 위쪽을 덮는 각진 검은 뚜껑 */
const buildCap = () => [
  upright([[50.4, 0], [50.4, 7.8], [51.6, 9.6], [57.6, 14], [60.2, 14], [60.2, 0]], 8, Math.PI / 8),
  upright([[49.8, 0], [49.8, 3.4], [50.8, 3.8], [50.8, 0]], 6),
];

/** 무광 쇠로 된 유압 실린더와 피스톤, 옆의 안내 쇠 */
const buildPiston = () => [
  upright([[58, 0], [58, 8.1], ...[62, 66, 70, 74, 78].map((py) => [py, 8.1]), [80.6, 8.1], [81.8, 7.2], [81.8, 0]]),
  upright([[90, 0], [90, 6.2], [96.6, 6.2], [96.6, 0]]),
  upright([[98.2, 0], [98.2, 5.2], [105, 5.2], [113, 5.2], [113, 0]]),
  ...both((side) => [317.8, 338.2].map((px) => block(X(px), Y(92.6), side * 0.12, 0.05, 0.05, 0.07, 0.008))).flat(),
];
const buildBrass = () => [upright([[81.8, 0], [81.8, 7], [83.4, 7], [83.8, 5.6], [87, 5.6], [87.4, 6.6], [88.4, 6.6], [88.4, 0]])];

/** 때리는 머리의 단면: 모서리를 깎은 네모이고 앞뒤 가운데에 세로 홈이 있다. inset 만큼 안으로 줄인다 */
function headSection(inset = 0) {
  const front = [[303.4, 13], [304.2, 16.4], [306.2, 19.4], [309.2, 21.4], [312.6, 22.2], [324, 22.2], [326.4, 21.2], [327.8, 18.8], [330.2, 18.8], [331.6, 21.2], [334, 22.2],
    [343, 22.2], [346.4, 21.4], [349.4, 19.4], [351.4, 16.4], [352.2, 13]];
  const [middle, halfX, halfZ] = [327.8, 24.4, 22.2];
  return mirrored(front.map(([px, pz]) => [middle + (px - middle) * (1 - inset / halfX), pz * (1 - inset / halfZ)]));
}
export const HEAD = { top: 117, bottom: 142 };

/** 머리 옆면에 질감을 한 바퀴 두른다. 세로는 머리의 높이다 */
function wrapped(g) {
  const [p, uv, normal] = [g.getAttribute('position'), g.getAttribute('uv'), g.getAttribute('normal')];
  const angle = (i) => Math.atan2(p.getZ(i), p.getX(i) - X(327.8)) / (2 * Math.PI);
  for (let i = 0; i < p.count; i += 1) {
    const face = Math.abs(normal.getY(i)) > 0.9;
    const first = angle(i - (i % 3));
    const high = (Y(HEAD.top) - p.getY(i)) / (Y(HEAD.top) - Y(HEAD.bottom));
    // 때리는 면은 질감의 맨 아래, 갈린 쇠가 드러난 자리를 넓게 펴 쓴다
    if (face) uv.setXY(i, p.getX(i) * 0.8, 0.86 + 0.12 * (0.5 + p.getZ(i) / 0.5));
    else uv.setXY(i, angle(i) - Math.round(angle(i) - first), 0.01 + 0.82 * high);
  }
  return g;
}

/** 때리는 쇳덩이: 위 고리와 아래 머리 사이에 홈이 있다 */
const buildHead = () => [mergeGeometries([
  pillar(headSection(), [[117, 0.5], [117.6, 0], [121, 0], [125, 0], [129.4, 0], [130, 0.6]]),
  pillar(headSection(), [[131.4, 0.6], [132, 0], [135, 0], [138, 0], [139.6, 0.5], [141, 1.6], [141.8, 3.2], [142, 4.6]]),
].map((g) => wrapped(finish(g, 1.1))))];

/** 자루를 감싼 고무: 매끈한 등과, 아래쪽으로 촘촘히 난 마디 */
function buildGrips() {
  return GRIPS.flatMap(([left, right]) => {
    const [first, last] = [left + 2.6, right - 5.6];
    const count = 11;
    const step = (last - first) / count;
    return [
      rail(barSection(5.7, 6.3, 2.1), left + 0.6, right - 0.6, 0.004),
      rail([...barSection(6.5, 7, 2.3).slice(0, 2), [0.065, 91.8], [-0.065, 91.8], ...barSection(6.5, 7, 2.3).slice(6)], left, right, 0.006),
      ...Array.from({ length: count }, (_, i) => rail(barSection(6.5, 7, 2.3), first + i * step + 1.7, first + (i + 1) * step, 0.005)),
      rail(barSection(6.5, 7, 2.3), left, left + 2.4, 0.006),
      rail(barSection(6.5, 7, 2.3), right - 5.4, right, 0.006),
    ];
  });
}

/** 뚜껑의 자루 쪽 비탈에 박힌 붉은 등 */
const buildLamp = () => [block(0, 0, 0, 0.02, 0.05, 0.075, 0.007).rotateZ(-0.63).translate(X(316.3), Y(54.9), 0)];

/** 실린더에 새긴 글자. 둥근 면을 따라 휜다 */
const SHEET = { size: 512, label: [0, 0, 512, 176] };
function buildLabel() {
  return both((side) => {
    const g = decalPlane(SHEET, 'label', 0.19, 0.064, 14).rotateZ(-Math.PI / 2);
    const p = g.getAttribute('position');
    const radius = 0.0818;
    for (let i = 0; i < p.count; i += 1) {
      const turn = p.getX(i) / radius;
      p.setXYZ(i, radius * Math.sin(turn), p.getY(i), radius * Math.cos(turn));
    }
    g.computeVertexNormals();
    if (side < 0) g.rotateY(Math.PI);
    return g.toNonIndexed().translate(X(CORE), Y(70), 0);
  });
}

/**
 * 해머 계열의 부품을 만든다
 * @param {{ lamp?: boolean, label?: boolean }} [options] lamp 는 뚜껑의 붉은 등, label 은 실린더의 글자
 * @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]}
 */
export function buildHammerParts({ lamp = true, label = true } = {}) {
  const parts = [
    ['shaft', 'paint', tiled(buildShaft())],
    ['neck', 'paint', tiled(buildNeck())],
    ['housing', 'paint', tiled(buildHousing())],
    ['dark', 'black', tiled(buildDark())],
    ['cap', 'black', tiled(buildCap())],
    ['piston', 'steel', tiled(buildPiston())],
    ['brass', 'brass', tiled(buildBrass())],
    ['head', 'head', mergeGeometries(buildHead())],
    ['grips', 'rubber', tiled(buildGrips())],
    ...(lamp ? [['lamp', 'lamp', tiled(buildLamp())]] : []),
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.14, strength: 1.6 });
  if (label) parts.push({ name: 'label', geometry: mergeGeometries(buildLabel()), material: { surface: 'decal' } });
  return parts;
}

/** 해머 계열을 파일로 쓴다. look 은 `buildSledgeTextures` 에 넘기는 칠 */
export async function writeSledge(outputPath, name, options, look) {
  const { decal, ...surfaces } = await buildSledgeTextures({ ...look, sheet: SHEET, ...options });
  await writeModel(outputPath, name, buildHammerParts(options), surfaces, decal);
}

export const writeHammer = (outputPath) =>
  writeSledge(outputPath, 'hammer', { lamp: true, label: true }, { paint: [0.31, 0.172, 0.016], rubber: [0.034, 0.036, 0.038], seed: 5 });

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/hammer.glb');
  await writeHammer(output);
  const { size } = await stat(output);
  console.log(`models/hammer.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
