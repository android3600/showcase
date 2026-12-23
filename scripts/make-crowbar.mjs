// 크로우바 모델 만들기: 육각 쇠막대를 휘고 양 끝을 납작하게 두드린 모양을 models/crowbar.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:crowbar 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shade, writeModel } from './model-tools.mjs';
import { buildCrowbarTextures } from './crowbar-textures.mjs';
import { mix } from './texture-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 납작한 끝이 -X, 갈고리가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const AXIS = 84.5; // 곧은 자루의 축 (화소 y)
const [HALF, WIDE] = [5.5, 6.35]; // 육각 자루의 위아래, 좌우 두께 절반 (화소)

// 막대가 지나는 길: [화소 x, 화소 y, 위아래 두께 절반, 좌우 너비 절반, 납작한 정도(0 육각 ~ 1 판)]
// 두 길은 손잡이 고무 속에서 만나므로 이음새가 보이지 않는다
const TAIL = [
  [32.6, 72.9, 0.9, 7.6, 1], [36, 74, 1.3, 7.7, 1], [42, 76, 1.9, 7.7, 1], [49, 78.4, 2.5, 7.5, 1], [57, 81, 3.2, 7, 0.9], [64, 82.9, 4, 6.6, 0.55],
  [70, 84.1, 5, WIDE, 0.2], [76, AXIS, HALF, WIDE, 0], [90, AXIS, HALF, WIDE, 0], [125, AXIS, HALF, WIDE, 0], [160, AXIS, HALF, WIDE, 0],
];
const HOOK = [
  [160, AXIS, HALF, WIDE, 0], [200, AXIS, HALF, WIDE, 0], [250, AXIS, HALF, WIDE, 0], [295, AXIS, HALF, WIDE, 0], [307, 84.8, HALF, WIDE, 0],
  [313.5, 85, HALF, WIDE, 0], [320, 82.6, HALF, WIDE, 0], [326, 78.7, HALF, WIDE, 0], [331.5, 75.6, 5.4, WIDE, 0.05], [337.5, 74.4, 5.3, WIDE, 0.1],
  [343, 76.3, 5, 6.4, 0.2], [346.6, 80.3, 4.7, 6.4, 0.35], [347.6, 85.5, 4.3, 6.5, 0.5], [346.9, 91, 3.9, 6.7, 0.7], [345.6, 97.5, 3.5, 7, 0.9],
  [342.9, 106, 3, 7.5, 1], [340.5, 114, 2.4, 8, 1], [338.4, 121, 1.6, 8.3, 1], [337.9, 122.8, 1, 8.2, 1],
];
const SPLIT = 15; // 갈고리 끝이 두 갈래로 갈라지기 시작하는 점의 번호
const GAP = 3.4; // 갈라진 틈의 너비 절반 (화소)

/** 길을 촘촘히 나눠 자리마다 위치, 방향, 두께, 처음부터 잰 길이를 적는다 (화소) */
function stationsAlong(path) {
  const spine = new THREE.CatmullRomCurve3(path.map(([px, py]) => new THREE.Vector3(px, -py, 0)), false, 'centripetal');
  const size = new THREE.CatmullRomCurve3(path.map(([, , t, w, flat]) => new THREE.Vector3(t, w, flat)), false, 'centripetal');
  const last = path.length - 1;
  const marks = path.slice(1).flatMap(([px, py], i) => {
    const steps = Math.ceil(Math.hypot(px - path[i][0], py - path[i][1]) / 1.1);
    return Array.from({ length: steps }, (_, k) => i + k / steps);
  }).concat(last);
  let along = 0;
  let before;
  return marks.map((mark) => {
    const at = spine.getPoint(mark / last);
    along += before ? at.distanceTo(before) : 0;
    before = at;
    const { x: t, y: w, z: flat } = size.getPoint(mark / last);
    return { mark, at, along, tangent: spine.getTangent(mark / last), t, w, flat: THREE.MathUtils.clamp(flat, 0, 1) };
  });
}

/** 단면의 여섯 모서리 [좌우, 위아래] (화소). 위 가운데에서 앞쪽으로 내려가는 차례 */
function cornersOf({ t, w, flat }) {
  const inner = mix(t / Math.sqrt(3), w - 0.35, flat);
  const outer = mix((2 * t) / Math.sqrt(3), w, flat);
  return [[inner, t], [outer, 0], [inner, -t], [-inner, -t], [-outer, 0], [-inner, t]];
}

/** 모서리를 둥글린 단면의 점들. v 는 둘레를 따라 잰 0~1 이고, edges 는 모서리마다의 v */
function sectionOf(station) {
  const corners = cornersOf(station);
  const top = [0, station.t];
  const toward = (a, b, d) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const s = Math.min(d / length, 0.45);
    return [mix(a[0], b[0], s), mix(a[1], b[1], s)];
  };
  const points = [top];
  const middles = [];
  corners.forEach((corner, i) => {
    const from = toward(corner, corners[(i + 5) % 6], station.cut ?? 1);
    const to = toward(corner, corners[(i + 1) % 6], station.cut ?? 1);
    const start = points.at(-1);
    for (const s of [1 / 3, 2 / 3]) points.push([mix(start[0], from[0], s), mix(start[1], from[1], s)]);
    for (let k = 0; k <= 4; k += 1) {
      const s = k / 4;
      if (k === 2) middles.push(points.length);
      points.push([0, 1].map((c) => (1 - s) ** 2 * from[c] + 2 * s * (1 - s) * corner[c] + s * s * to[c]));
    }
  });
  points.push(top);
  let around = 0;
  const lengths = points.map((p, i) => (around += i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0));
  const v = lengths.map((length) => length / around);
  return { points, v, edges: middles.map((i) => v[i]) };
}

