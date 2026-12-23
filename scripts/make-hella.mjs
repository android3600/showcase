// 아처 헬라 EC-D i360 모델 만들기: 네 사람이 타는 긴 세단을 models/hella.glb 로 내보낸다
// 사용자가 고른 문서의 그림과 게임 화면을 보고 비율을 잡았고, 오른쪽 면 일부와 실내, 바닥은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:hella 로 다시 뽑는다. 칠과 휠이 다른 헬라도 여기 부품을 쓴다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { attach, createHull, disc, hinge, hose, mirror, soil, withTwin, wrap } from './car-tools.mjs';
import { ARCH, AXLE, buildHellaTextures, LIVERY_UV, SHEET, WHEELS } from './hella-textures.mjs';
import { decalPlane, finish, shade, writeModel } from './model-tools.mjs';
import { smooth } from './texture-tools.mjs';

// 길이는 미터. 앞이 -X, 위가 +Y, 운전석 쪽(왼쪽)이 +Z 이고 바닥은 y = 0 이다
const DETAIL = 0.06;
export { AXLE, WHEELS };
export const TRACK = 0.9; // 바퀴 바깥 면까지의 거리

/** 앞뒤 모서리가 비스듬히 꺾이는 정도. out 만큼 바깥에서 꺾인다 */
const corners = (x, out) => 0.85 * hinge(-2.24 - out - x, 0.04) + 0.8 * hinge(x - 2.27 - out, 0.04) + 0.011 * x ** 2;
/** 칠한 몸의 좌우 폭 절반: 허리 위로 창이 안쪽으로 눕는다 */
const bodyWidth = (x, y) => 0.935 - 0.12 * hinge(y - 0.74, 0.08) - 0.46 * hinge(y - 0.99, 0.05) - 0.03 * hinge(0.66 - y, 0.02) - corners(x, 0);
/** 범퍼와 문턱의 좌우 폭 절반 */
const skirtWidth = (x, y) => 0.955 - 0.35 * hinge(0.3 - y, 0.04) - 0.5 * hinge(y - 0.6, 0.02) - corners(x, 0.12);

/** 앞면과 뒷면은 위에서 볼 때 활처럼 휘어 있다 */
const crown = (x) => 0.022 + 0.04 * smooth(-x, 2.2, 2.45) + 0.045 * smooth(x, 2.3, 2.45);

export const body = createHull([[-2.52, 0.62], [-2.5, 0.775, 0.03], [-2.375, 0.865, 0.03], [-2.22, 0.885, 0.05], [-1.24, 1.01, 0.05], [-0.5, 1.425, 0.1],
  [0.97, 1.42, 0.16], [1.6, 1.12, 0.12], [2.36, 0.95, 0.06], [2.46, 0.79, 0.03], [2.49, 0.62]], bodyWidth, 0.045, crown);
export const skirt = createHull([[-2.2, 0.2], [-2.57, 0.215, 0.02], [-2.64, 0.31, 0.02], [-2.67, 0.43, 0.01], [-2.67, 0.545, 0.015], [-2.53, 0.645, 0.02], [-2.35, 0.66],
  [2.33, 0.67], [2.55, 0.655, 0.02], [2.62, 0.57, 0.02], [2.61, 0.41, 0.03], [2.47, 0.25, 0.04], [2.2, 0.22]], skirtWidth, 0.008, crown);

export const box = (w, h, d, radius = 0.01) => finish(new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2.1, h / 2.1, d / 2.1)), 0.6);
export const boxAt = (x, y, z, w, h, d, radius) => box(w, h, d, radius).translate(x, y, z);

/** 밖에서 거의 보이지 않는 바닥과 속은 잘게 나누지 않는다 */
const slab = (x, y, z, w, h, d) => new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z);

/** 윗면에서 좌우로 뻗은 네모 판. 옆은 모서리까지 꽉 채운다. inset 은 양옆에서 뺀 길이 */
export function across(hull, from, to, inset = 0, rows = 14) {
  const line = Array.from({ length: rows + 1 }, (_, i) => THREE.MathUtils.lerp(from, to, i / rows));
  return [...line.map((s) => [hull.half(s) - inset, s]), ...line.toReversed().map((s) => [inset - hull.half(s), s])];
}
export const strip = (hull, from, to, options) =>
  wrap(hull.edge, [[0, from], [hull.edgeLength, from], [hull.edgeLength, to], [0, to]], { bevel: 0, depth: 0.012, detail: DETAIL, ...options });
/** 네모 윤곽 */
export const rect = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]];

/** 옆면에서 높이나 앞뒤 자리에 해당하는 윗면 길이를 찾는다 */
export function find(hull, from, to, value, axis) {
  let [low, high] = [hull.at(from), hull.at(to)];
  const up = hull.point(high)[axis] > hull.point(low)[axis];
  for (let i = 0; i < 40; i += 1) {
    const middle = (low + high) / 2;
    if (hull.point(middle)[axis] > value === up) high = middle; else low = middle;
  }
  return low;
}
export const noseAt = (y) => find(body, 0, 2, y, 'y');
export const tailAt = (y) => find(body, 8, 10, y, 'y');
export const topAt = (x) => find(body, 2, 8, x, 'x');
export const bumperAt = (y) => find(skirt, 2, 5, y, 'y');
const rearBumperAt = (y) => find(skirt, 8, 11, y, 'y');

/** 바퀴 자리의 둥근 윤곽. 앞쪽 높이에서 뒤쪽 높이까지 */
function archLine(x, frontY, rearY, radius = ARCH, count = 28) {
  const angle = (y) => Math.asin((y - AXLE) / radius);
  const [from, to] = [Math.PI - angle(frontY), angle(rearY)];
  return Array.from({ length: count + 1 }, (_, i) => {
    const a = THREE.MathUtils.lerp(from, to, i / count);
    return [x + radius * Math.cos(a), AXLE + radius * Math.sin(a)];
  });
}
const [FRONT, REAR] = WHEELS;

/** 앞 등과 뒤 등이 옆으로 돌아 들어온 자리의 경계 */
const LAMP_EDGE = [[-2.29, 0.855], [-2.285, 0.74], [-2.35, 0.672]];
const HOOD = [topAt(-2.235), topAt(-1.43)];
export const COWL = topAt(-1.2);

