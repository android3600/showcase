// 머피의 법칙 모델 만들기: 끈 고리가 달린 손잡이와 고리를 줄줄이 끼운 봉을 models/murphys-law.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:murphys-law 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { skin } from './make-electric-baton.mjs';
import { createShapes, finish, shade, writeModel } from './model-tools.mjs';
import { buildMurphysLawTextures } from './murphys-law-textures.mjs';
import { mix } from './texture-tools.mjs';

// 그림(400x200)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 손잡이가 -X, 봉 끝이 +X, 위가 +Y
const SCALE = 100;
const AXIS = 99.2; // 봉의 축 (화소 y)
export const X = (px) => (px - 200) / SCALE;
export const Y = (py) => (AXIS - py) / SCALE;
const { slab } = createShapes(X, Y);

/** 질감 한 장을 펴는 가로 범위 (화소) */
export const GRIP = { left: 40, right: 144 };
export const ROD = { left: 140, right: 360 };
/** 봉에 끼운 고리. 단마다 세 개씩이고 끝으로 갈수록 작다. radius 는 고리, core 는 속 봉의 반지름 (화소) */
export const STAGES = [
  { radius: 9.8, core: 6.2, rings: [[144, 156.5], [161.5, 174], [179.5, 192]] },
  { radius: 9.1, core: 5.7, rings: [[198.5, 211], [216, 228.5], [233.5, 246]] },
  { radius: 8, core: 5, rings: [[252.5, 265], [270.5, 282.5], [287.5, 300]] },
  { radius: 6.8, core: 4, rings: [[308, 319], [325.5, 337], [343, 354]] },
];
/** 옆면에서 고리가 파여 들어간 깊이. high 는 축에서 위아래로 떨어진 거리 (모두 화소). 이웃한 고리 사이로 타원 창이 생긴다 */
export const notchAt = (high, core) => 3.7 * Math.sqrt(Math.max(0, 1 - (high / (core * 0.72)) ** 2));

const uvAt = (range, px, turn) => [mix(0.002, 0.998, (px - range.left) / (range.right - range.left)), turn];

/** 둥근 단면의 방향들. 옆면(±Z)의 파인 자리를 매끄럽게 하려고 그쪽을 촘촘히 나눈다 */
const ANGLES = Array.from({ length: 121 }, (_, k) => {
  const t = (k / 120) * 2 * Math.PI;
  return t - 0.3 * Math.sin(2 * t);
});

/** 축을 한 바퀴 두르는 고리. xAt 은 방향마다의 화소 x */
const round = (range, xAt, radius) => ANGLES.map((angle) => {
  const [r, px] = [radius / SCALE, xAt(angle)];
  return { p: [X(px), r * Math.sin(angle), r * Math.cos(angle)], uv: uvAt(range, px, angle / (2 * Math.PI)) };
});

/** [화소 x, 반지름] 목록을 축으로 돌려 만든 통 */
const turned = (range, profile) => skin(profile.map(([px, r]) => round(range, () => px, r)));

/**
 * 통을 위아래로 잘라 낸 토막. 끈 구멍이 뚫린 자리를 채운다
 * @param {[number, number][]} profile [화소 x, 반지름]
 * @param {number} low 축에서 잰 아래 높이 (화소)
 * @param {number} high 축에서 잰 위 높이 (화소)
 */
function chunk(profile, low, high) {
  const ring = (px, radius, closed) => {
    const [a, b] = [Math.max(low, -radius), Math.min(high, radius)].map((y) => Math.asin(y / radius));
    const arc = (from, to) => Array.from({ length: 25 }, (_, k) => mix(from, to, k / 24));
    const angles = [...arc(a, b), ...arc(Math.PI - b, Math.PI - a), a + 2 * Math.PI];
    const middle = (radius * (Math.sin(a) + Math.sin(b))) / 2;
    return angles.map((angle) => ({
      p: closed ? [X(px), middle / SCALE, 0] : [X(px), (radius * Math.sin(angle)) / SCALE, (radius * Math.cos(angle)) / SCALE],
      uv: uvAt(GRIP, px, angle / (2 * Math.PI)),
    }));
  };
  const [first, last] = [profile[0], profile.at(-1)];
  return skin([ring(...first, true), ...profile.map(([px, r]) => ring(px, r, false)), ring(...last, true)]);
}

