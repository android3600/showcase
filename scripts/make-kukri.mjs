// 쿠크리 모델 만들기: 앞으로 굽은 넓은 칼날과 둥근 고무 손잡이를 models/kukri.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:kukri 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clearShade, columnsBetween, createBlade, lineThrough } from './blade-tools.mjs';
import { buildKukriTextures } from './kukri-textures.mjs';
import { shade, writeModel } from './model-tools.mjs';
import { mix, smooth } from './texture-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 손잡이가 -X, 칼끝이 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (97 - py) / SCALE;
const TILE = 0.5; // 손잡이 질감 한 장이 덮는 길이

/** 칼날 질감 한 장이 덮는 범위 (화소) */
export const REGION = { left: 110, right: 354, top: 67, bottom: 127 };
const { facets } = createBlade(X, Y, REGION);

/** 칼등, 칼등 앞쪽을 깎은 선, 날을 갈기 시작한 선, 날 끝선 [화소 x, 화소 y] */
export const SPINE = [[112, 74.4], [118, 72.6], [140, 71.4], [165, 70.8], [190, 70], [213, 69.8], [235, 70.4], [262, 76.3], [290, 82.6], [320, 89.8], [351.6, 98.6]];
export const SWEDGE = [[213, 69.8], [240, 77.4], [268, 84.6], [294, 91.4], [318.9, 98.1], [351.6, 98.6]];
export const GRIND = [[112, 80], [127, 82.4], [160, 82.2], [178, 83.2], [196, 86], [222, 92.8], [258, 102.7], [282, 110.8], [305.5, 121]];
export const EDGE = [[112, 87.6], [124.8, 88.6], [126, 103.9], [135, 103], [148, 101.6], [156, 101.2], [164, 101.7], [175, 103], [187, 105.2], [200, 107.8], [214, 111], [230, 115], [244, 118.3], [258, 122], [268, 124.2],
  [279, 125.3], [288, 125.2], [297, 123.9], [306, 121.7], [316, 118.6], [326, 114.4], [336, 109], [345, 103.9], [351.6, 98.7]];

const [spine, swedge, grind, edge] = [SPINE, SWEDGE, GRIND, EDGE].map(lineThrough);
/** 갈기 시작한 선은 x 305 부근에서 날 끝선과 만나 사라진다 */
export const grindAt = (px) => (px > 304 ? edge(px) : Math.min(grind(px), edge(px)));
export const swedgeAt = (px) => (px < 213 ? spine(px) : swedge(px));

const HALF = 2.1; // 칼날 두께의 절반 (화소)

function buildBlade() {
  const tip = (px) => smooth(351.6 - px, 0, 26); // 칼끝으로 갈수록 얇다
  const thick = (px) => mix(0.08, HALF, tip(px));
  const columns = columnsBetween(112, 351.6, 1.8, [...SPINE, ...SWEDGE, ...GRIND, ...EDGE].map(([px]) => px));
  // 날 밑동은 갈지 않은 두꺼운 쇠이고, 짧은 비탈로 날에 이어진다
  const edgeHalf = (px) => mix(HALF, 0.08, smooth(px, 126, 129.4));
  const swedgeHalf = (px) => Math.min(thick(px), 0.08 + 0.16 * (edge(px) - swedgeAt(px)));
  const spineHalf = (px) => Math.max(0.05, Math.min(thick(px), swedgeHalf(px)) - 0.24 * (swedgeAt(px) - spine(px)));
  const grindHalf = (px) => Math.min(thick(px), Math.max(edgeHalf(px), 0.08 + 0.2 * (edge(px) - grindAt(px))));
  return facets(columns, [
    (px) => [spine(px), spineHalf(px)],
    (px) => [swedgeAt(px), swedgeHalf(px)],
    (px) => [Math.max(grindAt(px), swedgeAt(px)), grindHalf(px)],
    (px) => [edge(px), edgeHalf(px)],
  ]);
}