export const DOOR_WINDOW = [[-0.985, 1.03], [0.09, 1.03], [0.055, 1.32], [-0.5, 1.32]];
const REAR_WINDOW = [[0.26, 1.03], [0.86, 1.03], [0.985, 1.115], [0.865, 1.32], [0.225, 1.32]];
const QUARTER = [[1.005, 1.312], [1.265, 1.185], [1.145, 1.1]];

/** 앞바퀴 위의 칠한 옆면 */
const FENDER = [...body.rim(topAt(-2.29), topAt(-1.25), 24), [-1.14, 0.98], [-1.132, 0.465], ...archLine(FRONT, 0.5, 0.465).toReversed(),
  [-2.13, 0.505], [-2.345, 0.668], ...LAMP_EDGE.slice(0, 2).toReversed()];
/** 앞 유리 기둥과 지붕 옆 */
const PILLAR = [...body.rim(topAt(-1.25), topAt(0.98), 70), [0.93, 1.354], [-0.505, 1.354], [-1.14, 0.98]];
/** 뒷바퀴 위의 칠한 옆면. 뒤쪽 창과 기둥을 품는다 */
const QUARTER_PANEL = [...body.rim(topAt(0.98), tailAt(0.805), 50), [2.34, 0.775], [2.365, 0.69], [2.2, 0.49], ...archLine(REAR, 0.465, 0.49).toReversed(),
  [1.218, 0.465], [1.215, 0.83], [1.18, 0.95], [0.94, 1.354]];
const FRONT_DOOR = [[-1.122, 0.465], [0.16, 0.465], [0.155, 1.346], [-0.5, 1.346], [-1.122, 0.976]];
const BACK_DOOR = [[0.17, 0.465], [1.208, 0.465], [1.205, 0.83], [1.17, 0.95], [0.93, 1.346], [0.165, 1.346]];

/** 아래쪽 잿빛 판: 앞 범퍼 옆, 문턱, 뒤 범퍼 옆 */
const BUMPER_SIDE = [...skirt.rim(0, skirt.at(6), 40), [-2.335, 0.652], [-2.13, 0.49], ...lowerArc(FRONT, -1, 0.49, 0.212)];
const TAIL_SIDE = [...skirt.rim(skirt.at(7), skirt.at(12), 40), ...lowerArc(REAR, 1, 0.212, 0.475), [2.205, 0.475], [2.36, 0.665]];
const SILL = [[-1.137, 0.452], [-1.126, 0.335], [-1.06, 0.288], [1.03, 0.288], [1.145, 0.452], ...lowerArc(REAR, -1, 0.452, 0.175), ...lowerArc(FRONT, 1, 0.175, 0.452)];

/** 바퀴 자리의 아래쪽 옆선. side 가 -1 이면 바퀴 앞, 1 이면 바퀴 뒤 */
function lowerArc(x, side, from, to, count = 8) {
  return Array.from({ length: count + 1 }, (_, i) => {
    const y = THREE.MathUtils.lerp(from, to, i / count);
    return [x + side * Math.sqrt(ARCH ** 2 - (y - AXLE) ** 2), y];
  });
}

const sidePanel = (outline, options) => wrap(body.side, outline, { detail: DETAIL, tile: 1.6, back: true, ...options });
/** 접힌 선: 옆면을 가로지르는 얇은 줄 */
const crease = (from, to, surface = body.side, y = 0.675, h = 0.012, lift = 0.006) => wrap(surface, rect(from, to, y - h / 2, y + h / 2), { depth: 0.012, lift, bevel: 0.003, detail: 0.12 });

/** vent 는 왼쪽 뒤 옆면에만 뚫는 구멍. stripped 면 주유구 테를 뺀다 */
function buildFenders({ vent, stripped, trunkWell }) {
  // 바퀴 자리 가장자리의 얇은 턱
  const lip = (x, a, b) => wrap(body.side, [...archLine(x, a, b), ...archLine(x, a, b, ARCH + 0.022).toReversed()], { depth: 0.05, lift: 0.007, bevel: 0.004, detail: DETAIL });
  const fuel = [[-0.16, -0.03], [-0.12, -0.055], [0.12, -0.055], [0.16, -0.03], [0.16, 0.02], [0.12, 0.05], [-0.12, 0.05], [-0.16, 0.02]];
  const ring = (k) => fuel.map(([a, b]) => [1.575 + a * k, 0.985 + b * k]);
  const sides = withTwin([
    sidePanel(FENDER), sidePanel(QUARTER_PANEL, { holes: [QUARTER] }),
    lip(FRONT, 0.5, 0.465), lip(REAR, 0.465, 0.49),
    crease(-2.24, -2.03), crease(-1.32, -1.145), crease(1.232, 1.33), crease(2.0, 2.3),
    strip(body, topAt(0.98), tailAt(0.8), { tile: 1.6 }), strip(body, topAt(-2.29), topAt(-1.25), { tile: 1.6 }),
    ...(stripped ? [] : [wrap(body.side, ring(1), { holes: [ring(0.93)], depth: 0.012, lift: 0.004, bevel: 0.002 })]),
  ]);
  if (vent) sides[2] = sidePanel(QUARTER_PANEL, { holes: [QUARTER, vent] });
  return [
    ...sides,
    // 뒤 유리와 트렁크 사이, 트렁크 덮개, 뒷면 윗부분
    wrap(body.top, across(body, topAt(1.63), topAt(1.7)), { detail: DETAIL, tile: 1.6 }),
    ...buildTrunk(trunkWell),
  ];
}

/** 트렁크 덮개. sunken 이면 가운데가 움푹하다. 양옆은 옆면과 이어진 판이다 */
function buildTrunk(sunken) {
  const [from, to] = [topAt(1.71), tailAt(0.8)];
  const well = [topAt(1.8), topAt(2.26)];
  const hole = [[-0.5, well[0]], [0.5, well[0]], [0.44, well[1]], [-0.44, well[1]]];
  const lane = (side) => [[side * 0.665, from], ...[0, 0.25, 0.5, 0.75, 1].map((t) => { const s = THREE.MathUtils.lerp(from, to, t); return [side * body.half(s), s]; }), [side * 0.58, to]];
  return [
    wrap(body.top, [[-0.655, from], [0.655, from], [0.57, to], [-0.57, to]], { holes: sunken ? [hole] : [], detail: DETAIL, tile: 1.6 }),
    ...(sunken ? [wrap(body.top, hole.map(([z, s], i) => [z * 0.985, s + (i < 2 ? 0.006 : -0.006)]), { lift: -0.012, depth: 0.02, detail: DETAIL, tile: 1.6 })] : []),
    wrap(body.top, lane(1), { detail: DETAIL, tile: 1.6 }), wrap(body.top, lane(-1), { detail: DETAIL, tile: 1.6 }),
  ];
}