/** 둥근 손잡이 끝. 옆으로 끈 구멍 세 줄이 뚫려 있다 */
export const SLITS = { stem: [54.4, 56], stemHalf: 2.6, bars: [59.5, 69.5], inner: 2.7, outer: 4.4 };
function buildPommel() {
  const { stem, stemHalf, bars, inner, outer } = SLITS;
  const neck = [[59.5, 11.4], [62, 11.35], [64.5, 11], [67, 10.4], [69.5, 9.9]];
  return mergeGeometries([
    turned(GRIP, [[42.8, 0], [42.8, 4.6], [43.6, 6], [45.2, 7.6], [47.4, 9.1], [50, 10.3], [52.4, 10.9], [stem[0], 11.2], [stem[0], 0]]),
    ...[[-12, -stemHalf], [stemHalf, 12]].map((range) => chunk([[stem[0], 11.2], [stem[1], 11.35]], ...range)),
    turned(GRIP, [[stem[1], 0], [stem[1], 11.35], [58, 11.45], [bars[0], 11.4], [bars[0], 0]]),
    ...[[-12, -outer], [-inner, inner], [outer, 12]].map((range) => chunk(neck, ...range)),
  ]);
}

/** 손잡이 끝을 감싸고 지나가는 넓은 띠 */
function buildStrap() {
  const arc = Array.from({ length: 25 }, (_, i) => {
    const angle = Math.PI / 2 + (Math.PI * i) / 24;
    const bend = (v) => Math.sign(v) * Math.abs(v) ** 0.72;
    return [53.6 + 13.2 * bend(Math.cos(angle)), AXIS + 11.7 * bend(Math.sin(angle))];
  });
  return finish(slab([[53.9, AXIS + 11.7], ...arc, [53.9, AXIS - 11.7]], 0.044, 0.006).rotateX(Math.PI / 2), 0.5);
}

/** 곧은 손잡이. 손가락이 닿는 자리마다 얕은 홈을 둘렀다 */
function buildGrip() {
  const profile = [[69.5, 0], [69.5, 9.9], [72, 9.7]];
  for (const px of [84, 98.5, 113]) profile.push([px - 1.3, 9.7], [px - 0.6, 9.25], [px + 0.6, 9.25], [px + 1.3, 9.7]);
  return turned(GRIP, [...profile, [127, 9.7], [127, 0]]);
}

/** 손잡이와 봉 사이의 둥근 가드 */
const buildGuard = () => turned(GRIP, [
  [126.6, 9], [126.8, 9.9], [127.6, 10.5], [128.4, 10.5], [128.8, 10.1], [129.6, 10.4], [131.4, 11], [134, 11.5], [137, 11.7], [139, 11.6],
  [139.6, 11.2], [139.9, 10.7], [140.5, 10.7], [140.9, 11], [141.8, 10.8], [142.5, 9.9], [142.8, 8.4], [142.8, 5],
]);

/** 고리 속을 지나는 봉 */
function buildCore() {
  const profile = [[141, 0]];
  STAGES.forEach(({ core, rings }, i) => {
    profile.push([i ? rings[0][0] + 2 : 141, core], [i < 3 ? rings[2][1] - 2 : 357.6, core]);
  });
  // 옆으로 볼록한 봉이라 고리 사이의 창에 칠이 가득 찬다
  return turned(ROD, [...profile, [358.6, 3.4], [359.2, 2.4], [359.2, 0]]).scale(1, 1, 1.3);
}

/** 옆면이 둥글게 파인 고리 */
function buildRing([left, right], { radius, core }) {
  const [from, to] = [(angle) => left + notchAt(radius * Math.sin(angle), core), (angle) => right - notchAt(radius * Math.sin(angle), core)];
  const at = (t, d) => (angle) => mix(from(angle), to(angle), t) + d;
  return skin([
    round(ROD, at(0, 0), core - 0.6), round(ROD, at(0, 0), radius - 0.5), round(ROD, at(0, 0.5), radius),
    ...[0.25, 0.5, 0.75].map((t) => round(ROD, at(t, 0), radius)),
    round(ROD, at(1, -0.5), radius), round(ROD, at(1, 0), radius - 0.5), round(ROD, at(1, 0), core - 0.6),
  ]);
}

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildMurphysLawParts() {
  const parts = [
    ['pommel', 'grip', buildPommel()],
    ['strap', 'black', buildStrap()],
    ['grip', 'grip', buildGrip()],
    ['guard', 'grip', buildGuard()],
    ['core', 'core', buildCore()],
    ...STAGES.map((stage, i) => [`rings-${i + 1}`, 'ring', mergeGeometries(stage.rings.map((range) => buildRing(range, stage)))]),
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.12, strength: 1.5 });
  return parts;
}

export async function writeMurphysLaw(outputPath) {
  await writeModel(outputPath, 'murphys-law', buildMurphysLawParts(), await buildMurphysLawTextures({ grip: GRIP, rod: ROD }));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/murphys-law.glb');
  await writeMurphysLaw(output);
  const { size } = await stat(output);
  console.log(`models/murphys-law.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
