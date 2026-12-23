// 손톤 콜비 C125 모델 만들기: 문이 두 개인 긴 왜건을 models/colby.glb 로 내보낸다
// 사용자가 보는 문서의 그림과 게임 화면의 앞, 옆, 뒤, 위 모습을 보고 비율을 잡았다. 오른쪽 면 일부와 바닥은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:colby 로 다시 뽑는다. 칠과 휠이 다른 콜비도 여기 부품을 쓴다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { attach, createHull, disc, hinge, hose, soil, withTwin, wrap } from './car-tools.mjs';
import { buildColbyTextures, SHEET } from './colby-textures.mjs';
import { across, box, boxAt, find, rect, strip } from './make-hella.mjs';
import { decalPlane, finish, shade, writeModel } from './model-tools.mjs';
import { smooth } from './texture-tools.mjs';

// 길이는 미터. 앞이 -X, 위가 +Y, 운전석 쪽(왼쪽)이 +Z 이고 바닥은 y = 0 이다
const DETAIL = 0.06;
export const WHEELS = [-1.525, 1.525];
export const AXLE = 0.336;
const TRACK = 0.89; // 바퀴 바깥 면까지의 거리
const range = (count) => Array.from({ length: count }, (_, i) => i);
const { lerp } = THREE.MathUtils;

/** 칠한 몸의 좌우 폭 절반. 앞 덮개 옆은 비스듬히 눕고, 허리에서 꺾여 창이 안쪽으로 기운다 */
const bodyWidth = (x, y) => 0.925 - (0.1 + 0.75 * smooth(-x, 0.9, 2.3)) * hinge(y - 0.72, 0.03) - 1.1 * hinge(y - 0.95, 0.03) + 0.62 * hinge(y - 1.045, 0.03)
  - 0.22 * hinge(0.71 - y, 0.02) - 0.017 * x ** 2 - 0.75 * hinge(x - 2.42, 0.1);
/** 문턱과 범퍼의 좌우 폭 절반 */
const skirtWidth = (x, y) => 0.945 - 0.4 * hinge(0.35 - y, 0.03) - 0.35 * hinge(y - 0.55, 0.02) - 0.012 * x ** 2 - 0.4 * hinge(-1.95 - x, 0.1) - 0.5 * hinge(x - 2.33, 0.08);

export const body = createHull([[-2.325, 0.5], [-2.325, 0.79, 0.01], [-0.87, 0.995, 0.03], [-0.17, 1.345, 0.08], [0.75, 1.398, 0.2], [1.62, 1.388, 0.2], [1.97, 1.345, 0.1],
  [2.4, 1.07, 0.03], [2.57, 1.035, 0.05], [2.69, 0.95, 0.03], [2.68, 0.77, 0.01], [2.63, 0.74, 0.01], [2.5, 0.54]], bodyWidth, 0.045, (x) => 0.022 + 0.045 * smooth(x, 2.45, 2.65));
export const skirt = createHull([[-2.0, 0.245], [-2.2, 0.26, 0.04], [-2.31, 0.34, 0.03], [-2.35, 0.45, 0.02], [-2.2, 0.5],
  [2.48, 0.545], [2.58, 0.52, 0.03], [2.52, 0.36, 0.05], [2.32, 0.275, 0.04], [1.96, 0.25]], skirtWidth, 0.02, (x) => 0.02 + 0.05 * smooth(x, 2.4, 2.55));

export const topAt = (x) => find(body, 1, 9, x, 'x');
export const tailAt = (y) => find(body, 9, 12, y, 'y');
const valanceAt = (y) => find(skirt, 1, 3, y, 'y');
const rearBumperAt = (y) => find(skirt, 6, 9, y, 'y');

/** 바퀴 자리: 각진 여섯 점. 앞쪽 아래에서 위를 지나 뒤쪽 아래로 */
const FRONT_ARCH = [[-1.955, 0.25], [-1.935, 0.46], [-1.775, 0.69], [-1.305, 0.69], [-1.13, 0.51], [-1.105, 0.25]];
const REAR_ARCH = [[1.105, 0.25], [1.125, 0.5], [1.305, 0.69], [1.745, 0.69], [1.915, 0.52], [1.945, 0.25]];

export const DOOR_WINDOW = [[-0.55, 1.055], [0.585, 1.055], [0.585, 1.302], [-0.02, 1.274]];
export const REAR_WINDOW = [[1.2, 1.078], [2.2, 1.083], [1.98, 1.228], [1.86, 1.276], [0.965, 1.3]];

const FENDER = [...body.rim(topAt(-2.32), topAt(-0.93), 30), [-0.93, 0.565], [-1.164, 0.545], ...FRONT_ARCH.slice(2, 4).toReversed(), [-1.8, 0.693], [-2.06, 0.505], [-2.325, 0.55]];
const DOOR = [[-0.92, 0.568], [0.875, 0.578], [0.875, 0.9], [0.8, 1.012], [-0.83, 1.012], [-0.92, 0.95]];
const QUARTER_PANEL = [[0.885, 0.578], [0.885, 0.905], [0.808, 1.02], [2.352, 1.02], ...body.rim(topAt(2.4), body.at(12), 40), [2.43, 0.552], [1.89, 0.545], ...REAR_ARCH.slice(2, 4).toReversed(), [1.162, 0.545]];
const PILLARS = [...body.rim(topAt(-0.7), topAt(2.392), 90), [2.345, 1.026], [0.8, 1.024], [-0.72, 1.024]];
const SILL = [...FRONT_ARCH.slice(4), [-1.05, 0.21], [1.05, 0.21], [1.105, 0.25], [1.125, 0.5], [1.155, 0.533], [0.885, 0.566], [0.875, 0.36], [-0.84, 0.36], [-0.93, 0.553], [-1.16, 0.533]];
const LOWER_DOOR = [[-0.832, 0.37], [0.866, 0.37], [0.876, 0.567], [-0.92, 0.555]];
const VALANCE_SIDE = [...skirt.rim(0, skirt.at(3.6), 30), [-2.1, 0.485], [-1.8, 0.68], [-1.775, 0.69], [-1.935, 0.46], [-1.95, 0.29]];
const BUMPER_SIDE = [...skirt.rim(skirt.at(5.2), skirt.at(9), 30), [1.943, 0.27], [1.915, 0.52], [1.895, 0.535]];