/** 앞 덮개: 가운데가 살짝 솟고 양옆에 접힌 선이 있다 */
function buildHood() {
  const [from, to] = HOOD;
  return [
    wrap(body.top, across(body, from, to), { detail: DETAIL, tile: 1.6 }),
    wrap(body.top, [[-0.4, from + 0.012], [0.4, from + 0.012], [0.5, to - 0.03], [-0.5, to - 0.03]], { lift: 0.012, bevel: 0.008, detail: DETAIL, tile: 1.6 }),
  ];
}

function buildRoof() {
  return [
    ...withTwin([sidePanel(PILLAR), strip(body, topAt(-1.25), topAt(0.98), { tile: 1.6 })]),
    wrap(body.top, across(body, topAt(-0.56), topAt(1.0)), { detail: DETAIL, tile: 1.6, back: true }),
  ];
}

const buildDoors = (outline, hole, creases) => withTwin([sidePanel(outline, { holes: [hole] }), crease(...creases)]);

/** 문 아래의 긴 몰딩, 범퍼, 문턱 */
function buildSkirt({ stripped }) {
  const panel = (outline, bevel) => wrap(skirt.side, outline, { depth: 0.045, bevel, detail: DETAIL, back: true });
  const [front, rear] = [skirt.at(6), skirt.at(7)];
  return [
    ...withTwin([
      panel(BUMPER_SIDE, 0), ...(stripped ? [] : [panel(TAIL_SIDE, 0)]), panel(SILL),
      wrap(skirt.side, [[-1.115, 0.335], [-1.055, 0.3], [0.16, 0.3], [0.16, 0.455], [-1.122, 0.455]], { depth: 0.03, lift: -0.004, detail: DETAIL }),
      wrap(skirt.side, [[0.17, 0.3], [1.022, 0.3], [1.13, 0.455], [0.17, 0.455]], { depth: 0.03, lift: -0.004, detail: DETAIL }),
      strip(skirt, 0, front), ...(stripped ? [] : [strip(skirt, rear, skirt.at(12))]),
      // 앞 범퍼 모서리의 세로 골
      ...[0, 1, 2, 3].map((i) => wrap(skirt.top, rect(0.43 + i * 0.028, 0.445 + i * 0.028, bumperAt(0.47), bumperAt(0.6)), { depth: 0.02, lift: 0.008, bevel: 0.004, detail: 0.12 })),
    ]),
    wrap(skirt.top, across(skirt, 0, front + 0.1), { bevel: 0, detail: DETAIL }),
    // 뒤 범퍼와 그 가운데의 도톰한 판
    ...(stripped ? [] : [wrap(skirt.top, across(skirt, rear - 0.1, skirt.at(12)), { bevel: 0, detail: DETAIL }), wrap(skirt.top, [[-0.4, rearBumperAt(0.62)], [0.4, rearBumperAt(0.62)], [0.5, rearBumperAt(0.46)], [-0.5, rearBumperAt(0.46)]], { lift: 0.014, depth: 0.03, bevel: 0.01, detail: DETAIL })]),
  ];
}

/** 범퍼를 한 바퀴 도는 밝은 줄과 몰딩의 줄 */
function buildLines({ stripped }) {
  const [a, b] = [bumperAt(0.418), bumperAt(0.442)];
  const [c, d] = [rearBumperAt(0.448), rearBumperAt(0.42)];
  const thin = { depth: 0.012, lift: 0.008, bevel: 0.003, detail: DETAIL };
  return [
    ...withTwin([
      strip(skirt, a, b, { lift: 0.008 }), ...(stripped ? [] : [strip(skirt, c, d, { lift: 0.008 })]),
      wrap(skirt.side, [...skirt.rim(a, b, 2), [-2.12, 0.442], [-2.1, 0.418]], thin), ...(stripped ? [] : [wrap(skirt.side, [...skirt.rim(c, d, 2), [2.09, 0.42], [2.09, 0.448]], thin)]),
      crease(-1.09, 0.15, skirt.side, 0.378, 0.022, 0.004), crease(0.18, 1.06, skirt.side, 0.378, 0.022, 0.004),
    ]),
    wrap(skirt.top, across(skirt, a, b, 0, 2), thin),
    ...(stripped ? [] : [wrap(skirt.top, across(skirt, c, d, 0, 2), thin), attach(body.top, 0.43, noseAt(0.712), emblem(0.065).translate(0, 0, 0.016))]),
  ];
}

/** 아처의 세모 표시 */
function emblem(size) {
  const shape = new THREE.Shape([[0, 0.5], [0.55, -0.45], [0.2, -0.45], [-0.03, 0.08], [-0.2, -0.24], [0.06, -0.24], [0.06, -0.45], [-0.55, -0.45]].map(([a, b]) => new THREE.Vector2(a * size, b * size)));
  return finish(new THREE.ExtrudeGeometry(shape, { depth: size * 0.12, bevelEnabled: false }), 0.4);
}

/** 앞면: 가운데 은빛 판과 세로 골. 왼쪽 등은 높이, 오른쪽 등은 낮게 달려 있다 */
const LID = [noseAt(0.795), topAt(-2.305)];
function buildFace() {
  const [low, high] = [noseAt(0.65), LID[1]];
  const [left, right] = [0.3, -0.36];
  return [
    wrap(body.top, [[right, low], [left, low], [left + 0.03, noseAt(0.77)], [left + 0.03, high], [right, high]], { lift: 0.022, depth: 0.05, bevel: 0.008, detail: DETAIL }),
    // 오른쪽 등 위를 덮는 판
    wrap(body.top, [[right - 0.004, LID[0]], [right - 0.004, high], [-0.565, high], [-0.545, LID[0]]], { lift: 0.022, depth: 0.05, bevel: 0.008, detail: DETAIL }),
    ...Array.from({ length: 17 }, (_, i) => { const z = right + 0.045 + i * 0.0355; return wrap(body.top, rect(z, z + 0.018, noseAt(0.662), noseAt(0.752)), { lift: 0.034, depth: 0.02, bevel: 0.004, detail: 0.15 }); }),
  ];
}

