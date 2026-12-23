// 일렉트릭 배턴 모델 만들기: 고무 손잡이와 구멍 뚫린 가드, 네 단으로 뽑힌 마디 봉을 models/electric-baton.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:electric-baton 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildElectricBatonTextures } from './electric-baton-textures.mjs';
import { createShapes, finish, shade, writeModel } from './model-tools.mjs';
import { mix } from './texture-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 손잡이가 -X, 봉 끝이 +X, 위가 +Y
const SCALE = 100;
const AXIS = 96.5; // 봉의 축 (화소 y)
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (AXIS - py) / SCALE;
const { slab, box, rail, tube, place } = createShapes(X, Y);
const TILE = 0.5; // 손잡이 질감 한 장이 덮는 길이

/** 봉이 차지하는 가로 범위 (화소). 질감 한 장을 이 길이에 편다 */
export const ROD = { left: 126, right: 351.4 };
/** 봉의 네 단. at 은 마디의 경계(화소 x), radius 는 마디마다의 반지름(화소) */
export const STAGES = [
  { at: [126, 148, 165, 182, 188], radius: [7.6, 8.3, 8.3, 7.7] },
  { at: [188, 201, 219, 236, 242], radius: [6.4, 6.8, 6.8, 6.4] },
  { at: [242, 255, 273, 297], radius: [5.2, 5.5, 5.4] },
  { at: [297, 310, 328, ROD.right], radius: [4.3, 4.5, 4.4] },
];
/** 마디 경계가 옆면에서 손잡이 쪽으로 휘어 들어간 깊이 (화소) */
export const seamPull = (radius) => radius * 0.54;

/**
 * 고리를 차례로 이어 껍질을 만든다. 고리마다 점의 수가 같아야 한다
 * @param {{ p: [number, number, number], uv: [number, number] }[][]} rings 처음 점과 끝 점이 같은 자리인 고리
 */
export function skin(rings) {
  const position = [];
  const uv = [];
  const [a, b, c, normal] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const face = (...corners) => {
    [a, b, c].forEach((v, i) => v.set(...corners[i].p));
    if (normal.crossVectors(b.sub(a), c.sub(a)).length() < 1e-9) return; // 넓이가 없는 면은 뺀다
    corners.forEach((corner) => {
      position.push(...corner.p);
      uv.push(...corner.uv);
    });
  };
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let k = 0; k < rings[i].length - 1; k += 1) {
      const [p, q, r, s] = [rings[i][k], rings[i + 1][k], rings[i][k + 1], rings[i + 1][k + 1]];
      face(p, q, r);
      face(q, s, r);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return toCreasedNormals(g, 0.6);
}

const SIDES = 64;
const CORNER = Math.PI / 4;
/** 모서리를 살짝 깎은 팔각 단면에서 angle 방향의 반지름. 옆(+Z)과 위가 평평하다 */
const octagon = (radius, angle) => radius * Math.min(1 / Math.cos(angle - Math.round(angle / CORNER) * CORNER), 1.06);

/** 봉의 고리. xAt 은 방향마다의 화소 x */
function rodRing(xAt, radius) {
  return Array.from({ length: SIDES + 1 }, (_, k) => {
    const angle = (k / SIDES) * 2 * Math.PI;
    const [px, r] = [xAt(angle), octagon(Math.max(radius, 0), angle) / SCALE];
    return { p: [X(px), r * Math.sin(angle), r * Math.cos(angle)], uv: [mix(0.002, 0.998, (px - ROD.left) / (ROD.right - ROD.left)), k / SIDES] };
  });
}

/** 봉의 한 단: 비늘처럼 겹친 마디들과 틈새를 막는 심 */
function buildStage({ at, radius }) {
  const rings = [];
  const edge = (i) => {
    const pull = i === 0 || i === at.length - 1 ? 0 : seamPull(radius[i]);
    return (angle) => at[i] - pull * Math.abs(Math.cos(angle));
  };
  radius.forEach((r, i) => {
    const [from, to] = [edge(i), edge(i + 1)];
    const steps = Math.ceil((at[i + 1] - at[i]) / 3);
    const shift = (base, d) => (angle) => base(angle) + d;
    rings.push(rodRing(shift(from, 0.12), i ? r - 1.2 : 0), rodRing(shift(from, 0.12), r - 0.45), rodRing(shift(from, 0.55), r));
    for (let k = 1; k < steps; k += 1) rings.push(rodRing((angle) => mix(from(angle) + 0.55, to(angle) - 0.45, k / steps), r));
    const last = i === radius.length - 1;
    rings.push(rodRing(shift(to, -0.45), r), rodRing(shift(to, -0.05), r - 0.4), rodRing(shift(to, -0.05), last ? 0 : r - 1.2));
  });
  return skin(rings);
}