const sidePanel = (outline, options) => wrap(body.side, outline, { detail: DETAIL, tile: 1.6, back: true, ...options });
const topPanel = (outline, options) => wrap(body.top, outline, { detail: DETAIL, tile: 1.6, ...options });
const onTop = (list) => list.map(([z, x]) => [z, topAt(x)]);
const mirrored = (list) => list.map(([z, s]) => [-z, s]).toReversed();

/** 앞에서 본 윤곽 [z, y] 을 x 자리에서 앞으로 도드라지게 세운 판 */
const facing = (outline, x, depth, holes = []) => {
  const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)));
  shape.holes = holes.map((hole) => new THREE.Path(hole.map(([z, y]) => new THREE.Vector2(z, y))));
  return finish(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x, 0, 0), 0.6);
};

/** 볼록한 윤곽을 변마다 width 만큼 안쪽으로 줄인다. 점은 반시계 방향으로 적는다 */
export function shrinkBy(outline, width) {
  const count = outline.length;
  const edge = (i) => {
    const [a, b] = [outline[i % count], outline[(i + 1) % count]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const normal = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
    return { normal, reach: normal[0] * a[0] + normal[1] * a[1] + width };
  };
  return outline.map((_, i) => {
    const [p, q] = [edge(i + count - 1), edge(i)];
    const across = p.normal[0] * q.normal[1] - p.normal[1] * q.normal[0];
    return [(p.reach * q.normal[1] - q.reach * p.normal[1]) / across, (p.normal[0] * q.reach - q.normal[0] * p.reach) / across];
  });
}
/** 점의 줄들을 이은 겉면 */
function grid(rows, tile = 1) {
  const points = [];
  for (const [a, b] of rows.slice(1).map((next, i) => [rows[i], next])) {
    for (let j = 0; j < a.length - 1; j += 1) points.push(a[j], b[j], a[j + 1], b[j], b[j + 1], a[j + 1]);
  }
  return finish(new THREE.BufferGeometry().setFromPoints(points), tile);
}

/** 앞면을 두른 테의 단면들. 차체에서 앞으로 나왔다가, 안쪽으로 꺾여 그릴까지 들어간다 */
const GRILLE_X = -2.3;
const [NOSE_TOP, NOSE_LOW] = [0.79 + 0.022, 0.478];
function noseRings() {
  const s = topAt(-2.318);
  const side = body.half(s);
  const rimY = body.edge(body.edgeLength, s).y;
  const half = [
    ...range(9).map((i) => body.top((side * i) / 8, s)),
    ...range(4).map((i) => body.edge((body.edgeLength * (i + 1)) / 4, s)),
    ...[0.725, 0.7, 0.66, 0.61, 0.56, 0.535].filter((y) => y < rimY).map((y) => body.side(-2.32, y)),
    ...[[0.755, 0.497], [0.7, NOSE_LOW], [0.56, NOSE_LOW], [0.43, NOSE_LOW], [0.3, NOSE_LOW], [0.15, NOSE_LOW], [0, NOSE_LOW]].map(([z, y]) => new THREE.Vector3(-2.32, y, z)),
  ];
  const reach = (y) => (y > 0.655 ? lerp(-2.475, -2.43, (y - 0.655) / 0.15) : lerp(-2.475, -2.39, (0.655 - y) / 0.17));
  const put = (scale, low, high, depth) => (p) => {
    const y = lerp(low, high, (p.y - NOSE_LOW) / (NOSE_TOP - NOSE_LOW));
    return new THREE.Vector3(depth ?? reach(p.y), y, p.z * scale);
  };
  const full = (list) => [...list, ...list.slice(1, -1).toReversed().map((p) => new THREE.Vector3(p.x, p.y, -p.z)), list[0]];
  return [(p) => p, put(0.985, NOSE_LOW + 0.012, NOSE_TOP - 0.004), put(0.962, NOSE_LOW + 0.03, NOSE_TOP - 0.028), put(0.865, 0.598, 0.766, GRILLE_X)].map((make) => full(half.map(make)));
}

/** 테를 자리마다 다른 표면으로 나눈다: 옆과 위, 아래 양 끝의 밝은 턱, 아래 가운데의 어두운 판 */
function buildNose() {
  const rings = noseRings();
  const count = rings[0].length;
  const middle = (j) => rings[0][j].y < 0.48 && rings[0][j + 1].y < 0.48 && Math.abs(rings[0][j].z + rings[0][j + 1].z) / 2 < 0.43;
  const low = (j) => Math.max(rings[0][j].y, rings[0][j + 1].y) < 0.54 && !middle(j);
  const pick = (from, to, test) => range(count - 1).filter(test).map((j) => grid(range(to - from + 1).map((i) => [rings[from + i][j], rings[from + i][j + 1]])));
  const flank = [[-2.33, 0.545], [-2.06, 0.5], [-2.06, 0.478], [-2.33, 0.478]];
  const inner = rings[3].slice(0, -1).map((p) => [p.z, p.y]);
  return {
    nose: [grid(range(3).map((i) => rings[i]).map((ring) => ring)), ...pick(2, 3, (j) => !middle(j) && !low(j)), ...withTwin([sidePanel(flank, { back: false })])],
    ledge: pick(2, 3, low).map((g) => g.translate(-0.001, 0.001, 0)),
    middle: [...pick(2, 3, middle), ...pick(0, 2, middle).map((g) => g.translate(-0.002, -0.001, 0))],
    grille: facing(inner, GRILLE_X + 0.012, 0.012),
  };
}

/** 그릴: 왼쪽으로 갈수록 짧아지는 가로 골, 오른쪽의 각진 등 자리 */
function buildGrille(panel) {
  const bar = ([from, to], y, h = 0.011) => facing([[from, y], [to + h * 1.6, y], [to, y + h], [from, y + h]], GRILLE_X, 0.016);
  const frame = (inset) => [[0.12 + inset, 0.75 - inset], [0.68 - inset, 0.75 - inset], [0.69 - inset, 0.69], [0.62 - inset, 0.618 + inset], [0.3 + inset * 0.8, 0.618 + inset], [0.13 + inset, 0.695]];
  return [
    panel, ...range(6).map((i) => bar([i < 3 ? -0.17 : -0.39, 0.0 + i * 0.035], 0.693 - i * 0.0165)),
    facing(frame(0), GRILLE_X, 0.018, [frame(0.014).toReversed()]), facing(frame(0.028), GRILLE_X, 0.012, [frame(0.036).toReversed()]),
    facing([[0.3, 0.652], [0.44, 0.652], [0.44, 0.735], [0.33, 0.735]], GRILLE_X, 0.008),
  ];
}
const LAMPS = [0.49, 0.545, 0.6];
const buildBeams = () => LAMPS.map((z) => boxAt(GRILLE_X - 0.016, 0.69, z, 0.028, 0.088, 0.022, 0.006));
const buildRunning = () => [0.658, 0.64].map((y) => boxAt(GRILLE_X - 0.01, y, -0.535, 0.02, 0.006, 0.235, 0.002));

/** 앞 범퍼에 매단 장치: 둥근 추와 표시창 */
const GADGET = [-2.39, 0.405, -0.55];
function buildGadget() {
  const [x, y, z] = GADGET;
  return {
    trim: [boxAt(x + 0.03, y, z, 0.12, 0.17, 0.2, 0.02), boxAt(x - 0.01, y + 0.094, z + 0.01, 0.06, 0.028, 0.13, 0.006), boxAt(x + 0.02, y - 0.095, z + 0.06, 0.05, 0.03, 0.04, 0.006), boxAt(x + 0.02, y - 0.095, z - 0.06, 0.05, 0.03, 0.04, 0.006),
      hose([[x - 0.02, y + 0.06, z + 0.12], [x - 0.045, y + 0.02, z + 0.135], [x - 0.02, y - 0.05, z + 0.13], [x + 0.05, y - 0.07, z + 0.16]], 0.016, { sides: 10 })],
    chrome: [finish(disc([[0, 0.022], [0.02, 0.022], [0.026, 0.036], [0.034, 0.036], [0.038, 0.026], [0.058, 0.024], [0.064, 0.014], [0.064, -0.02]].toReversed(), 40).rotateY(-Math.PI / 2).translate(x - 0.03, y, z), 0.3)],
    yellow: [0.5, 2.6, 4.7].map((a) => finish(new THREE.CylinderGeometry(0.0065, 0.0065, 0.01, 12).rotateZ(Math.PI / 2).translate(x - 0.056, y + 0.048 * Math.sin(a), z + 0.048 * Math.cos(a)), 0.3)),
  };
}

const buildFenders = () => [
  ...withTwin([sidePanel(FENDER, { back: false }), sidePanel(QUARTER_PANEL), strip(body, topAt(-2.32), topAt(-0.93), { tile: 1.6 }), strip(body, topAt(2.39), body.at(12), { tile: 1.6 })]),
  // 뒤 유리 밑의 선반과, 등 아래의 뒷면
  topPanel(across(body, topAt(2.395), tailAt(0.965))), topPanel(across(body, tailAt(0.8), body.at(12))),
  // 왼쪽 앞 옆면의 여덟 모 덮개
  wrap(body.side, HATCH(1), { holes: [HATCH(0.955)], depth: 0.012, lift: 0.004, bevel: 0.002 }),
];
const HATCH = (k) => [[-0.17, -0.055], [-0.13, -0.088], [0.13, -0.088], [0.17, -0.055], [0.17, 0.055], [0.13, 0.088], [-0.13, 0.088], [-0.17, 0.055]].map(([a, b]) => [-1.13 + a * k, 0.775 + b * k]);

/** 앞 덮개: 가운데가 한 단 솟았다 */
const buildHood = () => [
  topPanel(across(body, topAt(-2.235), topAt(-0.99))),
  topPanel(onTop([[-0.36, -2.21], [0.36, -2.21], [0.53, -1.55], [0.55, -1.02], [-0.55, -1.02], [-0.53, -1.55]]), { lift: 0.014, bevel: 0.01 }),
];
const HOOD_VENT = [[0.585, -1.03], [0.76, -1.01], [0.765, -1.32], [0.71, -1.56], [0.63, -1.52], [0.585, -1.36]];

const buildDoors = () => withTwin([sidePanel(DOOR)]);
const buildPillars = () => [
  ...withTwin([
    sidePanel(PILLARS, { holes: [DOOR_WINDOW, REAR_WINDOW] }), strip(body, topAt(-0.86), topAt(-0.1), { tile: 1.6 }), strip(body, topAt(0.67), topAt(2.4), { tile: 1.6 }),
    // 기둥의 가로 살
    ...range(8).map((i) => { const y = 1.09 + i * 0.026; const edge = 0.965 + ((1.3 - y) / 0.222) * 0.235; return wrap(body.side, [[0.735 + i * 0.008, y], [edge - 0.045, y], [edge - 0.055, y + 0.015], [0.735 + i * 0.008, y + 0.015]], { depth: 0.014, lift: 0.007, bevel: 0.003, detail: 0.12 }); }),
  ]),
  // 앞 유리 위 테, 지붕 뒤쪽과 가로 골, 뒤 유리 양옆
  topPanel(across(body, topAt(-0.19), topAt(-0.12)), { lift: 0.004 }), topPanel(across(body, topAt(0.67), topAt(2.39)), { holes: [REAR_GLASS], back: true }),
  ...range(9).map((i) => topPanel(rect(-0.4, 0.4, topAt(0.86 + i * 0.105), topAt(0.915 + i * 0.105)), { lift: 0.01, depth: 0.015, bevel: 0.005 })),
];
const REAR_GLASS = onTop([[-0.4, 1.96], [0.4, 1.96], [0.42, 2.345], [-0.42, 2.345]]);
const buildRoof = () => [...withTwin([strip(body, topAt(-0.1), topAt(0.665), { tile: 1.6 })]), topPanel(across(body, topAt(-0.115), topAt(0.665)), { back: true })];

/** 문턱과 앞뒤 범퍼 */
function buildSkirt(middle) {
  const panel = (outline, options) => wrap(skirt.side, outline, { depth: 0.045, bevel: 0.004, detail: DETAIL, tile: 0.7, back: true, ...options });
  return [
    ...middle,
    ...withTwin([panel(SILL), panel(LOWER_DOOR, { lift: 0.004 }), panel(VALANCE_SIDE, { bevel: 0 }), panel(BUMPER_SIDE, { bevel: 0 }), strip(skirt, 0, skirt.at(3.6)), strip(skirt, skirt.at(5.2), skirt.at(9))]),
    wrap(skirt.top, across(skirt, 0, skirt.at(3.6)), { bevel: 0, detail: DETAIL }), wrap(skirt.top, across(skirt, skirt.at(5.2), skirt.at(9)), { bevel: 0, detail: DETAIL }),
    // 번호판을 품은 뒤 범퍼 가운데
    wrap(skirt.top, [[-0.24, rearBumperAt(0.5)], [0.24, rearBumperAt(0.5)], [0.27, rearBumperAt(0.3)], [-0.27, rearBumperAt(0.3)]], { lift: 0.02, depth: 0.04, bevel: 0.01, detail: DETAIL }),
  ];
}

/** 어두운 플라스틱: 앞 덮개의 숨구멍, 허리 띠, 뒷면 판, 지붕의 장치 */
function buildTrim(grille, gadget) {
  const vent = onTop(HOOD_VENT);
  const belt = [[-0.72, 1.01], [0.78, 1.01], [0.76, 1.04], [-0.67, 1.04]];
  const grid = [[1.84, 0.862], [2.22, 0.862], [2.24, 0.972], [1.84, 0.98]];
  const corner = [...body.rim(tailAt(0.95), tailAt(0.8), 8), [2.31, 0.8], [2.31, 0.95]];
  return [
    ...buildGrille(grille), ...gadget,
    topPanel(across(body, topAt(-2.325), topAt(-2.243), 0.02), { lift: 0.004 }),
    ...range(20).map((i) => topPanel(rect(-0.36 + i * 0.037, -0.346 + i * 0.037, topAt(-2.31), topAt(-2.12)), { lift: 0.018, depth: 0.03, bevel: 0.003, detail: 0.2 })),
    // 앞 유리 밑의 골
    topPanel(across(body, topAt(-0.985), topAt(-0.85), 0.01), { lift: -0.004 }), ...range(44).map((i) => topPanel(rect(-0.66 + i * 0.03, -0.645 + i * 0.03, topAt(-0.97), topAt(-0.9)), { lift: 0.006, depth: 0.012, bevel: 0.002, detail: 0.2 })),
    ...withTwin([
      topPanel(vent, { lift: 0.007 }), ...range(6).map((i) => topPanel(onTop([[0.6, -1.36 + i * 0.045], [0.745, -1.36 + i * 0.045], [0.745, -1.34 + i * 0.045], [0.6, -1.34 + i * 0.045]]), { lift: 0.014, depth: 0.012, bevel: 0.003 })),
      wrap(body.side, belt, { depth: 0.02, lift: 0.005, bevel: 0.004, detail: DETAIL }), wrap(body.side, [[1.05, 1.006], [2.28, 1.006], [2.3, 1.03], [1.1, 1.03]], { depth: 0.02, lift: 0.002, bevel: 0.003, detail: DETAIL }),
      wrap(body.side, grid, { depth: 0.02, lift: 0.004, bevel: 0.003 }),
      wrap(body.side, corner, { depth: 0.02, lift: 0.004, detail: DETAIL }), strip(body, tailAt(0.95), tailAt(0.8), { lift: 0.004 }),
    ]),
    // 뒷면을 가로지르는 판과 그 밑의 우묵한 턱
    topPanel(across(body, tailAt(0.95), tailAt(0.8)), { lift: 0.004 }), topPanel([[-0.6, tailAt(0.945)], [0.6, tailAt(0.945)], [0.6, tailAt(0.79)], [0.56, tailAt(0.75)], [-0.56, tailAt(0.75)], [-0.6, tailAt(0.79)]], { lift: 0.026, depth: 0.045, bevel: 0.006 }),
    // 앞 유리 위의 감지기
    attach(body.top, -0.02, topAt(-0.16), box(0.3, 0.13, 0.075, 0.02).translate(0, 0.035, 0.016)), attach(body.top, -0.02, topAt(0.02), box(0.2, 0.3, 0.05, 0.022).translate(0, 0, 0.006)),
  ];
}

/** 검은 속: 바퀴 집, 바닥, 구멍, 범퍼의 골 */
function buildBlack() {
  const slab = (x, y, z, w, h, d) => new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z);
  const wells = [FRONT_ARCH, REAR_ARCH].map((arch) => {
    const outer = arch.map(([x, y], i) => { const middle = (arch[0][0] + arch[5][0]) / 2; return [middle + (x - middle) * 1.09, i % 5 ? y + 0.035 : 0.3]; });
    const lined = arch.map(([x, y]) => [x, Math.max(y, 0.3)]);
    return finish(new THREE.ExtrudeGeometry(new THREE.Shape([...outer, ...lined.toReversed()].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.34, bevelEnabled: false }).translate(0, 0, 0.5), 0.6);
  });
  const gills = range(3).map((i) => { const x = 0.915 + i * 0.062; return wrap(skirt.side, [[x, 0.515], [x + 0.032, 0.515], [x + 0.1, 0.39], [x + 0.068, 0.39]], { depth: 0.012, lift: 0.004, bevel: 0.002 }); });
  const holes = range(3).flatMap((r) => range(8).map((i) => { const [x, y] = [1.862 + i * 0.045, 0.875 + r * 0.032]; return wrap(body.side, rect(x, x + 0.03, y, y + 0.018), { depth: 0.01, lift: 0.0055, bevel: 0.002, detail: 0.2 }); }));
  return [
    ...withTwin([...wells, ...gills, ...holes, ...WHEELS.map((x) => slab(x, 0.47, 0.5, 0.9, 0.56, 0.04))]),
    slab(0, 0.33, 0, 2.2, 0.2, 1.7), slab(0, 0.5, 0, 2.3, 0.2, 1.5), slab(-1.55, 0.5, 0, 1.45, 0.42, 0.98), slab(1.75, 0.5, 0, 1.45, 0.44, 0.98), slab(-1.6, 0.76, 0, 1.3, 0.1, 1.3), slab(-0.93, 0.74, 0, 0.1, 0.44, 1.6),
    slab(1.6, 0.76, 0, 1.3, 0.1, 1.5), slab(2.32, 0.87, 0, 0.26, 0.2, 1.2),
    ...WHEELS.map((x) => finish(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 16).rotateX(Math.PI / 2).translate(x, AXLE, 0), 0.5)),
    // 앞 범퍼의 두 줄 골
    ...range(7).flatMap((i) => [0.42, 0.395].map((y) => wrap(skirt.top, rect(-0.21 + i * 0.062, -0.16 + i * 0.062, valanceAt(y), valanceAt(y + 0.013)), { lift: 0.003, depth: 0.01, bevel: 0.002, detail: 0.2 }))),
    // 와이퍼
    ...[[-0.6, -0.04], [0.06, 0.62]].map(([a, b]) => hose([[a, -0.86], [a + 0.05, -0.8], [b, -0.76]].map(([z, x]) => body.top(z, topAt(x)).add(new THREE.Vector3(-0.01, 0.018, 0))), 0.007, { bend: 0.03, sides: 8 })),
  ];
}

