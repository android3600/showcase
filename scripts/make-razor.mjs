// 레이저 모델 만들기: 톱니 등과 넓은 날이 달린 초록 칠의 큰 칼을 models/razor.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:razor 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createShapes, finish, shade, writeModel } from './model-tools.mjs';
import { buildRazorTextures } from './razor-textures.mjs';
import { mix } from './texture-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 손잡이가 -X, 칼끝이 +X, 날이 -Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const { slab } = createShapes(X, Y);

/** 질감 한 장이 덮는 자리 (화소) */
export const SHEET = { left: 30, right: 354, top: 74, bottom: 116 };

// 두께는 모두 절반 값 (화소)
const THICK = 2.4; // 칼등과 능선
const PLATE = 2.7; // 손잡이 쪽 판
const PANEL = 1.5; // 옆면에 파인 칸의 바닥
const SHOULDER = 1.2; // 날을 갈기 시작하는 곳
const EDGE = 0.08; // 날 끝
/** 칼날의 가로줄 (화소 y): 등, 톱니 밑, 파인 칸, 능선, 날 */
const LINE = { top: 81, teeth: 85.5, panelTop: 87.7, ridge: 93.5, shoulder: 107, edge: 111 };
const BLADE = { left: 113, solid: 334.5, tip: 339, right: 352 };
/** 칼끝의 비스듬한 모서리 */
const SLANT = [[352, 98.6], [341, 111]];
const TEETH = { left: 141.6, pitch: 5.4, count: 36 };

/**
 * 면마다 질감 자리를 칼 전체 그림에 맞춘다
 * @param {{ flat?: boolean, level?: boolean }} [options] flat 이면 면의 각을 모두 살리고, level 이면 평평한 옆면만 살린다
 */
