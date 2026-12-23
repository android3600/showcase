// 블러디 마리아 모델 만들기: 택티션 몸체에 개머리와 고리를 달고 만화 종이를 붙여 models/bloody-maria.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:bloody-maria 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { buildBloodyMariaTextures, DECALS, SIDE, STRIP } from './bloody-maria-textures.mjs';
import { BODY, buildTacticianParts, crown, plate, RIDGE, SLEEVE, X, Y } from './make-tactician.mjs';
import { both, createShapes, decalPlane, writeModel } from './model-tools.mjs';

const { slab, screw, tube, ring } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
// 이 총은 그림이 더 작게 그려져 있다. 그 그림의 화소를 택티션 그림의 화소로 옮긴다
const from = (list) => list.map(([px, py]) => [(px - 227) * 1.366 + 181, (py - 70) * 1.366 + 60]);
const [[TUBE_X, TUBE_Y]] = from([[41, 93.6]]);

/** 개머리: 몸체 뒤 덮개까지 이어지는 속이 찬 틀 */
const buildStock = () => [
  slab(from([[57.6, 79.4], [100, 78.4], [106, 79], [118, 76.4], [131, 73.4], [135, 73], [135, 86], [130, 90], [127.4, 94], [125.4, 90.8], [122.6, 89.3], [119.4, 89.1], [115, 90.4], [107.2, 94.4],
    [107.2, 98.4], [105.6, 100.8], [103.4, 101.6], [90, 101.8], [64.4, 112.4], [59.6, 114.8], [58, 113]]), 0.074, 0.026),
];
/** 볼이 닿는 윗덮개 */
const buildCheek = () => [
  slab(from([[57.8, 79], [98.8, 75.2], [100.2, 76], [101.8, 79.6], [100, 83.4], [57.8, 85.6]]), 0.062, 0.02),
];
const buildPad = () => [
  slab(from([[32.4, 83], [33.4, 82], [39.4, 81.4], [40.6, 82.8], [41.4, 86], [42.6, 88.4], [42.4, 112.6], [41.6, 115.6], [39.8, 117.6], [34.4, 119.6], [32.8, 118.4], [32.2, 112]]), 0.08, 0.026),
];
const buildRod = () => [
  tube([[TUBE_X - 1, 0.03], [TUBE_X, 0.058], [TUBE_X + 26, 0.058]], Y(TUBE_Y)),
  slab(from([[41, 95], [58, 94], [58, 97], [41, 98.8]]), 0.034, 0.008),
];
const buildStockDark = () => [
  // 개머리 옆의 뚫린 자리
  ...sides((side) => [screw(...from([[81.6, 83.8]])[0], side * 0.068, 0.036)]),
  slab(from([[60.4, 116], [63.8, 113.6], [63.6, 121], [62.6, 122], [60.6, 121.6]]), 0.014, 0.004),
  // 몸체 위의 뒷가늠쇠
  slab([[70.4, 62.6], [71.4, 59.6], [76.8, 59.4], [77.4, 60.4], [77.4, 62.6]], 0.022, 0.005),
];
const buildStockTrim = () => [
  slab(from([[61, 104.6], [61.8, 104], [62.8, 104.6], [63.4, 115], [60.8, 115]]), 0.079, 0.004),
  ...sides((side) => [[60.4, 91.8, 0.034], [71.6, 91.4, 0.014], [92.4, 88.6, 0.016]].map(([px, py, radius]) => screw(...from([[px, py]])[0], side * 0.071, radius))),
];
/** 몸체 옆의 둥근 고리와 그 안의 유리 */
const RING = from([[154, 74.6]])[0];
const buildRing = () => sides((side) => [
  new THREE.CylinderGeometry(0.044, 0.046, 0.04, 40).rotateX(Math.PI / 2).translate(X(RING[0]), Y(RING[1]), side * 0.072), ring(...RING, side * 0.092, 0.038, 0.007),
]);
const buildRingFace = () => sides((side) => [new THREE.CylinderGeometry(0.031, 0.031, 0.01, 32).rotateX(Math.PI / 2).translate(X(RING[0]), Y(RING[1]), side * 0.0895)]);