/** 창틀의 어두운 테 */
function buildFrames() {
  const edge = (outline, width) => wrap(body.side, outline, { holes: [shrinkBy(outline, width).toReversed()], depth: 0.03, lift: 0.004, bevel: 0.003, detail: 0.1, back: true });
  const [from, to] = [topAt(-0.84), topAt(-0.19)];
  const front = { lift: 0.003, depth: 0.03, bevel: 0.003, detail: DETAIL, back: true };
  return [...withTwin([edge(DOOR_WINDOW, 0.018), edge(REAR_WINDOW, 0.016)]), wrap(body.top, across(body, from, to, 0.004), { ...front, holes: [across(body, from + 0.03, to - 0.03, 0.03).toReversed()] }), wrap(body.top, REAR_GLASS, { ...front, holes: [shrinkBy(REAR_GLASS, 0.022).toReversed()] })];
}
function buildGlass() {
  const sheet = { depth: 0.008, bevel: 0.002, lift: -0.012, detail: 0.1 };
  return [...withTwin([DOOR_WINDOW, REAR_WINDOW].map((outline) => wrap(body.side, outline, sheet))), wrap(body.top, across(body, topAt(-0.83), topAt(-0.2), 0.01), sheet), wrap(body.top, REAR_GLASS, sheet)];
}

