// 그리스-그리스 모델 만들기: 퀘이사 몸체에 큰 전지, 돌기 손잡이, 총열을 두른 띠를 더해 models/gris-gris.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:gris-gris 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { buildGrisGrisTextures, DECALS } from './gris-gris-textures.mjs';
import { buildQuasarParts, DEFAULT_DECALS, gripSurface, SCALE, SLIDE_HALF, X, Y } from './make-quasar.mjs';
import { both, createShapes, onSides, writeModel } from './model-tools.mjs';

const { slab, rail } = createShapes(X, Y);

// 이 총의 그림은 퀘이사 그림보다 작게 찍혔다. 총 길이를 맞춰 퀘이사의 화소 자리로 바꾼다
const at = ([px, py]) => [51 + (px - 81) * 1.275, 21.5 + (py - 24) * 1.28];

const BATTERY_HALF = 0.3;
// 전지 옆면과 어깨가 만나는 선. 이 선 위로는 손잡이 쪽으로 좁아진다
const SHOULDER = [[156.6, 138.4], [222.4, 151]].map(at);
const LEAN = Math.atan2(SHOULDER[1][1] - SHOULDER[0][1], SHOULDER[1][0] - SHOULDER[0][0]);

/** 손잡이 밑을 감싼 큰 전지 */
function buildBattery() {
  const corner = (half) => ([px, py]) => both((side) => new THREE.Vector3(X(px), Y(py), side * half));
  return [
    slab([...SHOULDER, ...[[222, 153], [214, 168], [207, 172], [201, 172], [160, 161], [155, 157], [155.4, 150]].map(at)], BATTERY_HALF, 0.03),
    new ConvexGeometry([
      ...SHOULDER.flatMap(([px, py]) => [...corner(BATTERY_HALF - 0.004)([px, py + 3]), ...corner(BATTERY_HALF - 0.004)([px, py + 1])]),
      ...[[165, 128.6], [199, 134.4], [213, 137]].map(at).flatMap(corner(0.19)),
    ]),
  ];
}

/** 전지 옆면의 가는 홈과 충전 구멍 */
const buildGrooves = () => [
  ...[[157.4, 141.4, 220.6, 154], [156.8, 153, 192, 160.6]].map(([left, top, right, bottom]) =>
    slab([[left, top], [right, bottom], [right, bottom + 0.8], [left, top + 0.8]].map(at), BATTERY_HALF + 0.002, 0.002)),
  slab([[168, 148], [177, 150], [178, 152], [177, 154.4], [167.4, 152.4], [166.4, 150]].map(at), BATTERY_HALF + 0.003, 0.002),
];
const buildPort = () => [
  slab([[168, 147], [177.4, 149], [179, 152], [177.4, 155.4], [167, 153.4], [165.4, 150]].map(at), BATTERY_HALF + 0.003, 0.002,
    [[[168.4, 148.4], [176.8, 150.2], [177.6, 152], [176.8, 154], [167.8, 152], [166.8, 150]].map(at)]),
];

/** 손잡이 옆면에 돋은 돌기 */
const STUDS = [
  [207, 86], [202, 88.5], [197, 91], [209, 91], [192, 94], [204.5, 94], [211.5, 96], [199.5, 96.5], [194.5, 99], [206.5, 99], [189.5, 101.5], [202, 101.5],
  [209, 103.5], [197, 104], [192, 106.5], [204.5, 106.5], [199.5, 109], [194.5, 111.5], [206.5, 111.5], [202, 114], [197, 116.5], [204, 119], [199.5, 121.5], [202, 126.5],
].map(at);
const buildStuds = () => STUDS.flatMap(([px, py]) => both((side) => {
  const stud = new THREE.SphereGeometry(1.35 / SCALE, 12, 4, 0, 2 * Math.PI, 0, Math.PI / 2);
  stud.rotateX((side * Math.PI) / 2);
  return stud.translate(X(px), Y(py), side * gripSurface(X(px), Y(py)));
}));

/** 총열 덮개를 비스듬히 두른 띠. lean 은 위쪽이 총구로 기운 정도(화소) */
function band(px, lean) {
  const half = [[0.075, 20.7], [0.11, 21.9], [0.166, 29.2], [SLIDE_HALF + 0.011, 30.8], [SLIDE_HALF + 0.011, 58.6], [SLIDE_HALF, 60.4]];
  const g = rail([...half, ...half.toReversed().map(([z, py]) => [-z, py])], px - 1.3, px + 1.3, 0.004);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setX(i, p.getX(i) + ((p.getY(i) - Y(60)) / (Y(21) - Y(60))) * (lean / SCALE));
  return g;
}

/** 다리를 감싼 띠 */
const buildStrap = () => [slab([[153.4, 115.6], [156.8, 119.6], [140.8, 134.6], [137, 130.6]], 0.142, 0.008)];

const GRIS_DECALS = [
  ...DEFAULT_DECALS.filter(([name]) => !['maker', 'logo'].includes(name)),
  ['darra', 0.33, 0.0773, ...at([191.4, 156.2]), BATTERY_HALF + 0.003, LEAN],
];

export const buildGrisGrisParts = () => buildQuasarParts({
  decals: GRIS_DECALS, sheet: DECALS, root: 'red',
  extra: [
    ['battery', 'battery', buildBattery(), 0.4],
    ['battery-grooves', 'dark', buildGrooves(), 0.3],
    ['battery-port', 'steel', buildPort(), 0.3],
    ['studs', 'rubber', buildStuds(), 0.13],
    ['bands', 'dark', [band(275.6, 2.6), band(126.4, 0)], 0.3],
    ['strap', 'frame', buildStrap(), 0.4],
  ],
});

export async function writeGrisGris(outputPath) {
  const { decal, ...surfaces } = await buildGrisGrisTextures();
  await writeModel(outputPath, 'gris-gris', buildGrisGrisParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/gris-gris.glb');
  await writeGrisGris(output);
  const { size } = await stat(output);
  console.log(`models/gris-gris.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