/** 앞 등 하나: 어두운 상자 안의 세 칸 */
const lampCells = (from, to, low, high) => [0, 1, 2].map((i) => {
  const step = (to - from) / 3;
  return wrap(body.top, rect(from + i * step + 0.014, from + (i + 1) * step - 0.01, low, high), { lift: 0.006, depth: 0.02, bevel: 0.004, detail: 0.1 });
});
const buildBeams = () => [...lampCells(0.35, 0.56, noseAt(0.8), topAt(-2.36)), ...lampCells(-0.555, -0.385, noseAt(0.695), noseAt(0.755))];

/** 모서리를 감싸는 등. front 는 앞면 쪽 조각, side 는 옆면 쪽 조각 */
export function wrapLamp(front, side, from, to) {
  const thick = { lift: 0.01, depth: 0.035, bevel: 0.004, detail: 0.05 };
  return withTwin([wrap(body.top, front, thick), strip(body, from, to, { lift: 0.01 }), wrap(body.side, side, thick)]);
}
const buildAmber = () => {
  const [low, high] = [noseAt(0.69), topAt(-2.3)];
  const front = [[body.half(low), low], ...[0.5, 1].map((t) => { const s = THREE.MathUtils.lerp(low, high, t); return [body.half(s), s]; }), [body.half(high) - 0.05, high], [0.5, noseAt(0.8)]];
  return [
    ...wrapLamp(front, [...body.rim(low, high, 12), ...LAMP_EDGE], low, high),
    ...withTwin([attach(body.side, -1.29, 0.762, box(0.1, 0.05, 0.022, 0.012))]),
  ];
};
const TAIL = [tailAt(0.785), tailAt(0.66)];
/** 뒤 모서리를 감싸는 등 */
export function buildTailCorners() {
  const [high, low] = TAIL;
  const front = [[body.half(high), high], [body.half(low), low], [0.44, low], [0.46, high]];
  return wrapLamp(front, [...body.rim(high, low, 8), [2.37, 0.69], [2.345, 0.77]], high, low);
}
// 왼쪽은 모서리에만, 오른쪽은 안쪽까지 넓게 켜진다
const buildRed = () => [
  ...buildTailCorners(),
  ...[0, 1, 2].map((i) => slash(0.42 - i * 0.055)),
  wrap(body.top, rect(-0.43, -0.16, tailAt(0.79), tailAt(0.757)), { lift: 0.022, depth: 0.02, bevel: 0.003 }),
  ...withTwin([attach(body.side, 2.17, 0.58, box(0.075, 0.04, 0.02, 0.01))]),
];
/** 뒷면의 비스듬한 등 한 칸 */
export const slash = (z) => wrap(body.top, [[z, tailAt(0.775)], [z - 0.03, tailAt(0.775)], [z - 0.012, tailAt(0.68)], [z + 0.018, tailAt(0.68)]], { lift: 0.016, depth: 0.02, bevel: 0.003, detail: 0.08 });
const buildWhite = () => [3, 4].map((i) => slash(0.42 - i * 0.055));

/** 가로 골이 난 판: 앞 등 밑과 뒷면 가운데 */
function buildRibs() {
  const front = Array.from({ length: 7 }, (_, i) => { const y = 0.655 + i * 0.0165; const reach = 0.5 + 0.02 * Math.min(i, 3); return wrap(body.top, rect(0.345, reach, noseAt(y), noseAt(y + 0.009)), { lift: 0.014, depth: 0.02, bevel: 0.003, detail: 0.1 }); });
  const side = Array.from({ length: 3 }, (_, i) => { const y = 0.655 + i * 0.0165; return strip(body, noseAt(y), noseAt(y + 0.009), { lift: 0.012 }); });
  return [...front, ...withTwin(side)];
}
const buildTailRibs = () => Array.from({ length: 6 }, (_, i) => { const y = 0.785 - i * 0.021; return wrap(body.top, rect(-0.43, i < 5 ? 0.17 : 0.43, tailAt(y), tailAt(y - 0.014)), { lift: 0.012, depth: 0.02, bevel: 0.003, detail: 0.1 }); });