/** 밝은 금속: 뒤를 두른 줄, 손잡이, 배기관, 뒤쪽 등의 테 */
const buildChrome = () => [
  topPanel(across(body, tailAt(0.975), tailAt(0.953), 0, 2), { lift: 0.012, depth: 0.02, bevel: 0.003 }),
  ...withTwin([
    strip(body, tailAt(0.975), tailAt(0.953), { lift: 0.012 }), wrap(body.side, [...body.rim(tailAt(0.975), tailAt(0.953), 2), [2.3, 0.945], [2.3, 0.967]], { lift: 0.012, depth: 0.02, bevel: 0.003 }),
    attach(body.side, 0.65, 0.87, box(0.2, 0.038, 0.034, 0.008).translate(0, 0, 0.016)),
  ]),
  hose([[2.2, 0.27, 0.38], [2.56, 0.255, 0.38]], 0.032, { sides: 20 }),
];

/** 뒤 모서리를 감싼 등의 가로 줄 */
function wrapped(low, high, from, lift = 0.012) {
  const thick = { lift, depth: 0.02, bevel: 0.003, detail: 0.06 };
  const [a, b] = [tailAt(high), tailAt(low)];
  return withTwin([topPanel([[body.half(a), a], [body.half(b), b], [from, b], [from, a]], thick), strip(body, a, b, { lift }), wrap(body.side, [...body.rim(a, b, 2), [2.36, low], [2.36, high]], thick)]);
}
const inner = (low, high, from, to, lift) => withTwin([topPanel(rect(from, to, tailAt(high), tailAt(low)), { lift, depth: 0.012, bevel: 0.002 })]);
const buildRed = () => [...wrapped(0.918, 0.932, 0.655), ...wrapped(0.885, 0.899, 0.655)];
const buildAmber = () => [
  ...wrapped(0.828, 0.858, 0.76), ...withTwin([attach(body.side, -2.17, 0.655, box(0.135, 0.026, 0.02, 0.006)), attach(body.side, 2.38, 0.735, box(0.1, 0.024, 0.02, 0.006))]),
];
const buildWhite = () => inner(0.828, 0.858, 0.655, 0.755, 0.013);