const [START, LOW] = [60, -0.12]; // 종이가 시작되는 자리와 아래 끝의 각도
/** 둥근 윗면을 따라 붙인 종이. 양쪽 모두 글자가 바로 읽힌다 */
function buildPaper() {
  const end = START + 2 * STRIP.width;
  const middle = START + STRIP.width;
  const knots = [...RIDGE, ...SLEEVE].map(([px]) => px).concat([138.95, middle], Array.from({ length: 60 }, (_, i) => START + i * 4.4))
    .filter((px) => px >= START && px <= end).concat(START, end);
  const columns = [...new Set(knots)].sort((a, b) => a - b);
  const rows = 16;
  return both((side) => side).flatMap((side) => [[START, middle], [middle, end]].map(([left, right]) => {
    const list = columns.filter((px) => px >= left && px <= right);
    const g = new THREE.PlaneGeometry(1, 1, list.length - 1, rows);
    const [sheetX, sheetY, width, height] = DECALS[left === START ? 'stripA' : side > 0 ? 'stripB' : 'stripC'];
    const [p, n, uv] = ['position', 'normal', 'uv'].map((name) => g.getAttribute(name));
    for (let i = 0; i < p.count; i += 1) {
      const column = i % list.length;
      const down = Math.floor(i / list.length) / rows;
      const px = side > 0 ? list[column] : list[list.length - 1 - column];
      const angle = Math.PI / 2 + (LOW - Math.PI / 2) * down;
      const [y, z] = crown(px, angle, 0.0008);
      p.setXYZ(i, X(px), y, side * z);
      n.setXYZ(i, 0, Math.sin(angle), side * Math.cos(angle));
      const along = side > 0 ? (px - left) / STRIP.width : (right - px) / STRIP.width;
      uv.setXY(i, (sheetX + along * width) / DECALS.size, (sheetY + down * height) / DECALS.size);
    }
    return g;
  }));
}
/** 옆면의 그림. 오려 낸 모양이 몸체에 맞아야 하므로 반대쪽은 좌우를 뒤집는다 */
const buildSidePaper = () => both((side) => {
  const g = decalPlane(DECALS, 'side', SIDE.width / 100, SIDE.height / 100);
  if (side < 0) {
    g.rotateY(Math.PI);
    const uv = g.getAttribute('uv');
    const [left, , width] = DECALS.side;
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, (2 * left + width) / DECALS.size - uv.getX(i));
  }
  return g.translate(X(SIDE.left + SIDE.width / 2), Y(SIDE.top + SIDE.height / 2), side * (BODY + 0.0012));
});

export const buildBloodyMariaParts = () => buildTacticianParts({
  omit: ['panel', 'panel-trim'], decals: [], art: [...buildPaper(), ...buildSidePaper()],
  extra: [
    ['stock', 'cap', buildStock(), 0.4],
    ['cheek', 'polymer', buildCheek(), 0.3],
    ['pad', 'grip', buildPad(), 0.25],
    ['rod', 'polymer', buildRod(), 0.3],
    ['ring', 'dark', buildRing(), 0.3],
    ['ring-face', 'silver', buildRingFace(), 0.3],
    ['stock-dark', 'dark', buildStockDark(), 0.3],
    ['stock-trim', 'trim', buildStockTrim(), 0.3],
  ],
});

export async function writeBloodyMaria(outputPath) {
  const { decal, ...surfaces } = await buildBloodyMariaTextures();
  await writeModel(outputPath, 'bloody-maria', buildBloodyMariaParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/bloody-maria.glb');
  await writeBloodyMaria(output);
  const { size } = await stat(output);
  console.log(`models/bloody-maria.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