/** 앞 유리 밑의 판, 창틀의 어두운 테, 바닥, 바퀴 집, 앞뒤 안쪽 */
function buildBlack({ hose: cable, mounts, roofGear, stripped }) {
  const seal = (outline) => wrap(body.side, outline, { depth: 0.02, lift: -0.012, bevel: 0.002, detail: 0.1 });
  const wells = WHEELS.map((x) => {
    const shape = new THREE.Shape(archLine(x, 0.2, 0.2, ARCH + 0.05).map(([a, b]) => new THREE.Vector2(a, b)));
    shape.holes = [new THREE.Path(archLine(x, 0.21, 0.21, ARCH + 0.012).map(([a, b]) => new THREE.Vector2(a, b)))];
    return finish(new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false }).translate(0, 0, 0.57), 0.6);
  });
  const slats = [0, 1, 2].map((i) => { const x = 1.225 + i * 0.062; return wrap(body.side, [[x, 1.075], [x + 0.035, 1.07], [x + 0.145, 1.15 - i * 0.012], [x + 0.11, 1.16 - i * 0.012]], { depth: 0.012, lift: 0.004, bevel: 0.002 }); });
  const gills = [0, 1, 2, 3, 4].map((i) => wrap(body.side, [[-1.118, 0.5 + i * 0.032], [-1.03 + (i ? 0 : 0.06), 0.506 + i * 0.032], [-1.03, 0.512 + i * 0.032], [-1.118, 0.514 + i * 0.032]], { depth: 0.012, lift: 0.004, bevel: 0.002 }));
  return [
    ...withTwin([...wells, ...slats, ...gills, ...WHEELS.map((x) => slab(x, 0.5, 0.6, 0.96, 0.6, 0.06)), seal([[-1.135, 0.96], [-1.12, 0.46], [-1.14, 0.46], [-1.15, 0.96]])]),
    // 바닥과 앞뒤 속
    slab(0, 0.34, 0, 2.35, 0.24, 1.66), slab(-1.65, 0.44, 0, 1.6, 0.4, 1.1), slab(1.65, 0.46, 0, 1.5, 0.44, 1.1),
    slab(-1.75, 0.7, 0, 1.05, 0.24, 1.1), slab(1.95, 0.76, 0, 0.75, 0.22, 1.1), slab(-1.18, 0.7, 0, 0.1, 0.44, 1.6),
    ...WHEELS.map((x) => finish(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 16).rotateX(Math.PI / 2).translate(x, AXLE, 0), 0.5)),
    // 앞뒤 등 자리의 어두운 바탕과 앞 덮개 앞의 틈
    wrap(body.top, across(body, noseAt(0.635), topAt(-2.215)), { lift: -0.006, depth: 0.02, detail: DETAIL }),
    wrap(body.top, across(body, tailAt(0.81), tailAt(0.63)), { lift: -0.006, depth: 0.02, detail: DETAIL }),
    ...withTwin([strip(body, noseAt(0.635), topAt(-2.28), { lift: -0.004 }), strip(body, topAt(2.3), tailAt(0.63), { lift: -0.004 }),
      wrap(body.side, [...body.rim(noseAt(0.635), topAt(-2.28), 16), [-2.27, 0.74], [-2.33, 0.64]], { lift: -0.006, depth: 0.02, detail: DETAIL }),
      wrap(body.side, [...body.rim(topAt(2.3), tailAt(0.63), 12), [2.33, 0.65], [2.32, 0.78]], { lift: -0.006, depth: 0.02, detail: DETAIL })]),
    // 앞 범퍼의 가로 홈 넷, 아래 덮개, 상자에서 나온 전선
    ...[0, 1, 2, 3].map((i) => wrap(skirt.top, rect(-0.52 + i * 0.13, -0.42 + i * 0.13, bumperAt(0.485), bumperAt(0.52)), { lift: 0.003, depth: 0.012, bevel: 0.003 })),
    boxAt(-2.3, 0.2, 0, 0.36, 0.08, 1.1, 0.03), ...(stripped ? [] : [boxAt(2.33, 0.23, 0, 0.3, 0.08, 1.2, 0.03)]),
    hose(cable, 0.011, { sides: 10 }),
    // 앞 유리 밑의 와이퍼와 트렁크 위의 가는 골
    ...[[-0.62, -0.06], [0.06, 0.62]].map(([a, b]) => hose([[a, 0.02], [a + 0.05, 0.075], [b, 0.12]].map(([z, d]) => body.top(z, COWL - 0.06 + d).add(new THREE.Vector3(-0.012, 0.02, 0))), 0.008, { bend: 0.03, sides: 8 })),
    ...[0, 1, 2, 3, 4].map((i) => wrap(body.top, rect(-0.36, 0.36, topAt(1.815) + i * 0.022, topAt(1.815) + 0.012 + i * 0.022), { lift: -0.004, depth: 0.012, bevel: 0.003, detail: 0.12 })),
    // 배기관 받침과 지붕 위의 장치
    ...mounts.map(([z, width]) => boxAt(2.45, 0.215, z, 0.2, 0.05, width)), ...roofGear(),
  ];
}

/** 앞 유리 밑의 잿빛 판과 골, 앞 범퍼에 덧단 상자 */
const GADGET = [-2.775, 0.405];
function buildGrey({ gadget: z }) {
  const [x, y] = GADGET;
  const slot = (from) => Array.from({ length: 5 }, (_, i) => wrap(body.top, rect(from, from + 0.42, topAt(-1.39) + i * 0.028, topAt(-1.39) + 0.014 + i * 0.028), { lift: 0.006, depth: 0.012, bevel: 0.003, detail: 0.12 }));
  return [
    wrap(body.top, across(body, topAt(-1.42), COWL + 0.02), { lift: -0.004, detail: DETAIL }), ...slot(0.12), ...slot(-0.54),
    boxAt(x, y, z, 0.13, 0.25, 0.33, 0.03), boxAt(x + 0.08, y - 0.02, z, 0.1, 0.16, 0.26, 0.02),
    ...[0, 1, 2, 3].map((i) => boxAt(x - 0.066, y + 0.085 - i * 0.022, z + 0.045, 0.012, 0.01, 0.12, 0.004)),
    finish(disc([[0, 0.02], [0.03, 0.02], [0.036, 0.034], [0.052, 0.04], [0.06, 0.03], [0.062, -0.02]].toReversed(), 32).rotateY(-Math.PI / 2).translate(x - 0.07, y - 0.055, z + 0.085), 0.3),
  ];
}

/** 창틀과 앞뒤 유리의 테 */
function buildFrames() {
  const edge = (outline, width) => {
    const middle = outline.reduce(([a, b], [x, y]) => [a + x / outline.length, b + y / outline.length], [0, 0]);
    const inner = outline.map(([x, y]) => { const d = Math.hypot(x - middle[0], y - middle[1]); return [x + ((middle[0] - x) / d) * width * 1.5, y + ((middle[1] - y) / d) * width * 1.1]; });
    return wrap(body.side, outline, { holes: [inner], depth: 0.03, lift: 0.006, bevel: 0.004, detail: 0.1, back: true });
  };
  const ring = (from, to, inset, width) => wrap(body.top, across(body, from, to, inset), { holes: [across(body, from + width, to - width, inset + width).toReversed()], depth: 0.03, lift: 0.005, bevel: 0.004, detail: DETAIL, back: true });
  return [...withTwin([edge(DOOR_WINDOW, 0.03), edge(REAR_WINDOW, 0.03), edge(QUARTER, 0.026)]), ring(COWL + 0.03, topAt(-0.57), 0.01, 0.024), ring(topAt(1.01), topAt(1.62), 0.02, 0.026)];
}
function buildGlass() {
  const sheet = { depth: 0.008, bevel: 0.002, lift: -0.012, detail: 0.1 };
  return [
    ...withTwin([DOOR_WINDOW, REAR_WINDOW, QUARTER].map((outline) => wrap(body.side, outline, sheet))),
    wrap(body.top, across(body, COWL + 0.04, topAt(-0.58), 0.02), sheet), wrap(body.top, across(body, topAt(1.02), topAt(1.61), 0.03), sheet),
  ];
}
/** 왼쪽 등을 덮는 투명한 덮개 */
const buildLens = () => [wrap(body.top, rect(0.34, 0.575, noseAt(0.782), topAt(-2.335)), { lift: 0.024, depth: 0.01, bevel: 0.003 })];