/** 손잡이의 고리. 옆면 가운데(위아래 SLOT 안쪽)는 open 일 때 평평하게 파인다 */
const SLOT = { half: 4.6, floor: 7.4, left: 51.4, right: 96.4 };
function gripRing(px, radius, open) {
  const edge = Math.asin(SLOT.half / Math.max(radius, SLOT.half + 0.2));
  const around = [];
  for (const side of [1, -1]) {
    // 파인 바닥: 옆면 가운데를 지나는 줄. 양 끝 점은 벽을 만들려고 한 번 더 찍는다
    for (let k = 0; k <= 6; k += 1) {
      const y = side * mix(-SLOT.half, SLOT.half, k / 6);
      around.push([side * (open ? SLOT.floor : Math.sqrt(Math.max(radius ** 2 - y ** 2, 0))), y]);
    }
    for (let k = 0; k <= 24; k += 1) {
      const angle = mix(edge, Math.PI - edge, k / 24);
      around.push([side * radius * Math.cos(angle), side * radius * Math.sin(angle)]);
    }
  }
  around.push(around[0]);
  // 둘레 한 바퀴에 질감 한 장
  return around.map(([z, y], k) => ({ p: [X(px), y / SCALE, z / SCALE], uv: [X(px) / TILE, -k / (around.length - 1)] }));
}

/** 손가락이 걸리게 마디진 손잡이 */
function buildGrip() {
  const profile = [[48.4, 0], [48.4, 10.4], [51, 10.4], [51.02, 11.2], [51.6, 11.5], [55.5, 11.4], [57.5, 10.7], [59.4, 9.7], [60.2, 9.6], [64, 9.7], [69.2, 9.7]];
  for (const [left, right, low, high] of [[70, 83.7, 9.8, 10.6], [84, 96.9, 9.8, 10.6], [97.2, 109.8, 9.8, 10.6], [110.1, 121.4, 9.8, 9.9]]) {
    profile.push([left, 9.1]);
    for (let k = 0; k <= 8; k += 1) {
      const t = k / 8;
      profile.push([mix(left + 0.5, right - 0.5, t), low + (high - low) * Math.sin(Math.PI * t) ** 0.7]);
    }
    profile.push([right, 9.1]);
  }
  profile.push([121.4, 0]);
  const rings = [];
  for (const [px, r] of profile) {
    const before = rings.at(-1)?.px ?? px;
    for (const end of [SLOT.left, SLOT.right]) {
      if (before < end && px >= end) for (const open of end === SLOT.left ? [false, true] : [true, false]) rings.push({ px: end, ring: gripRing(end, end === SLOT.left ? 11.4 : 9.7, open) });
    }
    rings.push({ px, ring: gripRing(px, r, px > SLOT.left && px < SLOT.right) });
  }
  return skin(rings.map(({ ring }) => ring));
}

/** 팔각에 가까운 둥근 손잡이 끝 */
function buildPommel() {
  const profile = [[34.2, 0], [34.2, 4.4], [35, 6.4], [36.8, 8.6], [39.4, 10.4], [42.4, 11.3], [44.2, 11.5], [46, 11.5], [46.2, 11.2], [46.2, 0]];
  const cap = finish(tube(profile.map(([px, r]) => [px, r / SCALE]), 0), TILE);
  // 끝을 감싸고 지나가는 넓은 띠
  const arc = Array.from({ length: 25 }, (_, i) => {
    const angle = Math.PI / 2 + (Math.PI * i) / 24;
    return [44 + 12 * Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.8, AXIS + 12.2 * Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** 0.8];
  });
  const strap = finish(slab([[46.4, AXIS + 12.2], ...arc, [46.4, AXIS - 12.2]], SLOT.half / SCALE, 0.008).rotateX(Math.PI / 2), TILE);
  return mergeGeometries([cap, strap]);
}

/** 손잡이 끝과 몸통 사이의 끈 구멍. 위아래 두 토막만 이어져 가운데가 뚫려 있다 */
function buildLoop() {
  const gap = 2.7;
  const [radius, start] = [11.45, Math.asin(gap / 11.45)];
  const section = Array.from({ length: 25 }, (_, i) => {
    const angle = mix(start, Math.PI - start, i / 24);
    return [(radius * Math.cos(angle)) / SCALE, AXIS - radius * Math.sin(angle)];
  });
  const flipped = section.map(([z, py]) => [z, 2 * AXIS - py]).toReversed();
  return mergeGeometries([section, flipped].map((points) => finish(rail(points, 45.8, 51.1, 0.004), TILE)));
}

/** 파인 자리에 끼운 검은 판과 그 위를 덮는 잠금쇠 */
const buildPanel = () => mergeGeometries([1, -1].map((side) => finish(box(51.4, 91.9, 96.4, 101.1, 0.008, 0.004).translate(0, 0, side * 0.079), TILE)));
const buildLatch = () => mergeGeometries([1, -1].map((side) => finish(box(48.3, 94, 69, 99, 0.024, 0.008).translate(0, 0, side * 0.097), TILE)));

