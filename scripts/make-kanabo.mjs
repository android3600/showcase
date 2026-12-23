// 카나보 모델 만들기: 네모 못이 박힌 팔각 쇠방망이를 models/kanabo.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:kanabo 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { stationAt, stationsOf, wrapBody } from './bat-tools.mjs';
import { buildKanaboTextures } from './kanabo-textures.mjs';
import { finish, shade, writeModel } from './model-tools.mjs';

// 그림(400x200)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 손잡이가 -X, 굵은 끝이 +X
export const X = (px) => (px - 200) / 100;
const CORNER = Math.PI / 4;
export const FLAT = 10.2; // 축에서 팔각의 평평한 면까지 (화소)
const EDGE = 10.92; // 살짝 깎은 모서리까지

const HANDLE = stationsOf([[66, 5.8], [90, 5.8], [130, 5.8], [166.4, 5.8]]);
// 둥근 뿔을 팔각으로 깎는다. 뿔이 면에 닿는 자리에 나뭇잎 모양이 저절로 생긴다
const HEAD = stationsOf([
  [166.6, 0], [166.6, 5.9], [170, 6.2], [176, 7.2], [183, 8.5], [190, 9.6], [196, 10.3], [202, 10.8], [208, 11.1], [240, 11.1], [290, 11.1], [340, 11.1],
  [351, 11.1], [353.6, 10.7], [356, 9.4], [358, 7.2], [359.3, 4.2], [359.7, 0],
], 1.6);

/** 팔각으로 깎은 단면에서 angle 방향의 반지름. 앞(+Z)과 위가 평평한 면이다 */
export const facet = ({ r }, angle) => Math.min(r, EDGE, FLAT / Math.cos(angle - Math.round(angle / CORNER) * CORNER));

/** 여덟 면에 줄지어 박힌 네모 못. 이웃한 면끼리 반 칸씩 어긋난다 */
function buildStuds() {
  const stud = (px, face) => new THREE.CylinderGeometry(2, 2.75, 3.6, 4).translate(0, FLAT + 1.3, 0)
    .rotateX(Math.PI / 2 - face * CORNER).scale(0.01, 0.01, 0.01).translate(X(px), 0, 0);
  return mergeGeometries(Array.from({ length: 48 }, (_, i) => {
    const [row, face] = [Math.floor(i / 8), i % 8];
    return finish(stud((face % 2 ? 204.4 : 217) + 25.7 * row, face), 0.3);
  }));
}

/** 축 둘레로 돌려 깎은 쇠붙이. points 는 [화소 x, 반지름] */
const turned = (points) => finish(new THREE.LatheGeometry(points.map(([px, r]) => new THREE.Vector2(r / 100, X(px))), 48).rotateZ(-Math.PI / 2), 0.3);

const buildPommel = () => turned([[57.8, 0], [57.8, 4.6], [58.3, 6.4], [59.4, 7.6], [61, 8.05], [62.6, 7.9], [64, 7.2], [65, 6.5], [66.4, 6.3], [66.4, 0]]);
const buildCollar = () => turned([[165.4, 5.6], [165.4, 6.2], [165.8, 6.45], [166.6, 6.45], [167, 6.2], [167, 5.6]]);

/** 손잡이 끝의 양옆에 걸린 U 자 고리 */
function buildBail() {
  const [half, center, end] = [8.6, 50.4, 60.8];
  const arc = Array.from({ length: 17 }, (_, i) => {
    const angle = Math.PI / 2 + (Math.PI * i) / 16;
    return new THREE.Vector3(X(center + half * Math.cos(angle)), 0, (half * Math.sin(angle)) / 100);
  });
  const path = new THREE.CatmullRomCurve3([new THREE.Vector3(X(end), 0, half / 100), ...arc, new THREE.Vector3(X(end), 0, -half / 100)]);
  const pins = [1, -1].map((side) => new THREE.SphereGeometry(0.0235, 20, 14).translate(X(end), 0, (side * half) / 100));
  return mergeGeometries([new THREE.TubeGeometry(path, 60, 0.0185, 14), ...pins].map((g) => finish(g, 0.3)));
}

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildKanaboParts() {
  const parts = [
    ['bail', 'steel', buildBail()],
    ['pommel', 'steel', buildPommel()],
    ['handle', 'wrap', wrapBody(HANDLE, X)],
    ['collar', 'steel', buildCollar()],
    ['head', 'head', wrapBody(HEAD, X, 128, facet)],
    ['studs', 'stud', buildStuds()],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.12, strength: 1.5 });
  return parts;
}

export async function writeKanabo(outputPath) {
  await writeModel(outputPath, 'kanabo', buildKanaboParts(), await buildKanaboTextures((u) => stationAt(HEAD, u), FLAT));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/kanabo.glb');
  await writeKanabo(output);
  const { size } = await stat(output);
  console.log(`models/kanabo.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