/** 손잡이: 우묵한 판과 당기는 막대 */
const buildHandles = () => withTwin([0.0, 1.06].flatMap((x) => [
  attach(body.side, x, 0.86, box(0.18, 0.078, 0.02, 0.012)), attach(body.side, x, 0.868, box(0.166, 0.046, 0.036, 0.008).translate(0, 0, 0.012)),
]));
/** 앞이 뾰족한 쐐기 모양 거울 */
const buildMirrors = () => withTwin([(() => {
  const shape = new THREE.Shape([[-0.16, -0.045], [0.1, -0.06], [0.125, 0.035], [0.09, 0.06], [-0.02, 0.055], [-0.15, 0.0]].map(([a, b]) => new THREE.Vector2(a, b)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.17, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 3 });
  return finish(g.translate(-0.86, 1.07, 0.915), 0.6);
})(), boxAt(-0.86, 1.03, 0.9, 0.12, 0.04, 0.1)]);

export const wheelParts = (make, only = WHEELS, track = TRACK) => only.flatMap((x) => withTwin(make().map((part) => part.translate(x, AXLE, track))));
const WALL = [[0.262, -0.02], [0.272, 0], [0.29, 0.006], [0.316, 0.004], [0.32, -0.001], [0.33, -0.004], [0.345, -0.02]];
const buildTires = () => wheelParts(() => {
  const [r, w] = [AXLE, 0.235];
  const tread = [0.05, 0.095, 0.14, 0.185].flatMap((d) => [[r, -d + 0.006], [r - 0.01, -d + 0.003], [r - 0.01, -d - 0.003], [r, -d - 0.006]]);
  const treadBody = disc([...WALL, [r, -0.042], ...tread, [r, -w + 0.035], [0.335, -w + 0.012], [WALL[0][0], -w]].toReversed(), 64);
  const blocks = Array.from({ length: 40 }, (_, i) => new THREE.BoxGeometry(0.008, 0.012, 0.03).translate(0, 0.336, -0.018).rotateZ((i / 40) * 2 * Math.PI));
  return [treadBody, ...blocks].map((g) => finish(g, 0.3));
});

/** 바람개비처럼 가는 살이 촘촘한 순정 휠. 앞은 청록 덮개, 뒤는 검은 덮개 */
const FINS = 44;
export const finnedWheels = () => [
  ['wheels', 'fin', wheelParts(() => {
    const lip = disc([[0.25, -0.035], [0.252, -0.004], [0.258, 0.004], [0.27, 0.006], [0.274, -0.002], [0.274, -0.03]].toReversed(), 72);
    const fins = Array.from({ length: FINS }, (_, i) => new THREE.BoxGeometry(0.095, 0.0125, 0.024).rotateX(0.35).translate(0.21, 0, -0.022).rotateZ((i / FINS) * 2 * Math.PI));
    return [lip, ...fins].map((g) => finish(g, 0.4));
  })],
  ['wheel-back', 'black', wheelParts(() => [finish(disc([[0, -0.06], [0.268, -0.06]].toReversed(), 40), 0.4)])],
  ['hub-front', 'hub-front', wheelParts(() => {
    const ring = disc([[0.254, -0.02], [0.254, 0.008], [0.26, 0.01], [0.264, 0.008], [0.264, -0.02]].toReversed(), 64);
    const shape = new THREE.Shape().absarc(0, 0, 0.166, 0, 2 * Math.PI);
    for (let i = 0; i < 10; i += 1) {
      const turn = (r, a) => new THREE.Vector2(r * Math.cos((i * Math.PI) / 5 + a), r * Math.sin((i * Math.PI) / 5 + a));
      shape.holes.push(new THREE.Path([turn(0.122, -0.1), turn(0.122, 0.1), turn(0.148, 0.13), turn(0.148, -0.13)]));
    }
    shape.holes.push(new THREE.Path().absarc(0, 0, 0.088, 0, 2 * Math.PI, true));
    const plate = new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: true, bevelSize: 0.004, bevelOffset: -0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 40 }).translate(0, 0, -0.012);
    return [ring, plate, disc([[0, -0.034], [0.06, -0.034], [0.09, -0.008], [0.09, -0.03]].toReversed(), 40)].map((g) => finish(g, 0.4));
  }, [FRONT])],
  ['hub-rear', 'hub-rear', wheelParts(() => [finish(disc([[0, -0.03], [0.07, -0.03], [0.1, -0.006], [0.115, 0.004], [0.15, 0.002], [0.164, -0.01], [0.166, -0.035]].toReversed(), 56), 0.4)], [REAR])],
  ['caps', 'cap', [
    ...wheelParts(() => [finish(disc([[0, 0.004], [0.05, 0.004], [0.058, -0.004], [0.06, -0.035]].toReversed(), 40), 0.4)], [REAR]),
    ...wheelParts(() => [finish(new THREE.CylinderGeometry(0.034, 0.044, 0.036, 6).rotateX(Math.PI / 2).translate(0, 0, -0.016), 0.4)], [FRONT]),
  ]],
];

/** 구멍이 길게 뚫린 강철 휠. 볼트 다섯 개와 둥근 뚜껑이 보인다 */
export const steelWheels = () => [
  ['wheels', 'steel', wheelParts(() => {
    const shape = new THREE.Shape().absarc(0, 0, 0.226, 0, 2 * Math.PI);
    for (let i = 0; i < 5; i += 1) {
      const from = 0.3 + (i * 2 * Math.PI) / 5;
      const slot = new THREE.Path().absarc(0, 0, 0.204, from, from + 0.66, false);
      slot.absarc(0, 0, 0.18, from + 0.66, from, true);
      shape.holes.push(slot);
    }
    shape.holes.push(new THREE.Path().absarc(0, 0, 0.128, 0, 2 * Math.PI, true));
    const face = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelOffset: -0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 40 }).translate(0, 0, -0.052);
    const bowl = disc([[0, -0.05], [0.095, -0.05], [0.108, -0.03], [0.124, -0.03], [0.136, -0.044], [0.136, -0.06]].toReversed(), 56);
    const nuts = Array.from({ length: 5 }, (_, i) => new THREE.CylinderGeometry(0.014, 0.017, 0.026, 6).rotateX(Math.PI / 2).translate(0.074, 0, -0.038).rotateZ(0.5 + (i * 2 * Math.PI) / 5));
    const hub = disc([[0, -0.012], [0.03, -0.012], [0.042, -0.02], [0.046, -0.052]].toReversed(), 32);
    return [face, bowl, hub, ...nuts].map((g) => finish(g, 0.4));
  })],
  ['rims', 'rim', wheelParts(() => [finish(disc([[0.218, -0.05], [0.232, -0.046], [0.246, -0.016], [0.25, 0.002], [0.262, 0.007], [0.273, 0.002], [0.273, -0.03]].toReversed(), 72), 0.4)])],
  ['wheel-back', 'black', wheelParts(() => [finish(disc([[0, -0.08], [0.268, -0.08]].toReversed(), 40), 0.4)])],
];