/** 지붕 앞쪽 감지기의 눈과 거울의 빛 */
const sensor = (z, x, g) => attach(body.top, -0.02 + z, topAt(-0.16) + x, g);
const buildSignals = () => [-0.1, -0.065, -0.03].map((z) => sensor(z, 0, finish(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 16), 0.3).translate(0, -0.034, 0.034)));

/** 안테나, 지붕 선반 */
function buildRack() {
  const roof = (x) => body.top(0, topAt(x)).y;
  const loop = (z, from, to, y) => { const h = (x) => roof(x) + y; const pts = [[from, h(from), -z], [from, h(from), z], [to, h(to), z], [to, h(to), -z]]; return hose([[(from + to) / 2, h((from + to) / 2), -z], ...pts, [(from + to) / 2, h((from + to) / 2), -z]], 0.018, { bend: 0.09, sides: 10 }); };
  const bars = range(8).map((i) => { const x = 0.42 + i * 0.155; return boxAt(x, roof(x) + 0.055, 0, i % 3 ? 0.022 : 0.05, 0.016, 0.84, 0.006); });
  const posts = withTwin([0.45, 0.95, 1.45].flatMap((x) => [boxAt(x, roof(x) + 0.09, 0.43, 0.05, 0.08, 0.03, 0.006), boxAt(x, roof(x) + 0.025, 0.4, 0.06, 0.06, 0.04, 0.008)]));
  return [loop(0.43, 0.3, 1.62, 0.055), loop(0.43, 0.4, 1.6, 0.128), ...bars, ...posts];
}
const buildAntennas = () => withTwin([
  hose([[2.13, 0.99, 0.815], [2.14, 1.06, 0.815], [2.19, 1.42, 0.815]], 0.0042, { sides: 6 }), finish(new THREE.CylinderGeometry(0.011, 0.018, 0.05, 14), 0.3).translate(2.13, 1.02, 0.815),
]);