/** 단면을 길을 따라 이어 양 끝이 막힌 막대를 만든다. length 는 질감 한 장이 덮는 길이, center 는 단면을 좌우로 옮긴 거리 */
function sweep(stations, length) {
  const position = [];
  const uv = [];
  const rings = stations.map((station) => {
    const { points, v } = sectionOf(station);
    const { at, tangent, along, center = 0 } = station;
    return points.map(([side, up], k) => ({
      p: [at.x - tangent.y * up - 192, at.y + tangent.x * up + 96, side + center].map((value) => value / SCALE),
      uv: [THREE.MathUtils.clamp(along / length, 0.002, 0.998), v[k]], // 끝까지 가면 질감 반대쪽 색이 번진다
    }));
  });
  const face = (...corners) => corners.forEach((corner) => {
    position.push(...corner.p);
    uv.push(...corner.uv);
  });
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let k = 0; k < rings[i].length - 1; k += 1) {
      const [a, b, c, d] = [rings[i][k], rings[i + 1][k], rings[i][k + 1], rings[i + 1][k + 1]];
      face(a, c, b);
      face(b, c, d);
    }
  }
  // 양 끝을 막는다
  for (const [ring, front] of [[rings[0], false], [rings.at(-1), true]]) {
    const middle = { p: [0, 1, 2].map((c) => ring.slice(1).reduce((sum, { p }) => sum + p[c], 0) / (ring.length - 1)), uv: [ring[0].uv[0], 0.5] };
    for (let k = 0; k < ring.length - 1; k += 1) face(middle, ...(front ? [ring[k], ring[k + 1]] : [ring[k + 1], ring[k]]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return toCreasedNormals(g, 0.6);
}

const tail = stationsAlong(TAIL);
const hook = stationsAlong(HOOK);
const lengthOf = (stations) => stations.at(-1).along;

const buildTail = () => sweep(tail, lengthOf(tail));

/** 휘어진 갈고리. 끝은 못을 뽑도록 두 갈래로 갈라져 있다 */
function buildHook() {
  const [neck, claw] = [hook.filter(({ mark }) => mark <= SPLIT), hook.filter(({ mark }) => mark >= SPLIT)];
  const [start, end] = [claw[0].along, lengthOf(hook)];
  const tine = (side) => sweep(claw.map((station) => {
    const gap = GAP * ((station.along - start) / (end - start)) ** 0.8;
    return { ...station, w: (station.w - gap) / 2, center: (side * (station.w + gap)) / 2, cut: 0.7 };
  }), end);
  return mergeGeometries([sweep(neck, end), tine(1), tine(-1)]);
}

/** 자루에 끼운 네모난 고무 손잡이 */
function buildGrip() {
  const [left, right] = [123.4, 200.4];
  const inset = [[0, 3], [0.4, 1.7], [1.1, 0.7], [2.2, 0.1], [3, 0]];
  const straight = Array.from({ length: 23 }, (_, i) => [6 + ((right - left - 12) * i) / 22, 0]);
  const profile = [...inset, ...straight, ...inset.toReversed().map(([d, cut]) => [right - left - d, cut])];
  return sweep(profile.map(([along, cut]) => ({
    at: new THREE.Vector3(left + along, -AXIS, 0), tangent: new THREE.Vector3(1, 0, 0), along, t: 9.5 - cut, w: 8.8 - cut, flat: 1, cut: 2.6,
  })), right - left);
}

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildCrowbarParts() {
  const parts = [['tail', buildTail()], ['hook', buildHook()], ['grip', buildGrip()]]
    .map(([name, geometry]) => ({ name, geometry, material: { surface: name } }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.12, strength: 1.5 });
  return parts;
}

/** 질감을 그릴 때 쓰는 막대의 치수: 길이(화소)와, 길이 비율 u 마다 모서리가 지나는 둘레 자리 */
function layoutOf(stations, tipFirst) {
  const length = lengthOf(stations);
  const edges = stations.map(sectionOf).map((section) => section.edges);
  return {
    length, tipFirst,
    edgesAt: (u) => edges[Math.max(0, stations.findIndex(({ along }) => along >= u * length - 1e-6))],
  };
}

export async function writeCrowbar(outputPath) {
  await writeModel(outputPath, 'crowbar', buildCrowbarParts(), await buildCrowbarTextures(layoutOf(tail, true), layoutOf(hook, false)));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/crowbar.glb');
  await writeCrowbar(output);
  const { size } = await stat(output);
  console.log(`models/crowbar.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