/** 손잡이의 세로 단면: [화소 x, 위, 아래, 두께의 절반] (화소) */
const GRIP = [
  [32.2, 88.8, 91.6, 0.6], [32.8, 85.4, 95.2, 2.5], [34, 82.4, 97.4, 3.9], [36.2, 79.6, 99.2, 5.1], [39.4, 77.2, 100.1, 6], [43, 75.7, 99.7, 6.5], [47, 75, 97.7, 6.6], [52, 74.9, 95.3, 6.4],
  [57, 74.9, 94.1, 6.2], [66, 74.9, 94.6, 6.4], [78, 74.6, 94.8, 6.6], [90, 74, 94.2, 6.5], [100, 73.4, 93.4, 6.3], [105, 73.1, 91.4, 6.2], [108.4, 73, 91.2, 6.1], [110.6, 72.9, 92.6, 6.1], [112, 72.8, 96, 6.1],
  [113.4, 72.7, 102, 6], [115, 72.6, 106.6, 6], [116.8, 72.5, 108.3, 5.9], [118.2, 72.7, 107.2, 5.7], [119.6, 74.6, 104.6, 5.2], [121, 77.2, 100.8, 4.6], [122.4, 80.2, 96, 3.8], [123.4, 83.4, 91.4, 2.7],
];

/** 손에 맞게 볼록하고, 끝이 아래로 말리고, 손가락 앞에 돌기가 있는 손잡이 */
function buildGrip() {
  const [STEPS, SIDES] = [200, 56];
  // 표의 네 값을 함께 부드럽게 잇는다
  const curves = [1, 2, 3].map((n) => new THREE.CatmullRomCurve3(GRIP.map((row) => new THREE.Vector3(row[0], row[n], 0)), false, 'centripetal'));
  const rings = Array.from({ length: STEPS + 1 }, (_, i) => {
    const [top, bottom, wide] = curves.map((curve) => curve.getPoint(i / STEPS));
    // 가장 넓은 자리는 위에서 조금 내려온 곳이다. 돌기는 여기에서 아래로 길게 내려간다
    const middle = Math.min(top.y + 9.5, (top.y + bottom.y) / 2);
    const hollow = smooth(top.x, 47, 62) * (1 - smooth(top.x, 92, 108));
    const ring = Array.from({ length: SIDES + 1 }, (_unused, k) => {
      const angle = (k / SIDES) * 2 * Math.PI;
      const [up, out] = [Math.sin(angle), Math.cos(angle)];
      const py = up > 0 ? middle - (middle - top.y) * up ** 0.86 : middle + (bottom.y - middle) * (-up) ** 0.86;
      const slim = 1 - 0.42 * smooth(py, 93, 104) * smooth(top.x, 104, 112); // 돌기는 얇다
      const channel = 1 - 0.13 * hollow * Math.exp(-(((-up - 0.62) / 0.17) ** 2)); // 손가락이 닿는 얕은 골
      const z = wide.y * Math.sign(out) * Math.abs(out) ** 0.8 * slim * channel;
      return { p: [X(top.x), Y(py), z / SCALE], uv: [X(top.x) / TILE, -k / SIDES] };
    });
    return ring;
  });
  const [position, uv] = [[], []];
  const push = (...corners) => corners.forEach((corner) => {
    position.push(...corner.p);
    uv.push(...corner.uv);
  });
  for (let i = 0; i < STEPS; i += 1) {
    for (let k = 0; k < SIDES; k += 1) {
      const [a, b, c, d] = [rings[i][k], rings[i + 1][k], rings[i + 1][k + 1], rings[i][k + 1]];
      push(a, b, c);
      push(a, c, d);
    }
  }
  for (const [ring, front] of [[rings[0], false], [rings.at(-1), true]]) {
    const center = { p: [ring[0].p[0], (ring[SIDES / 4].p[1] + ring[(SIDES * 3) / 4].p[1]) / 2, 0], uv: ring[0].uv };
    for (let k = 0; k < SIDES; k += 1) push(...(front ? [center, ring[k + 1], ring[k]] : [center, ring[k], ring[k + 1]]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return toCreasedNormals(g, 0.9);
}

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildKukriParts() {
  const parts = [
    ['blade', 'blade', buildBlade()],
    ['grip', 'grip', buildGrip()],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.12, strength: 1.4 });
  clearShade(parts[0].geometry, X(128), X(140));
  return parts;
}

export async function writeKukri(outputPath) {
  await writeModel(outputPath, 'kukri', buildKukriParts(), await buildKukriTextures({ region: REGION, swedge: swedgeAt, grind: grindAt, edge }));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/kukri.glb');
  await writeKukri(output);
  const { size } = await stat(output);
  console.log(`models/kukri.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