function wrap(geometry, { flat = false, level = false } = {}) {
  const g = finish(geometry, 1);
  if (flat) g.computeVertexNormals();
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  const [triangle, face] = [new THREE.Triangle(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    triangle.setFromAttributeAndIndices(p, i, i + 1, i + 2);
    triangle.getNormal(face);
    const [nx, ny, nz] = [Math.abs(face.x), Math.abs(face.y), Math.abs(face.z)];
    // 평평한 옆면이 둥근 모서리의 법선에 물들어 얼룩지지 않게 한다
    if (level && nz > 0.999) for (let k = i; k < i + 3; k += 1) g.getAttribute('normal').setXYZ(k, 0, 0, Math.sign(face.z));
    for (let k = i; k < i + 3; k += 1) {
      const z = p.getZ(k) * SCALE;
      const px = p.getX(k) * SCALE + 192 + (nx > ny && nx > nz ? z : 0);
      const py = 96 - p.getY(k) * SCALE + (ny >= nx && ny > nz ? z : 0);
      uv.setXY(k, (px - SHEET.left) / (SHEET.right - SHEET.left), (py - SHEET.top) / (SHEET.bottom - SHEET.top));
    }
  }
  return g;
}

/**
 * 평면으로 둘러싸인 볼록한 덩어리. 앞뒤가 같다
 * @param {[number, number, number, number][]} planes [a, b, c, d] 마다 a·px + b·py + c·|z| <= d (화소)
 */
function solid(planes) {
  const all = planes.flatMap(([a, b, c, d]) => (c ? [[a, b, c, d], [a, b, -c, d]] : [[a, b, 0, d]]));
  const points = [];
  const matrix = new THREE.Matrix3();
  for (let i = 0; i < all.length; i += 1) {
    for (let j = i + 1; j < all.length; j += 1) {
      for (let k = j + 1; k < all.length; k += 1) {
        const trio = [all[i], all[j], all[k]];
        matrix.set(...trio.flatMap(([a, b, c]) => [a, b, c]));
        if (Math.abs(matrix.determinant()) < 1e-6) continue;
        const v = new THREE.Vector3(...trio.map(([, , , d]) => d)).applyMatrix3(matrix.invert());
        if (all.some(([a, b, c, d]) => a * v.x + b * v.y + c * v.z > d + 1e-6)) continue;
        const point = new THREE.Vector3(X(v.x), Y(v.y), v.z / SCALE);
        if (points.every((other) => other.distanceTo(point) > 1e-6)) points.push(point);
      }
    }
  }
  return new ConvexGeometry(points);
}

/** 앞에서 본 단면 [두께 절반, 화소 y] 을 좌우로 뽑는다. 위에서 아래로 한쪽만 적는다 */
function prism(half, left, right) {
  const section = [...half, ...half.toReversed().map(([z, py]) => [-z, py])];
  const shape = new THREE.Shape(section.map(([z, py]) => new THREE.Vector2(-z / SCALE, Y(py))));
  return new THREE.ExtrudeGeometry(shape, { depth: X(right) - X(left), bevelEnabled: false }).rotateY(Math.PI / 2).translate(X(left), 0, 0);
}

/** px 가 [왼쪽, 오른쪽] 줄 사이에 드는 비스듬한 네모. 각 줄은 [위 x, 아래 x] */
function between([leftTop, leftBottom], [rightTop, rightBottom], top, bottom, z) {
  const run = bottom - top;
  const [l, r] = [(leftBottom - leftTop) / run, (rightBottom - rightTop) / run];
  return [[-1, l, 0, -leftTop + l * top], [1, -r, 0, rightTop - r * top], [0, -1, 0, -top], [0, 1, 0, bottom], [0, 0, 1, z]];
}

/** 등의 위쪽 모서리를 깎는 면 */
const TOP_BEVEL = [0, -0.6, 1, 0.9 - 0.6 * LINE.top];

/** 칼끝까지 이어지는 몸통: 파인 칸이 있는 긴 판과 칸을 나누는 살 */
function buildBlade() {
  const body = prism([
    [THICK, LINE.teeth - 0.1], [THICK, LINE.panelTop], [PANEL, LINE.panelTop + 0.5], [PANEL, LINE.ridge - 0.6],
    [THICK, LINE.ridge], [SHOULDER, LINE.shoulder], [EDGE, LINE.edge],
  ], BLADE.left, BLADE.tip);
  const ribs = [[[161, 156.5], [165.5, 161.5]], [[235.5, 239.5], [241, 245]], [[334, 338.6], [339.1, 339.1]]]
    .map(([left, right]) => solid(between(left, right, LINE.panelTop - 0.1, LINE.ridge + 0.05, THICK)));
  const spine = solid([...between([118, 118], [TEETH.left, TEETH.left], LINE.top, LINE.teeth, THICK), TOP_BEVEL]);
  const shoulder = solid([...between([BLADE.solid, BLADE.solid], [BLADE.tip, BLADE.tip], LINE.top, LINE.panelTop, THICK), TOP_BEVEL]);
  return mergeGeometries([body, ...ribs, spine, shoulder].map((g) => wrap(g, { flat: true })));
}

/** 세 방향으로 깎인 칼끝 */
function buildTip() {
  const [[ax, ay], [bx, by]] = SLANT;
  const length = Math.hypot(ax - bx, by - ay);
  const [nx, ny] = [(by - ay) / length, (ax - bx) / length]; // 비스듬한 모서리의 바깥 방향
  const slope = (THICK - EDGE) / 6; // 모서리에서 6화소 안쪽까지 깎는다
  const grind = (THICK - SHOULDER) / (LINE.shoulder - LINE.ridge);
  const hone = (SHOULDER - EDGE) / (LINE.edge - LINE.shoulder);
  return wrap(solid([
    [-1, 0, 0, -BLADE.tip], [0, -1, 0, -LINE.top], [0, 0, 1, THICK], TOP_BEVEL,
    [0, grind, 1, THICK + grind * LINE.ridge], [0, hone, 1, SHOULDER + hone * LINE.shoulder],
    [1, 0, 0, BLADE.right], [0, 1, 0, LINE.edge], [nx, ny, 0, nx * ax + ny * ay],
    [slope, 0, 1, EDGE + slope * BLADE.right], [slope * nx, slope * ny, 1, EDGE + slope * (nx * ax + ny * ay)],
  ]), { flat: true });
}

/** 칼등의 톱니. 홈 안쪽에는 얇은 심이 남아 있다 */
function buildTeeth() {
  const core = prism([[0.9, LINE.top + 0.6], [0.9, LINE.teeth]], TEETH.left - 0.1, BLADE.solid + 0.1);
  const teeth = Array.from({ length: TEETH.count }, (_, i) => TEETH.left + i * TEETH.pitch)
    .filter((px) => px + 4.4 < BLADE.solid)
    .map((px) => solid([...between([px, px + 1.3], [px + 2.7, px + 4.2], LINE.top, LINE.teeth, THICK), TOP_BEVEL]));
  return mergeGeometries([core, ...teeth].map((g) => wrap(g, { flat: true })));
}

const arc = (cx, cy, rx, ry, from, to, count = 18) => Array.from({ length: count + 1 }, (_, i) => {
  const angle = mix(from, to, i / count);
  return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)];
});
const curve = (points, count) => new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  .getSpacedPoints(count).map(({ x, y }) => [x, y]);

/** 판에 뚫린 구멍 두 개 [화소 x, 화소 y, 반지름] */
export const HOLES = [[87.1, 94.4, 1], [109.8, 98.8, 1.25]];

/** 손잡이와 칼날을 잇는 판. 검지가 걸리는 둥근 홈과 엄지 자리의 잔 톱니가 있다 */
function buildPlate() {
  const notches = [[107.6, 1.5], [112.2, 1.2], [116.7, 1.2], [121.1, 1.2]].flatMap(([cx, r]) => arc(cx, LINE.top, r, 1.9, Math.PI, 0, 8));
  const outline = [
    [60, 91], [78, 88.8], ...curve([[80, 88.3], [84, 86.7], [88, 84.6], [92, 83], [96.5, 81.6], [101, 81]], 20), ...notches,
    [125.2, 81], [123.6, 85.5], [114.2, 87.7], ...curve([[118, 93], [119.4, 95.4], [117.6, 98.8], [115.4, 103], [114.6, 107], [114.4, 111.1]], 18),
    ...curve([[107.4, 111.1], [106.9, 107.5], [104.6, 103.4], [100.8, 100.8], [96.4, 99.9], [91.8, 100.7], [88.6, 102.8], [86.6, 104.6]], 26),
    [82, 103.7], [78, 102.8], [60, 100],
  ];
  return wrap(slab(outline, PLATE / SCALE, 0.0045, HOLES.map(([cx, cy, r]) => arc(cx, cy, r, r, 0, 2 * Math.PI, 20).slice(0, -1))), { level: true });
}