/** 옆으로 누운 알약 모양의 거울 */
const buildMirrors = () => withTwin([
  finish(new RoundedBoxGeometry(0.12, 0.062, 0.2, 4, 0.03).rotateZ(-0.12).translate(-0.66, 1.055, 0.955), 0.6),
  hose([[-0.7, 1.0, 0.82], [-0.67, 1.03, 0.9]], 0.018, { sides: 10 }),
]);
const buildMirrorLamps = () => withTwin([boxAt(-0.722, 1.055, 0.985, 0.012, 0.012, 0.06, 0.003)]);

export const atWheels = (make) => WHEELS.flatMap((x) => withTwin(make().map((g) => g.translate(x, AXLE, TRACK))));
const spin = (count, make, start = 0) => range(count).map((i) => make(i).rotateZ(start + (i / count) * 2 * Math.PI));
const buildTires = () => atWheels(() => {
  const [r, w] = [AXLE, 0.245];
  const groove = [0.05, 0.1, 0.145, 0.195].flatMap((d) => [[r, -d + 0.006], [r - 0.01, -d + 0.003], [r - 0.01, -d - 0.003], [r, -d - 0.006]]);
  const shell = disc([[0.232, -0.025], [0.238, -0.002], [0.255, 0.006], [0.302, 0.007], [0.318, -0.002], [0.331, -0.022], [r, -0.04], ...groove, [r, -w + 0.035], [0.32, -w + 0.012], [0.232, -w]].toReversed(), 72);
  return [shell, ...spin(44, () => new THREE.BoxGeometry(0.012, 0.01, 0.024).translate(0.321, 0, -0.013))].map((g) => finish(g, 0.3));
});

