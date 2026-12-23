// 타이어 아이언 모델 만들기: 끝을 납작하게 두드린 쇠막대와 휜 목, 휠 너트를 끼우는 소켓을 models/tire-iron.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:tire-iron 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { createSweep, lengthOf, sectionOf, stationsAlong } from './bar-tools.mjs';
import { shade, writeModel } from './model-tools.mjs';
import { smooth } from './texture-tools.mjs';
import { buildTireIronTextures } from './tire-iron-textures.mjs';

// 그림(400x200)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 납작한 끝이 -X, 소켓이 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 200) / SCALE;
export const Y = (py) => (100 - py) / SCALE;
const sweep = createSweep(X, Y);
const AXIS = 80; // 곧은 자루의 축 (화소 y)
const [HALF, WIDE] = [5.1, 5.9]; // 육각 자루의 위아래, 좌우 두께 절반 (화소)

// 목이 꺾이는 점과 꺾인 뒤의 방향, 둥글게 휜 반지름 (화소)
const CORNER = { x: 321.3, y: AXIS };
const LEAN = { x: 0.6, y: 0.8 };
const BEND = { radius: 18, angle: Math.atan2(LEAN.y, LEAN.x) };
const REACH = BEND.radius * Math.tan(BEND.angle / 2); // 휘기 시작하는 곳에서 꺾이는 점까지

/** 꺾인 목의 축 위에서 꺾이는 점부터 distance 만큼 간 자리 (화소) */
export const neckAt = (distance) => [CORNER.x + LEAN.x * distance, CORNER.y + LEAN.y * distance];

// 막대가 지나는 길: [화소 x, 화소 y, 위아래 두께 절반, 좌우 너비 절반, 납작한 정도(0 육각 ~ 1 판)]
// 두 길은 손잡이 고무 속에서 만나므로 이음새가 보이지 않는다
const TAIL = [
  [41, 79.4, 0.55, 6.9, 1], [45, 79.4, 0.9, 7.2, 1], [52, 79.4, 1.35, 7.3, 1], [59, 79.5, 1.8, 7.2, 1], [66, 79.5, 2.3, 7, 0.95],
  [71, 79.6, 3, 6.6, 0.7], [76, 79.8, 4, 6.2, 0.35], [80.5, AXIS, 4.9, WIDE, 0.08], [85, AXIS, HALF, WIDE, 0], [110, AXIS, HALF, WIDE, 0], [165, AXIS, HALF, WIDE, 0],
];
const bar = (px, py) => [px, py, HALF, WIDE, 0];
const NECK = [
  bar(165, AXIS), bar(205, AXIS), bar(250, AXIS), bar(290, AXIS), bar(305, AXIS),
  ...Array.from({ length: 8 }, (_, i) => {
    const turn = (BEND.angle * i) / 7;
    return bar(CORNER.x - REACH + BEND.radius * Math.sin(turn), AXIS + BEND.radius * (1 - Math.cos(turn)));
  }),
  bar(...neckAt(18)), bar(...neckAt(30)), bar(...neckAt(40)),
];

const tail = stationsAlong(TAIL);
// 육각 자루는 목이 휘는 자리부터 둥글어진다
const neck = stationsAlong(NECK).map((station) => {
  const round = smooth(station.at.x, 302, 318);
  return { ...station, round, cut: 1 + 6 * round };
});

// 소켓을 따라가는 윤곽: [꺾이는 점에서 잰 거리, 반지름, 둥근 정도]. 바깥을 돌아 입구에서 육각 구멍 속으로 들어간다 (화소)
const SOCKET = [
  [36.4, 4.9, 1], [37.2, 5.6, 1], [39.4, 7.2, 1], [41.8, 8.9, 1], [42.8, 9.25, 1], [45, 9.3, 1], [48, 9.3, 1], [51, 9.3, 1], [53.4, 9.3, 1], [54.1, 9.1, 1], [54.5, 8.6, 1],
  [54.5, 7, 0], [53.7, 6.3, 0], [51, 6.3, 0], [48, 6.3, 0], [45, 6.3, 0],
];
let walked = 0;
const socket = SOCKET.map(([distance, radius, round], i) => {
  walked += i ? Math.hypot(distance - SOCKET[i - 1][0], radius - SOCKET[i - 1][1]) : 0;
  const [px, py] = neckAt(distance);
  return {
    at: new THREE.Vector3(px, -py, 0), tangent: new THREE.Vector3(LEAN.x, -LEAN.y, 0), along: walked,
    t: radius, w: radius, flat: 0, round, cut: round ? 99 : 0.5,
  };
});

/** 자루에 끼운 네모난 고무 손잡이 */
function buildGrip() {
  const [left, right] = [130.3, 205.2];
  const inset = [[0, 2.6], [0.4, 1.6], [1.1, 0.7], [2, 0.15], [2.8, 0]];
  const straight = Array.from({ length: 23 }, (_, i) => [6 + ((right - left - 12) * i) / 22, 0]);
  const profile = [...inset, ...straight, ...inset.toReversed().map(([d, cut]) => [right - left - d, cut])];
  return sweep(profile.map(([along, cut]) => ({
    at: new THREE.Vector3(left + along, -AXIS + 0.3, 0), tangent: new THREE.Vector3(1, 0, 0), along, t: 8.8 - cut, w: 8.6 - cut, flat: 1, cut: 3,
  })), right - left);
}

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildTireIronParts() {
  const parts = [['tail', sweep(tail, lengthOf(tail))], ['neck', sweep(neck, lengthOf(neck))], ['socket', sweep(socket, lengthOf(socket))], ['grip', buildGrip()]]
    .map(([name, geometry]) => ({ name, geometry, material: { surface: name } }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.12, strength: 1.5 });
  return parts;
}

/** 질감을 그릴 때 쓰는 치수: 길이(화소)와, 길이 비율 u 마다 모서리가 지나는 둘레 자리. 둥근 곳에는 모서리가 없다 */
function layoutOf(stations) {
  const length = lengthOf(stations);
  const edges = stations.map((station) => (station.round > 0.5 ? [] : sectionOf(station).edges));
  return { length, edgesAt: (u) => edges[Math.max(0, stations.findIndex(({ along }) => along >= u * length - 1e-6))] };
}

export async function writeTireIron(outputPath) {
  const lip = socket.find(({ round }) => !round).along; // 소켓 입구까지의 길이
  const textures = await buildTireIronTextures({ tail: layoutOf(tail), neck: layoutOf(neck), socket: { ...layoutOf(socket), lip } });
  await writeModel(outputPath, 'tire-iron', buildTireIronParts(), textures);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/tire-iron.glb');
  await writeTireIron(output);
  const { size } = await stat(output);
  console.log(`models/tire-iron.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