/** 손잡이를 자른 자리: 칼등 쪽 점, 배 쪽 점, 두께 절반, 배 쪽 홈의 깊이 */
const GRIP = [
  [[33.1, 91.4], [35, 105.6], 3.4, 0], [[33.6, 90.6], [35.5, 106.6], 4.1, 0], [[35, 89.7], [37, 106.7], 4.6, 0],
  [[38, 89.1], [40, 105.8], 4.9, 0.2], [[45, 88.5], [46, 104.5], 5, 0.7], [[53, 88.2], [54, 103.4], 5, 0.8],
  [[61, 88.1], [62, 102.8], 5, 0.8], [[67, 88.1], [67.5, 102.6], 5, 0.4], [[70.6, 88.2], [70.6, 102.5], 4.9, 0],
];

/** 손잡이의 둘레. u 는 위(0)에서 아래(1), 옆면 아래쪽에 가는 홈이 있고 그 밑은 비스듬히 깎였다 */
const SECTION = [[0, 0], [0.01, 0.32], [0.04, 0.58], [0.1, 0.82], [0.19, 0.96], [0.32, 1], [0.5, 1], [0.66, 0.99], [0.76, 0.97], [0.785, 0.95, 1], [0.81, 0.94, 1], [0.835, 0.92], [0.91, 0.74], [0.97, 0.5], [1, 0.22], [1, 0]];

/** 둥글게 쥐는 손잡이. 앞쪽 끝은 판으로 내려앉는 경사면이다 */
function buildGrip() {
  const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  const stations = [];
  GRIP.forEach((next, i) => {
    if (i === 0) return stations.push(next);
    const last = GRIP[i - 1];
    for (let k = 1; k <= 3; k += 1) stations.push([lerp(last[0], next[0], k / 3), lerp(last[1], next[1], k / 3), mix(last[2], next[2], k / 3), mix(last[3], next[3], k / 3)]);
  });
  const ring = ([top, bottom, half, groove]) => [...SECTION, ...SECTION.slice(1, -1).toReversed().map(([u, w, g]) => [u, -w, g])]
    .map(([u, w, g = 0]) => {
      const [px, py] = lerp(top, bottom, u);
      return new THREE.Vector3(X(px), Y(py), (w * half - Math.sign(w) * g * groove) / SCALE);
    });
  const skin = (rings, caps) => {
    const out = [];
    const sides = rings[0].length;
    for (let i = 0; i < rings.length - 1; i += 1) {
      for (let k = 0; k < sides; k += 1) {
        const n = (k + 1) % sides;
        const [a, b, c, d] = [rings[i][k], rings[i][n], rings[i + 1][k], rings[i + 1][n]];
        out.push(a, b, c, b, d, c);
      }
    }
    for (const [points, flip] of caps) {
      const center = points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);
      points.forEach((p, k) => out.push(...(flip ? [points[(k + 1) % sides], p, center] : [p, points[(k + 1) % sides], center])));
    }
    return new THREE.BufferGeometry().setFromPoints(out);
  };
  const rings = stations.map(ring);
  const front = GRIP.at(-1);
  // 경사면: 앞으로 갈수록 얇아져 판 속으로 들어간다
  const ramp = [front, [[72.6, 88.5], [72.4, 102.4], 4.5, 0], [[75.5, 88.8], [75.5, 102.4], 3.6, 0], [[78.5, 89], [78.5, 102.5], 2.95, 0], [[81.5, 89.2], [81.5, 102.8], 2.3, 0]].map(ring);
  return wrap(skin([...rings, ...ramp.slice(1)], [[rings[0], true], [ramp.at(-1), false]]));
}

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildRazorParts() {
  const parts = [['grip', buildGrip()], ['plate', buildPlate()], ['blade', buildBlade()], ['teeth', buildTeeth()], ['tip', buildTip()]]
    .map(([name, geometry]) => ({ name, geometry, material: { surface: 'paint' } }));
  shade(parts.map((part) => part.geometry), { cell: 0.01, distance: 0.1, strength: 1.4 });
  return parts;
}

/** 초록 칠. 날에는 붉은 기가 돈다 */
export const RAZOR_LOOK = { tint: [0.013, 0.165, 0.036], edge: [0.52, 0.33, 0.31], seed: 11 };

export async function writeRazor(outputPath) {
  await writeModel(outputPath, 'razor', buildRazorParts(), await buildRazorTextures(RAZOR_LOOK, SHEET));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/razor.glb');
  await writeRazor(output);
  const { size } = await stat(output);
  console.log(`models/razor.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