/** 앞자리 둘과 뒤의 긴 의자, 계기판, 운전대 */
function buildCabin() {
  const soft = (w, h, d, radius, lean, x, y, z) => finish(new RoundedBoxGeometry(w, h, d, 3, radius).rotateZ(lean).translate(x, y, z), 0.5);
  const seat = (z) => [soft(0.52, 0.17, 0.52, 0.06, 0.06, -0.3, 0.6, z), soft(0.16, 0.6, 0.5, 0.06, -0.24, 0.02, 0.89, z), soft(0.1, 0.16, 0.28, 0.045, -0.2, 0.11, 1.22, z)];
  const wheel = new THREE.TorusGeometry(0.18, 0.016, 12, 44).rotateY(Math.PI / 2).rotateZ(-0.42).translate(-0.72, 0.98, 0.37);
  return {
    seat: [...seat(0.37), ...seat(-0.37), soft(0.52, 0.18, 1.36, 0.06, 0.06, 0.78, 0.6, 0), soft(0.16, 0.56, 1.34, 0.06, -0.3, 1.1, 0.86, 0)],
    cloth: [
      boxAt(-1.02, 0.84, 0, 0.42, 0.26, 1.56, 0.06), boxAt(-0.93, 0.97, 0.37, 0.24, 0.1, 0.44, 0.03), boxAt(-0.35, 0.56, 0, 0.9, 0.22, 0.16, 0.04), boxAt(1.38, 0.97, 0, 0.5, 0.06, 1.3, 0.02),
      ...withTwin([boxAt(0, 0.72, 0.845, 2.1, 0.44, 0.05, 0.02)]),
      finish(wheel, 0.3), finish(new RoundedBoxGeometry(0.035, 0.05, 0.33, 2, 0.012).rotateZ(-0.42).translate(-0.725, 0.98, 0.37), 0.3), hose([[-0.95, 0.88, 0.37], [-0.73, 0.975, 0.37]], 0.028),
      attach(body.top, 0, topAt(-0.62), box(0.24, 0.07, 0.03, 0.01).translate(0, 0, -0.07)),
    ],
  };
}

/** 배기관 두 쌍, 번호판 틀, 트렁크와 앞면의 표시 */
const buildChrome = ({ exhausts, plate }) => [
  ...exhausts.map(([z, end, radius]) => hose([[2.3, 0.2, z], [end, 0.195, z]], radius, { sides: 18 })),
  boxAt(2.625, 0.262, plate, 0.014, 0.17, 0.32, 0.006),
  attach(body.top, 0, tailAt(0.86), emblem(0.085).translate(0, 0, 0.002), Math.PI),
  ...wheelParts(() => [emblem(0.03).translate(0, 0, 0.0025)], [FRONT]),
  // 주유구의 둥근 표시
  ...withTwin([attach(body.side, 1.6, 0.985, finish(new THREE.TorusGeometry(0.036, 0.007, 10, 36), 0.3).translate(0, 0, 0.004))]),
];
const buildVoid = ({ exhausts }) => exhausts.map(([z, end, radius, hole]) => finish(new THREE.CircleGeometry(hole, 20).rotateY(Math.PI / 2).translate(end + radius + 0.0015, 0.195, z), 1));

/** 그림을 덧입히는 얇은 막 */
export const film = (surface, outline, options) => wrap(surface, outline, { depth: 0.001, bevel: 0, lift: 0.003, detail: DETAIL, ...options });
/** 막의 자리(x, y, z)로 그림의 위치를 정한다 */
export function coat(g, uvAt) {
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, ...uvAt(p.getX(i), p.getY(i), p.getZ(i)));
  return g;
}

/** 차체 양옆과 앞 덮개에 덧입힌 그림 */
function buildLivery({ vent }) {
  const sides = [
    film(body.side, FENDER), film(body.side, QUARTER_PANEL, { holes: [QUARTER] }), film(body.side, FRONT_DOOR, { holes: [DOOR_WINDOW] }), film(body.side, BACK_DOOR, { holes: [REAR_WINDOW] }),
    film(skirt.side, SILL), film(skirt.side, [[-2.33, 0.62], [-2.13, 0.485], ...lowerArc(FRONT, -1, 0.485, 0.45), [-2.33, 0.45]]),
  ];
  return [
    ...sides.flatMap((g, i) => {
      const other = mirror(g);
      const own = i === 1 && vent ? film(body.side, QUARTER_PANEL, { holes: [QUARTER, vent] }) : g;
      return [coat(own, LIVERY_UV.left), coat(other, LIVERY_UV.right)];
    }),
    coat(film(body.top, across(body, HOOD[0] + 0.004, HOOD[1] - 0.004), { lift: 0.0155 }), LIVERY_UV.hood),
  ];
}

export const sticker = (surface, name, u, v, w, h, lift, turn = 0) => attach(surface, u, v, decalPlane(SHEET, name, w, h).translate(0, 0, lift), turn).toNonIndexed();
function buildDecals({ gadget: z, plate, plateArt, badges, stripped }) {
  const [x, y] = GADGET;
  const onBox = (name, w, h, dy, dz) => decalPlane(SHEET, name, w, h).rotateY(-Math.PI / 2).translate(x - 0.067, y + dy, z + dz).toNonIndexed();
  return [
    ...badges(),
    onBox('bracket', 0.075, 0.11, 0.03, -0.09), onBox('warning', 0.09, 0.027, -0.085, -0.075),
    ...(stripped ? [] : [decalPlane(SHEET, plateArt, 0.305, 0.156).rotateY(Math.PI / 2).translate(2.634, 0.262, plate).toNonIndexed()]),
    decalPlane(SHEET, 'meter', 0.24, 0.12).rotateY(Math.PI / 2).rotateZ(0.3).translate(-0.8, 1.0, 0.37).toNonIndexed(),
  ];
}