/** 살이 둘씩 짝지은 은빛 휠. 바깥 테에 네모 구멍이 돌아간다 */
export const spokedWheels = () => [
  ['wheels', 'spoke', atWheels(() => {
    const rim = disc([[0.21, -0.03], [0.214, -0.004], [0.222, 0.006], [0.236, 0.007], [0.242, 0.0], [0.242, -0.03]].toReversed(), 72);
    const ring = disc([[0.158, -0.06], [0.158, -0.03], [0.164, -0.022], [0.178, -0.022], [0.182, -0.03], [0.182, -0.06]].toReversed(), 64);
    const hub = disc([[0, 0.004], [0.026, 0.004], [0.034, -0.003], [0.038, -0.018], [0.058, -0.024], [0.064, -0.04], [0.064, -0.07]].toReversed(), 40);
    const spoke = (side) => () => new THREE.BoxGeometry(0.118, 0.0115, 0.034).rotateY(0.1).rotateZ(side * 0.045).translate(0.11, side * 0.0125, -0.04);
    const bridge = () => new THREE.BoxGeometry(0.05, 0.016, 0.03).translate(0.196, 0, -0.022);
    return [rim, ring, hub, ...spin(10, spoke(1)), ...spin(10, spoke(-1)), ...spin(16, bridge)].map((g) => finish(g, 0.4));
  })],
  ['wheel-nuts', 'spoke', atWheels(() => spin(5, () => finish(new THREE.CylinderGeometry(0.0125, 0.0155, 0.036, 6).rotateX(Math.PI / 2), 0.3).translate(0.092, 0, -0.04), 0.31))],
  ['wheel-back', 'black', atWheels(() => [finish(disc([[0, -0.075], [0.238, -0.075]].toReversed(), 40), 0.4)])],
];

/** 앞자리 둘, 계기판과 운전대, 뒤의 짐칸 */
function buildCabin() {
  const soft = (w, h, d, radius, lean, x, y, z) => finish(new RoundedBoxGeometry(w, h, d, 3, radius).rotateZ(lean).translate(x, y, z), 0.5);
  const seat = (z) => [soft(0.54, 0.17, 0.54, 0.06, 0.06, 0.05, 0.66, z), soft(0.17, 0.52, 0.52, 0.07, -0.26, 0.38, 0.9, z), soft(0.12, 0.17, 0.32, 0.05, -0.2, 0.46, 1.17, z)];
  const wheel = finish(new THREE.TorusGeometry(0.18, 0.017, 12, 44).rotateY(Math.PI / 2).rotateZ(-0.42).translate(-0.36, 0.99, 0.37), 0.3);
  return {
    seat: [...seat(0.37), ...seat(-0.37), ...withTwin([boxAt(-0.1, 0.86, 0.79, 1.1, 0.22, 0.05, 0.02)])],
    cloth: [
      boxAt(-0.68, 0.86, 0, 0.4, 0.24, 1.5, 0.06), boxAt(-0.6, 0.98, 0.37, 0.22, 0.09, 0.44, 0.03), boxAt(0, 0.62, 0, 0.9, 0.2, 0.16, 0.04), boxAt(0.9, 0.8, 0, 0.5, 0.34, 1.4, 0.04), boxAt(1.7, 0.95, 0, 1.2, 0.06, 1.4, 0.02),
      wheel, boxAt(-0.37, 0.98, 0.37, 0.04, 0.05, 0.33, 0.012), hose([[-0.6, 0.9, 0.37], [-0.37, 0.985, 0.37]], 0.028), attach(body.top, 0, topAt(-0.22), box(0.24, 0.07, 0.03, 0.01).translate(0, 0, -0.07)),
    ],
  };
}

const LICENSE = [2.65, 0.415];
export const sticker = (surface, name, u, v, w, h, lift, turn = 0) => attach(surface, u, v, decalPlane(SHEET, name, w, h).translate(0, 0, lift), turn).toNonIndexed();
/** 양쪽 옆면에 붙이되 오른쪽에서도 글자가 뒤집히지 않는다 */
export const bothSides = (hull, name, x, y, w, h, lift) => [sticker(hull.side, name, x, y, w, h, lift), sticker(hull.right, name, -x, y, w, h, lift)];
const facingDecal = (name, w, h, x, y, z) => decalPlane(SHEET, name, w, h).rotateY(-Math.PI / 2).translate(x, y, z).toNonIndexed();
const buildDecals = () => [
  facingDecal('thorton', 0.42, 0.051, GRILLE_X - 0.0025, 0.716, -0.43), facingDecal('notice', 0.05, 0.023, GRILLE_X - 0.0095, 0.67, 0.385),
  facingDecal('display', 0.12, 0.024, GADGET[0] - 0.0415, GADGET[1] + 0.094, GADGET[2] + 0.01), facingDecal('xs', 0.075, 0.045, GADGET[0] - 0.0315, GADGET[1] + 0.055, GADGET[2] - 0.06),
  sticker(skirt.top, 'triangle', 0.3, valanceAt(0.41), 0.04, 0.037, 0.003),
  // 뒷면의 이름, 표시, 번호판
  sticker(body.top, 'emblem', 0, tailAt(0.9), 0.082, 0.082, 0.0275, Math.PI), sticker(body.top, 'thorton', 0, tailAt(0.835), 0.6, 0.073, 0.0275, Math.PI), sticker(body.top, 'display', 0.53, tailAt(0.925), 0.12, 0.024, 0.0275, Math.PI),
  decalPlane(SHEET, 'plate', 0.32, 0.168).rotateY(Math.PI / 2).translate(LICENSE[0] + 0.0265, LICENSE[1], 0).toNonIndexed(),
  sticker(body.top, 'tag', -0.33, topAt(0.5), 0.1, 0.075, 0.016, Math.PI / 2),
  attach(body.top, 0, topAt(0.3), decalPlane(SHEET, 'roof', 0.98, 0.7, 6).rotateZ(Math.PI).translate(0, 0, 0.006)).toNonIndexed(),
  sticker(body.side, 'ring', -1.075, 0.775, 0.1, 0.1, 0.0035), ...bothSides(body, 'corner', -2.255, 0.745, 0.05, 0.05, 0.003),
  ...bothSides(skirt, 'thorton-dark', -1.005, 0.3, 0.19, 0.023, 0.003), ...bothSides(skirt, 'arrow', 0.77, 0.395, 0.07, 0.026, 0.008), ...bothSides(skirt, 'tag', 1.03, 0.3, 0.05, 0.036, 0.003),
  decalPlane(SHEET, 'meter', 0.24, 0.108).rotateY(Math.PI / 2).rotateZ(0.3).translate(-0.475, 1.0, 0.37).toNonIndexed(),
];