/** 앞에서 보면 팔각이 되도록, 옆면으로 갈수록 위아래를 좁힌다 */
function taper(geometry, from, to, amount) {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  const g = new TessellateModifier(0.04, 6).modify(plain);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setY(i, p.getY(i) * (1 - amount * THREE.MathUtils.clamp((Math.abs(p.getZ(i)) - from) / (to - from), 0, 1)));
  return g;
}

const mirrored = (half) => [...half.map(([px, d]) => [px, AXIS - d]), ...half.toReversed().map(([px, d]) => [px, AXIS + d])];
const POCKET = mirrored([[120.9, 4.4], [122.6, 7.2], [125.2, 8.2], [130.6, 8.2], [131.6, 7.2]]);

/** 손잡이와 봉을 잇는 네모난 가드. 옆으로 창이 뚫려 있다 */
const buildGuard = () => finish(taper(slab(mirrored([[118.6, 8.6], [119.8, 10.2], [122.8, 11.5], [133, 11.5], [133.8, 10.8]]), 0.108, 0.008, [POCKET]), 0.05, 0.108, 0.16), TILE);

/** 창 안쪽을 두른 검은 틀. 손잡이 쪽에 초승달 모양 구멍이 있다 */
function buildLiner() {
  const arc = (cx, half, height, count = 14) => Array.from({ length: count + 1 }, (_, i) => {
    const angle = mix(-Math.PI / 2, Math.PI / 2, i / count);
    return [cx - half * Math.cos(angle), AXIS + height * Math.sin(angle)];
  });
  const crescent = [...arc(125.8, 3.7, 6.4), ...arc(126.2, 0.9, 5.4).toReversed()];
  return finish(slab(mirrored([[120.5, 4.8], [122.3, 7.6], [125, 8.6], [131, 8.6], [132, 7.6]]), 0.076, 0.004, [crescent]), TILE);
}

/** 창 안에 보이는 봉의 밑동: 가로로 세운 쇠 띠 세 줄 */
const buildRibs = () => mergeGeometries([126.9, 128.5, 130.1].map((px, i) => finish(box(px, 92.6 - i * 0.3, px + 1.05, 100.4 + i * 0.3, 0.094, 0.004), TILE)));

/** 가드 앞에 덧댄 얇은 고리와 봉 끝의 접점 */
const metalTube = (profile) => finish(tube(profile.map(([px, r]) => [px, r / SCALE]), 0), TILE);
const buildCollar = () => metalTube([[133.6, 9.2], [135, 9.2], [135.5, 8.7], [135.5, 7]]);
const buildTip = () => metalTube([[351.2, 3.7], [351.8, 3.7], [352.1, 3.4], [352.1, 2.5], [351.7, 2.3], [351.7, 1.5], [352.4, 1.3], [352.6, 0.9], [352.6, 0]]);

export const SHEET = { size: 512, label: [0, 0, 512, 96] };

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildElectricBatonParts() {
  const parts = [
    ['pommel', 'black', buildPommel()],
    ['loop', 'black', buildLoop()],
    ['grip', 'grip', buildGrip()],
    ['panel', 'black', buildPanel()],
    ['latch', 'grip', buildLatch()],
    ['guard', 'guard', buildGuard()],
    ['liner', 'black', buildLiner()],
    ['ribs', 'steel', buildRibs()],
    ['collar', 'guard', buildCollar()],
    ...STAGES.map((stage, i) => [`rod-${i + 1}`, 'rod', buildStage(stage)]),
    ['tip', 'steel', buildTip()],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.12, strength: 1.5 });
  const label = mergeGeometries(place(SHEET, 'label', 0.2, 0.0375, 83, AXIS, 0.0875)).toNonIndexed();
  parts.push({ name: 'label', geometry: label, material: { surface: 'decal' } });
  return parts;
}

/** 봉 질감에 그릴 마디 자리: 경계와 옆면에 새긴 둥근 테두리 */
const panels = STAGES.flatMap(({ at, radius }) => radius.slice(1, 3).map((r, i) => ({ left: at[i + 1] - seamPull(radius[i + 1]), radius: r })));
const seams = STAGES.flatMap(({ at, radius }) => at.map((px, i) => ({ at: px, pull: i === 0 || i === at.length - 1 ? 0 : seamPull(radius[i]) })));

export async function writeElectricBaton(outputPath) {
  const { label, ...surfaces } = await buildElectricBatonTextures({ rod: { ...ROD, panels, seams }, sheet: SHEET });
  await writeModel(outputPath, 'electric-baton', buildElectricBatonParts(), surfaces, label);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/electric-baton.glb');
  await writeElectricBaton(output);
  const { size } = await stat(output);
  console.log(`models/electric-baton.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