/** 차마다 달라질 수 있는 작은 부품의 자리. 여기 적힌 것이 기본 헬라의 값이다 */
const TRIM = {
  gadget: 0.13, // 앞 범퍼에 덧단 상자의 좌우 자리
  hose: [[-2.74, 0.5, -0.1], [-2.79, 0.49, -0.1], [-2.8, 0.43, -0.09], [-2.8, 0.35, -0.05], [-2.79, 0.31, 0.02]], // 그 상자로 가는 전선
  exhausts: [...[-0.28, -0.42].map((z) => [z, 2.56, 0.032, 0.024]), ...[0.6, 0.68].map((z) => [z, 2.53, 0.028, 0.02])], // 배기관 [좌우 자리, 끝, 반지름, 구멍]
  mounts: [[-0.35, 0.3], [0.62, 0.16]], // 배기관 받침 [좌우 자리, 폭]
  plate: 0.33, plateArt: 'plate', // 번호판의 좌우 자리와 그림
  trunkWell: true, // 트렁크 가운데가 움푹한지
  roofGear: () => [
    attach(body.top, 0, topAt(-0.32), box(0.62, 0.3, 0.03, 0.012).translate(0, 0, 0.006)), attach(body.top, 0.24, topAt(-0.4), box(0.2, 0.12, 0.05, 0.016).translate(0, 0, 0.03)),
    attach(body.top, -0.26, topAt(-0.4), box(0.08, 0.12, 0.045, 0.016).translate(0, 0, 0.025)),
  ],
  badges: () => [
    sticker(body.top, 'archer', -0.1, topAt(-2.33), 0.4, 0.034, 0.0235), sticker(body.top, 'hella', -0.46, LID[0] + 0.03, 0.13, 0.03, 0.024), sticker(body.top, 'model', 0.45, tailAt(0.86), 0.12, 0.045, 0.004, Math.PI),
  ],
};

const PAINTED = ['hood', 'roof', 'doors', 'mirrors'];
/**
 * 헬라 한 대의 부품
 * @param {{ wheels?: typeof finnedWheels, paint?: Record<string, string>, dust?: { strength: number, tint: number[] }, trim?: Partial<typeof TRIM>, swap?: Record<string, (list: THREE.BufferGeometry[]) => THREE.BufferGeometry[]>, extra?: () => [string, string, THREE.BufferGeometry[]][], stripped?: boolean, vent?: [number, number][], overlay?: () => THREE.BufferGeometry[] }} [look]
 *   wheels 는 휠, paint 는 hood, roof, doors, mirrors 를 body 와 다르게 칠할 때 쓰는 표면 이름, dust 는 아래쪽에 앉은 흙먼지,
 *   trim 은 작은 부품의 자리, swap 은 부품 이름마다 모양을 바꾸는 함수, extra 는 더할 부품 [이름, 표면, 도형들],
 *   stripped 면 순정 뒤 범퍼, 번호판, 주유구 테를 뺀다. vent 는 왼쪽 뒤 옆면의 구멍, overlay 는 더할 그림 막과 딱지
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildHellaParts({ wheels = finnedWheels, paint = {}, dust = { strength: 0.4, tint: [0.7, 0.6, 0.5] }, trim, swap = {}, extra = () => [], stripped = false, vent, overlay = () => [] } = {}) {
  const place = { ...TRIM, ...trim, stripped, vent };
  const cabin = buildCabin();
  const color = Object.fromEntries(PAINTED.map((name) => [name, paint[name] ?? 'body']));
  const parts = [
    ['body', 'body', buildFenders(place)], ['hood', color.hood, buildHood()], ['roof', color.roof, buildRoof()],
    ['front-doors', color.doors, buildDoors(FRONT_DOOR, DOOR_WINDOW, [-1.0, 0.155])], ['rear-doors', color.doors, buildDoors(BACK_DOOR, REAR_WINDOW, [0.175, 1.205])],
    ['mirrors', color.mirrors, buildMirrors()], ['skirt', 'skirt', [...buildSkirt(place), ...buildGrey(place)]], ['lines', 'line', buildLines(place)],
    ['face', 'face', buildFace()], ['ribs', 'grille', buildRibs()], ['tail-ribs', 'line', buildTailRibs()], ['black', 'black', buildBlack(place)], ['frames', 'frame', buildFrames()],
    ['handles', 'handle', buildHandles()], ['chrome', 'chrome', buildChrome(place)], ['tires', 'tire', buildTires()], ...wheels(),
    ['seats', 'seat', cabin.seat], ['cabin', 'cloth', cabin.cloth],
    ['headlight', 'beam', buildBeams()], ['markers', 'amber', buildAmber()], ['taillights', 'red', buildRed()], ['reverse', 'white', buildWhite()], ...extra(),
  ].map(([name, surface, list]) => [name, surface, (swap[name] ?? ((same) => same))(list)]).filter(([, , list]) => list.length)
    .map(([name, surface, list]) => ({ name, geometry: mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.03, distance: 0.32, strength: 1.25 });
  for (const { name, geometry } of parts) {
    if (['body', 'front-doors', 'rear-doors'].includes(name)) soil(geometry, { from: 0.8, to: 0.4, ...dust });
    if (name === 'skirt') soil(geometry, { from: 0.55, to: 0.2, ...dust });
  }
  // 유리와 덧입힌 그림은 비치므로 틈새 그림자를 만들지 않는다
  for (const [name, surface, list] of [...(place.exhausts.length ? [['exhaust-holes', 'void', buildVoid(place)]] : []), ['glass', 'glass', buildGlass()], ['lens', 'lens', buildLens()], ['livery', 'decal', buildLivery(place)], ['decals', 'decal', [...buildDecals(place), ...overlay()]]]) {
    parts.push({ name, geometry: mergeGeometries(list), material: { surface } });
  }
  return parts;
}

/** 헬라 한 대를 파일로 쓴다. 칠과 휠이 다른 헬라도 이 함수를 쓴다 */
export async function writeHella(outputPath, id, textures, look) {
  const { decal, ...surfaces } = await textures;
  await writeModel(outputPath, id, buildHellaParts(look), surfaces, decal);
}

/** 이 파일을 직접 실행했을 때만 models 폴더에 쓴다 */
export async function runHella(moduleUrl, id, buildTextures, look) {
  if (!process.argv[1] || moduleUrl !== pathToFileURL(process.argv[1]).href) return;
  const output = resolve(dirname(fileURLToPath(import.meta.url)), `../models/${id}.glb`);
  await writeHella(output, id, buildTextures(), look);
  const { size } = await stat(output);
  console.log(`models/${id}.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}

await runHella(import.meta.url, 'hella', buildHellaTextures);