/** 타이어 옆면의 흰 글자. 양쪽 모두 바깥에서 바로 읽힌다 */
export function tireLetters() {
  const ring = () => {
    const g = new THREE.RingGeometry(0.258, 0.3, 48, 1, Math.PI * 0.62, Math.PI * 0.62);
    const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
    const [left, top, w, h] = SHEET.tire;
    for (let i = 0; i < p.count; i += 1) {
      const [x, y] = [p.getX(i), p.getY(i)];
      const angle = (Math.atan2(y, x) + 2 * Math.PI) % (2 * Math.PI);
      uv.setXY(i, (left + (1 - (angle - Math.PI * 0.62) / (Math.PI * 0.62)) * w) / SHEET.size, (top + (1 - (Math.hypot(x, y) - 0.258) / 0.042) * h) / SHEET.size);
    }
    return g.toNonIndexed();
  };
  return WHEELS.flatMap((x) => [ring().translate(x, AXLE, TRACK + 0.0085), ring().rotateY(Math.PI).translate(x, AXLE, -TRACK - 0.0085)]);
}

/** 앞 범퍼 밑에 매단 번호판 */
export const FRONT_PLATE = {
  trim: () => [boxAt(-2.37, 0.335, 0.47, 0.012, 0.15, 0.29, 0.004), boxAt(-2.33, 0.4, 0.47, 0.08, 0.03, 0.16, 0.006)],
  decal: () => facingDecal('plate', 0.28, 0.147, -2.3775, 0.335, 0.47),
};

/**
 * 콜비 한 대의 부품
 * @param {{ wheels?: typeof spokedWheels, extra?: () => [string, string, THREE.BufferGeometry[]][], decals?: () => THREE.BufferGeometry[], dust?: { strength: number, tint: number[] } }} [look]
 *   wheels 는 휠, extra 는 더할 부품 [이름, 표면, 도형들], decals 는 더할 딱지, dust 는 아래쪽에 앉은 흙먼지
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildColbyParts({ wheels = spokedWheels, extra = () => [], decals = tireLetters, dust = { strength: 0.4, tint: [1.3, 1.1, 0.85] } } = {}) {
  const [nose, gadget, cabin] = [buildNose(), buildGadget(), buildCabin()];
  const parts = [
    ['body', 'body', buildFenders()], ['doors', 'door', buildDoors()], ['hood', 'hood', buildHood()], ['pillars', 'pillar', buildPillars()], ['roof', 'roof', buildRoof()], ['mirrors', 'body', buildMirrors()],
    ['nose', 'nose', nose.nose], ['ledge', 'ledge', nose.ledge], ['skirt', 'skirt', buildSkirt(nose.middle)], ['trim', 'trim', [...buildTrim(nose.grille, gadget.trim), ...FRONT_PLATE.trim(), boxAt(...LICENSE, 0, 0.05, 0.19, 0.35, 0.01)]],
    ['black', 'black', buildBlack()], ['frames', 'trim', buildFrames()], ['chrome', 'chrome', [...buildChrome(), ...gadget.chrome]], ['rack', 'rack', [...buildRack(), ...buildAntennas()]],
    ['tires', 'tire', buildTires()], ...wheels(), ['seats', 'seat', cabin.seat], ['cabin', 'cloth', cabin.cloth],
    ['headlight', 'beam', buildBeams()], ['running-light', 'yellow', [...buildRunning(), ...gadget.yellow]], ['markers', 'amber', buildAmber()], ['taillights', 'red', [...buildRed(), ...buildMirrorLamps()]], ['reverse', 'white', buildWhite()], ['signals', 'signal', buildSignals()], ...extra(),
  ].map(([name, surface, list]) => ({ name, geometry: mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.03, distance: 0.32, strength: 1.25 });
  for (const { name, geometry } of parts) {
    if (['body', 'doors'].includes(name)) soil(geometry, { from: 0.8, to: 0.5, ...dust });
    if (name === 'skirt') soil(geometry, { from: 0.6, to: 0.2, ...dust });
  }
  // 유리와 덧붙인 그림, 구멍은 틈새 그림자를 만들지 않는다
  const holes = [finish(new THREE.CircleGeometry(0.026, 24).rotateY(Math.PI / 2).translate(2.594, 0.255, 0.38), 1), sensor(0.105, 0, finish(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 28), 0.3).translate(0, -0.034, 0.018))];
  for (const [name, surface, list] of [['holes', 'void', holes], ['glass', 'glass', buildGlass()], ['decals', 'decal', [...buildDecals(), FRONT_PLATE.decal(), ...decals()]]]) {
    parts.push({ name, geometry: mergeGeometries(list), material: { surface } });
  }
  return parts;
}

/** 이 파일을 직접 실행했을 때만 models 폴더에 쓴다. 다른 콜비도 이 함수를 쓴다 */
export async function runColby(moduleUrl, id, buildTextures, look) {
  if (!process.argv[1] || moduleUrl !== pathToFileURL(process.argv[1]).href) return;
  const output = resolve(dirname(fileURLToPath(import.meta.url)), `../models/${id}.glb`);
  const { decal, ...surfaces } = await buildTextures();
  await writeModel(output, id, buildColbyParts(look), surfaces, decal);
  const { size } = await stat(output);
  console.log(`models/${id}.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}

await runColby(import.meta.url, 'colby', buildColbyTextures);
