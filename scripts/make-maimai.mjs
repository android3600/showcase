// 마키가이 마이마이 모델 만들기: 두 사람이 겨우 타는 작은 자동차를 models/maimai.glb 로 내보낸다
// 사용자가 고른 자동차 그림과 게임 화면을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:maimai 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { attach, createHull, disc, hinge, hose, mirror, soil, withTwin, wrap } from './car-tools.mjs';
import { buildMaimaiTextures, SHEET } from './maimai-textures.mjs';
import { decalPlane, finish, shade, writeModel } from './model-tools.mjs';

// 길이는 미터. 앞이 -X, 위가 +Y, 운전석 쪽(왼쪽)이 +Z 이고 바닥은 y = 0 이다
const GAP = 0.005; // 판 사이 틈의 절반
export const DETAIL = 0.05; // 넓은 판을 잘게 나누는 간격

/** 노란 윗몸과 갈색 아랫몸이 만나는 선의 높이. 뒤로 갈수록 낮아진다 */
export const split = (x) => 0.655 - 0.045 * x;

/** 노란 윗몸의 좌우 폭 절반: 창 위로 좁아지고, 앞뒤 모서리가 비스듬히 꺾여 들어간다 */
export const cabWidth = (x, y) =>
  0.725 - 0.27 * hinge(y - 0.95, 0.06) - 0.42 * hinge(-1.04 - x, 0.05) - 0.5 * hinge(x - 1 - 0.25 * (1.2 - y), 0.03) - 0.01 * x ** 2;
/** 갈색 아랫몸의 좌우 폭 절반: 가운데가 가장 넓고 아래로 말려 들어간다 */
export const tubWidth = (x, y) =>
  0.785 - 0.28 * hinge(y - 0.6, 0.03) - 0.3 * hinge(0.5 - y, 0.05) - 0.4 * hinge(-1.18 - x, 0.05) - 0.42 * hinge(x - 1.18, 0.05) - 0.008 * x ** 2;

export const cab = createHull([[-1.462, 0.635], [-1.365, 0.875, 0.045], [-0.99, 1.045, 0.1], [0.08, 1.655, 0.13], [0.86, 1.645, 0.035],
  [1.05, 1.2, 0.09], [1.43, 0.955, 0.035], [1.45, 0.59]], cabWidth, 0.045, 0.02);
/** 앞 범퍼에서 노란 몸 밑의 턱을 지나 뒤 범퍼까지 이어지는 갈색 아랫몸 */
const tub = createHull([[-1.25, 0.25], [-1.42, 0.31, 0.05], [-1.475, 0.475, 0.02], [-1.525, 0.52, 0.02], [-1.525, 0.6, 0.02], [-1.42, 0.655, 0.03], [-1.3, split(-1.3) - 0.003, 0.06],
  [1.36, split(1.36) - 0.003, 0.03], [1.455, 0.575, 0.03], [1.535, 0.47, 0.02], [1.535, 0.4, 0.02], [1.45, 0.3, 0.04], [1.25, 0.26]], tubWidth, 0.026, 0.006);
/** 아랫몸의 윗선에서 x 자리의 길이 */
const tubAt = (x, shell) => shell.at(6 + (x + 1.3) / 2.66);

export const WHEELS = [-0.98, 0.88];
export const RADIUS = 0.262;
export const TRACK = 0.745; // 바퀴 바깥 면까지의 거리

export const box = (w, h, d, radius = 0.01) => finish(new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2.1, h / 2.1, d / 2.1)), 0.6);
export const boxAt = (x, y, z, w, h, d, radius) => box(w, h, d, radius).translate(x, y, z);
/** 윗면에서 좌우로 뻗은 네모 판. 옆은 모서리까지 꽉 채운다 */
export function across(hull, from, to, inset = 0, rows = 14) {
  const line = Array.from({ length: rows + 1 }, (_, i) => THREE.MathUtils.lerp(from, to, i / rows));
  return [...line.map((s) => [hull.half(s) - inset, s]), ...line.toReversed().map((s) => [inset - hull.half(s), s])];
}
export const strip = (hull, from, to, options) =>
  wrap(hull.edge, [[0, from], [hull.edgeLength, from], [hull.edgeLength, to], [0, to]], { bevel: 0, depth: 0.012, detail: 0.05, ...options });

/** 창이 놓이는 자리의 윤곽. 앞쪽 삼각창부터 뒤쪽 통풍구까지 한 덩어리다 */
const WINDOW = [[-1.085, 0.925], [-0.85, 0.952], [0.665, 1.105], [0.845, 1.13], [0.745, 1.53], [0.09, 1.53], [0.0, 1.505]];
const QUARTER = [[-0.985, 0.962], [-0.865, 0.976], [-0.865, 1.028]];
const DOOR_GLASS = [[-0.8, 0.988], [0.635, 1.133], [0.535, 1.497], [0.1, 1.497], [0.01, 1.474], [-0.8, 1.062]];
const SLOT = [[-0.77, 0.878], [0.605, 0.912], [0.6, 1.052], [-0.77, 0.912]];
export const HATCH = [[-1.17, 0.765], [-0.945, 0.765], [-0.915, 0.79], [-0.915, 0.86], [-0.945, 0.885], [-1.17, 0.875], [-1.19, 0.855], [-1.19, 0.785]];
export const FUEL = [[0.735, 0.79], [0.795, 0.785], [0.8, 0.9], [0.735, 0.915]];

/** 문이 들어갈 자리를 뺀 노란 옆면: 앞 펜더, 지붕 기둥, 뒤 옆면이 한 장이다 */
export const cabSide = (hatch) => wrap(cab.side, [
  ...cab.rim(cab.at(0.38), cab.at(7), 90),
  [0.675, split(0.675) + GAP], [0.67, 1.105], ...WINDOW.slice(3), [-1.085, 0.925], [-0.843, 0.952], [-0.838, split(-0.838) + GAP],
], { holes: hatch ? [HATCH, FUEL] : [FUEL], detail: DETAIL, back: true });
export const door = () => wrap(cab.side, [[-0.83, split(-0.83) + GAP], [0.667, split(0.667) + GAP], [0.661, 1.1], [-0.835, 0.948]], { holes: [SLOT], detail: DETAIL, back: true });

/** 앞바퀴와 뒷바퀴 위를 비운 갈색 옆면. 윗선은 아랫몸의 둥근 턱을 따른다 */
const fender = (shell, from) => wrap(shell.side, [...shell.rim(from, shell.at(6), 60), ...shell.rim(shell.at(6) + 0.04, tubAt(-0.8, shell), 6),
  [-0.795, 0.645], [-0.725, 0.575], [-0.8, 0.6], [-1.13, 0.6], [-1.225, 0.52], [-1.262, 0.4], [-1.275, 0.3]], { depth: 0.04, detail: DETAIL });
const sill = (shell) => wrap(shell.side, [...shell.rim(tubAt(-0.79, shell), tubAt(0.655, shell), 12), [0.645, 0.53], [0.6, 0.44], [0.47, 0.285], [-0.57, 0.285], [-0.67, 0.44], [-0.715, 0.572], [-0.785, 0.642]].toReversed(), { depth: 0.04, detail: DETAIL });
const quarter = (shell, to) => wrap(shell.side, [...shell.rim(tubAt(0.665, shell), shell.at(7) - 0.04, 6), ...shell.rim(shell.at(7), to, 60),
  [1.185, 0.3], [1.165, 0.4], [1.12, 0.5], [1.04, 0.55], [0.72, 0.55], [0.655, 0.525]].toReversed(), { depth: 0.04, detail: DETAIL });

/** 앞면 노란 판. 아래쪽 두 모서리를 비스듬히 잘랐다 */
function face(hull, from, to, inset, cut) {
  const outline = across(hull, from, to, inset);
  const [a, b] = [hull.half(from) - inset, hull.half(from + cut) - inset];
  const inside = outline.filter(([, s]) => s > from + cut);
  const right = inside.filter(([z]) => z > 0);
  return [[-a + cut * 1.2, from], [a - cut * 1.2, from], [b, from + cut], ...right, ...inside.filter(([z]) => z < 0), [-b, from + cut]];
}

function buildYellow() {
  const deck = [cab.at(4) + 0.5, cab.at(6) - 0.03];
  return [
    cabSide(true), mirror(cabSide(false)), ...withTwin([door()]),
    ...withTwin([strip(cab, cab.at(0.38), cab.at(7))]),
    wrap(cab.top, face(cab, 0, cab.at(1) - 0.035, 0, 0.09), { detail: DETAIL }),
    wrap(cab.top, across(cab, cab.at(1) - 0.027, cab.at(1.74)), { detail: DETAIL }),
    wrap(cab.top, across(cab, cab.at(3) - 0.1, cab.at(4) + 0.035), { detail: DETAIL, back: true }),
    wrap(cab.top, across(cab, deck[0], deck[1]), { detail: 0.08, back: true }),
    wrap(cab.top, across(cab, cab.at(6) - 0.022, cab.at(7)), { detail: DETAIL, back: true }),
    // 뒤 덮개의 가로 골
    ...Array.from({ length: 7 }, (_, i) => {
      const s = deck[0] + 0.075 + i * 0.045;
      return wrap(cab.top, across(cab, s, s + 0.026, 0.07, 1), { depth: 0.012, lift: 0.01, bevel: 0.004, detail: 0.09 });
    }),
    // 앞면 아래의 가로 골
    ...[0.03, 0.054, 0.078].map((s) => wrap(cab.top, [[-0.44, s], [0.44, s], [0.445, s + 0.013], [-0.445, s + 0.013]], { depth: 0.01, lift: 0.009, bevel: 0.003, detail: 0.09 })),
  ];
}

/** 아랫몸 윗면의 왼쪽 가장자리 */
function ledge(shell, from, to) {
  const line = Array.from({ length: 25 }, (_, i) => THREE.MathUtils.lerp(from, to, i / 24));
  return [...line.map((s) => [shell.half(s), s]), ...line.toReversed().map((s) => [shell.half(s) - 0.12, s])];
}

/**
 * 아랫몸의 칠한 판들. 다른 범퍼를 단 변형도 같은 바퀴 자리와 문턱을 쓴다
 * @param {ReturnType<typeof createHull>} shell 6번과 7번 꼭짓점이 노란 몸 밑의 턱인 아랫몸
 * @param {[number, number]} sides 옆면 판의 앞뒤 끝
 * @param {[number, number]} ends 앞면 판의 아래 끝과 뒷면 판의 아래 끝
 */
export function buildLower(shell, sides, ends) {
  return [
    ...withTwin([fender(shell, sides[0]), sill(shell), quarter(shell, sides[1])]),
    ...withTwin([[sides[0], tubAt(-0.8, shell)], [tubAt(-0.79, shell), tubAt(0.655, shell)], [tubAt(0.665, shell), sides[1]]].map(([from, to]) => strip(shell, from, to))),
    wrap(shell.top, across(shell, ends[0], shell.at(6) + 0.1), { detail: DETAIL }),
    wrap(shell.top, across(shell, shell.at(7) - 0.12, ends[1]), { detail: DETAIL }),
    // 노란 몸 옆으로 드러나는 턱
    ...withTwin([wrap(shell.top, ledge(shell, shell.at(6) + 0.08, shell.at(7) - 0.1), { depth: 0.02, bevel: 0, detail: 0.09 })]),
    // 문 아래의 가는 골
    ...withTwin([wrap(shell.side, [[-0.36, 0.335], [0.18, 0.335], [0.18, 0.345], [-0.36, 0.345]], { depth: 0.012, lift: 0.006, bevel: 0.002 })]),
  ];
}

export function buildTrim() {
  const frame = wrap(cab.side, WINDOW, { holes: [QUARTER, DOOR_GLASS], lift: 0.004, depth: 0.04, detail: 0.08, back: true });
  const slats = Array.from({ length: 13 }, (_, i) => {
    const y = 1.19 + i * 0.024;
    const shift = (y - 1.13) * -0.25;
    return wrap(cab.side, [[0.7 + shift, y], [0.805 + shift, y], [0.803 + shift, y + 0.013], [0.698 + shift, y + 0.013]], { depth: 0.012, lift: 0.014, bevel: 0.003, detail: 0.12 });
  });
  const slotRim = wrap(cab.side, SLOT, { holes: [[[-0.745, 0.886], [0.592, 0.92], [0.588, 1.038], [-0.745, 0.904]]], depth: 0.035, lift: -0.004, bevel: 0.003 });
  const windshield = [cab.at(1.98), cab.at(3) - 0.107];
  const ring = (from, to, width) => wrap(cab.top, across(cab, from, to), { holes: [across(cab, from + width, to - width, width).toReversed()], depth: 0.03, lift: 0.001, detail: DETAIL });
  const cowl = [cab.at(1.745), cab.at(1.98) - 0.005];
  return [
    ...withTwin([frame, ...slats, slotRim]),
    ring(...windshield, 0.022), ring(cab.at(4) + 0.043, cab.at(4) + 0.492, 0.035),
    wrap(cab.top, across(cab, ...cowl), { lift: -0.006, detail: DETAIL }),
    ...[0.016, 0.042, 0.068].map((s) => wrap(cab.top, across(cab, cowl[0] + s, cowl[0] + s + 0.012, 0.03, 1), { depth: 0.01, lift: 0.004, bevel: 0.003, detail: 0.09 })),
  ];
}

export function buildGlass() {
  const sheet = { depth: 0.008, bevel: 0.002, lift: -0.012, detail: 0.1 };
  return [
    ...[QUARTER, DOOR_GLASS, SLOT].flatMap((outline) => withTwin([wrap(cab.side, outline, sheet)])),
    wrap(cab.top, across(cab, cab.at(1.98) + 0.012, cab.at(3) - 0.12, 0.012), sheet),
    wrap(cab.top, across(cab, cab.at(4) + 0.06, cab.at(4) + 0.475, 0.02), sheet),
  ];
}

/** 바퀴 집 안벽 */
export const buildWells = () => [
    ...WHEELS.map((x) => boxAt(x, 0.44, 0.44, 0.64, 0.34, 0.06)),
    ...WHEELS.map((x) => boxAt(x, 0.63, 0.54, 0.62, 0.03, 0.22)),
];
/** 바닥판과 앞뒤 속 */
export const buildFloor = () => [
    boxAt(0, 0.4, 0, 2.5, 0.28, 0.86, 0.04), boxAt(-0.05, 0.42, 0, 1.15, 0.3, 1.4, 0.03), boxAt(-1.2, 0.72, 0, 0.36, 0.2, 0.9, 0.04), boxAt(1.2, 0.72, 0, 0.42, 0.24, 0.94, 0.04),
    boxAt(-0.05, 0.6, 0, 1.4, 0.05, 1.36, 0.02),
];
/** 앞 유리 밑의 덮개 두 개와 와이퍼 */
export function buildWipers() {
  const s = cab.at(1.86);
  return [
    attach(cab.top, 0.2, s, box(0.3, 0.035, 0.026, 0.01).translate(0, 0, 0.014)), attach(cab.top, -0.22, s, box(0.3, 0.035, 0.026, 0.01).translate(0, 0, 0.014)),
    hose([[0.05, 0.45], [0.1, 0.62], [0.42, 0.72]].map(([z, d]) => cab.top(z, s + d * 0.28).add(new THREE.Vector3(-0.012, 0.018, 0))), 0.006, { bend: 0.03, sides: 8 }),
    hose([[-0.45, 0.45], [-0.4, 0.62], [-0.08, 0.72]].map(([z, d]) => cab.top(z, s + d * 0.28).add(new THREE.Vector3(-0.012, 0.018, 0))), 0.006, { bend: 0.03, sides: 8 }),
  ];
}

/** 검은 부품: 바닥판, 바퀴 집, 그릴 틀, 손잡이, 와이퍼, 지붕 장치 */
function buildBlack() {
  const handle = [[-0.3, 0.6], [-0.26, 0.572], [0.05, 0.572], [0.065, 0.582], [0.055, 0.612], [0.02, 0.622], [-0.24, 0.622]];
  const both = [
    wrap(tub.side, handle, { depth: 0.03, lift: 0.024, bevel: 0.007 }),
    // 앞 옆 등의 홈과 모서리의 골
    wrap(tub.side, [[-1.15, 0.632], [-0.94, 0.625], [-0.9, 0.635], [-0.905, 0.662], [-1.15, 0.672]], { depth: 0.02, lift: 0.004, bevel: 0.003 }),
    ...[0.525, 0.545, 0.565].map((y) => wrap(tub.side, [[-1.46, y], [-1.29, y], [-1.285, y + 0.011], [-1.46, y + 0.011]], { depth: 0.012, lift: 0.004, bevel: 0.003 })),
    // 뒤 범퍼의 검은 띠
    wrap(tub.side, [[1.22, 0.415], [1.475, 0.415], [1.475, 0.462], [1.25, 0.462]], { depth: 0.02, lift: 0.01, bevel: 0.004 }),
    strip(tub, tub.at(9.08), tub.at(9.92), { lift: 0.01 }),
    ...buildWells(),
    wrap(cab.side, FUEL, { depth: 0.02, lift: -0.02, bevel: 0.002 }),
  ];
  const roof = (z, f) => [cab.top, z, THREE.MathUtils.lerp(cab.at(3), cab.at(4), f)];
  return [
    ...withTwin(both),
    ...buildFloor(),
    // 앞뒤 범퍼 아래와 뒤 범퍼 띠
    wrap(tub.top, across(tub, tub.at(9) + 0.004, tub.at(10)), { lift: 0.01 }), wrap(tub.top, across(tub, tub.at(10) + 0.004, tub.at(12))),
    ...buildWipers(),
    // 지붕 앞 가장자리의 카메라 장치
    attach(...roof(-0.24, 0.02), box(0.32, 0.2, 0.03, 0.012).translate(0, 0, 0.014)),
    attach(...roof(-0.19, 0.03), box(0.15, 0.13, 0.055, 0.018).translate(0, 0, 0.045)),
    // 지붕의 어두운 판과 세로 막대
    wrap(cab.top, [[-0.33, cab.at(3.28)], [0.33, cab.at(3.28)], [0.35, cab.at(3.86)], [-0.35, cab.at(3.86)]], { depth: 0.012, lift: 0.008, bevel: 0.003 }),
    ...[-0.28, 0.28].map((z) => hose([3.24, 3.3, 3.85, 3.91].map((i, k) => cab.top(z, cab.at(i)).add(new THREE.Vector3(0, k % 3 ? 0.035 : 0, 0))), 0.009, { bend: 0.02, sides: 10 })),
    // 왼쪽 앞 전조등 틀과 이름표 자리
    attach(cab.top, 0.37, cab.at(0.62), box(0.25, 0.115, 0.016, 0.008).translate(0, 0, 0.003)),
    // 뒤 등의 틀
    ...[0.36, -0.36].map((z) => wrap(cab.top, [[z - 0.13, cab.at(6.05)], [z + 0.13, cab.at(6.05)], [z + 0.13, cab.at(6.3)], [z + Math.sign(z) * 0.02 - 0.09, cab.at(6.36)], [z - 0.13, cab.at(6.3)]], { depth: 0.02, lift: 0.012, bevel: 0.004 })),
    ...WHEELS.map((x) => finish(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 16).rotateX(Math.PI / 2).translate(x, RADIUS, 0), 0.5)),
    // 열린 정비구 안쪽
    wrap(cab.side, HATCH, { depth: 0.012, lift: -0.05, bevel: 0.002 }),
    wrap(cab.side, HATCH.map(([x, y]) => [x + (x < -1.05 ? -0.012 : 0.012), y + (y < 0.82 ? -0.012 : 0.012)]), { holes: [HATCH], depth: 0.055, lift: 0.006, bevel: 0.003 }),
    // 거울 받침
    ...withTwin([boxAt(-0.81, 1.0, 0.77, 0.1, 0.045, 0.13), boxAt(-0.835, 0.985, 0.83, 0.05, 0.075, 0.06)]),
    // 앞 오른쪽에 덧단 상자
    attach(cab.top, -0.42, cab.at(0.66), box(0.19, 0.2, 0.09, 0.012).translate(0, 0, 0.045)),
    ...[-0.06, -0.02, 0.02, 0.06].map((v) => attach(cab.top, -0.42, cab.at(0.66), box(0.2, 0.014, 0.1, 0.004).translate(0, v, 0.05))),
    // 그 상자에서 범퍼로 내려가는 전선
    ...[0, 0.018].map((d) => hose([[-1.5, 0.83 + d, -0.33], [-1.55, 0.82, -0.29 + d], [-1.6, 0.72, -0.27 + d], [-1.6, 0.63, -0.33 + d], [-1.57, 0.6, -0.47], [-1.51, 0.57, -0.56]], 0.0075, { sides: 10 })),
    // 바닥에 매달린 관과 상자
    boxAt(0.35, 0.24, 0.2, 0.5, 0.1, 0.3, 0.03), boxAt(-0.4, 0.24, -0.15, 0.4, 0.09, 0.4, 0.03),
  ];
}

/** 앞뒤 굵은 놋쇠 관과 옆 발판 */
function buildBrass() {
  const step = hose([[-0.6, 0.27, 0.7], [-0.57, 0.24, 0.77], [-0.46, 0.185, 0.8], [0.42, 0.185, 0.8], [0.52, 0.24, 0.77], [0.54, 0.27, 0.7]], 0.021, { bend: 0.045 });
  return [
    ...withTwin([step]),
    hose([[-1.36, 0.27, 0.6], [-1.47, 0.285, 0.55], [-1.585, 0.49, 0.33], [-1.585, 0.49, -0.33], [-1.47, 0.285, -0.55], [-1.36, 0.27, -0.6]], 0.024, { bend: 0.05 }),
    hose([[1.4, 0.32, 0.6], [1.53, 0.325, 0.53], [1.59, 0.355, 0.44], [1.59, 0.355, -0.44], [1.53, 0.325, -0.53], [1.4, 0.32, -0.6]], 0.024, { bend: 0.05 }),
  ];
}

export const wheelParts = (make) => WHEELS.flatMap((x) => withTwin(make().map((part) => part.translate(x, RADIUS, TRACK))));

/** 타이어 옆면의 [반지름, 높이]. 안쪽에서 바깥 순서 */
const TIRE_WALL = [[0.17, -0.01], [0.178, 0], [0.2, 0.004], [0.222, 0.002], [0.226, -0.002], [0.232, -0.001], [0.252, -0.013]];

/** 타이어: 바깥 면이 z = 0. 둘레에 홈 네 줄과 가로 골이 있다 */
export const buildTire = (wall = TIRE_WALL) => wheelParts(() => {
  const [r, w] = [RADIUS, 0.18];
  const tread = [0.036, 0.072, 0.108, 0.144].flatMap((d) => [[r, -d + 0.005], [r - 0.009, -d + 0.003], [r - 0.009, -d - 0.003], [r, -d - 0.005]]);
  const body = disc([...wall, [r, -0.028], ...tread, [r, -w + 0.026], [0.25, -w + 0.01], [wall[0][0], -w]].toReversed(), 56);
  return [finish(body, 0.3)];
});

/** 바퀴 뚜껑: 바깥 테의 세 토막 덮개, 오목한 접시, 가운데 손잡이 모양 */
const buildRims = () => wheelParts(() => {
  const dish = disc([[0, -0.034], [0.05, -0.034], [0.056, -0.046], [0.1, -0.05], [0.125, -0.036], [0.138, -0.008], [0.15, -0.004], [0.158, -0.012], [0.17, -0.012], [0.176, 0.002], [0.184, 0.002], [0.184, -0.02]].toReversed(), 64);
  const arcs = [0.35, 0.35 + (2 * Math.PI) / 3, 0.35 + (4 * Math.PI) / 3].map((from) => {
    const shape = new THREE.Shape().absarc(0, 0, 0.176, from, from + 1.5, false);
    shape.absarc(0, 0, 0.152, from + 1.5, from, true);
    return new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1, curveSegments: 12 }).translate(0, 0, -0.008);
  });
  const half = new THREE.Shape().absarc(0, 0, 0.118, Math.PI * 0.94, Math.PI * 2.06, false);
  const cover = new THREE.ExtrudeGeometry(half, { depth: 0.01, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1, curveSegments: 20 }).translate(0, 0, -0.045);
  const lever = new RoundedBoxGeometry(0.125, 0.034, 0.026, 3, 0.012).rotateZ(-0.5).translate(0, 0, -0.018);
  const knobs = [-1, 1].map((k) => disc([[0, 0.012], [0.012, 0.012], [0.024, 0.006], [0.026, -0.02]].toReversed(), 24).translate(k * 0.036, -k * 0.02, -0.004));
  return [dish, ...arcs, cover, lever, ...knobs].map((g) => finish(g, 0.4));
});

/** 앞 범퍼 아래의 그물 그릴 */
const buildGrille = () => [wrap(tub.top, across(tub, tub.at(0.2), tub.at(2)), { depth: 0.02, bevel: 0.003, tile: 0.22, detail: 0.1 }),
  attach(cab.side, -1.115, 0.825, box(0.07, 0.07, 0.02, 0.004).translate(0, 0, -0.03))];

const flat = (surface, u, v, w, h, z, turn = 0) => attach(surface, u, v, box(w, h, 0.012, 0.005).translate(0, 0, z), turn);
const buildClear = () => [
  ...[-0.034, 0, 0.034].map((v) => attach(cab.top, 0.37, cab.at(0.62), box(0.225, 0.026, 0.012, 0.004).translate(0, v, 0.012))),
  attach(cab.top, -0.155, cab.at(3.03), disc([[0, 0.012], [0.02, 0.008], [0.028, 0]].toReversed(), 24).rotateX(Math.PI / 2.6).translate(0, -0.066, 0.05)),
].map((g) => finish(g, 0.25));
const buildAmber = () => [
  ...withTwin([flat(tub.side, -1.035, 0.65, 0.12, 0.02, 0.01)]),
  ...[0.56, -0.56].map((z) => flat(tub.top, z * 0.8, tub.at(9.5), 0.05, 0.016, 0.014)),
];
const buildRed = () => [
  ...[0.36, -0.36].map((z) => flat(cab.top, z, cab.at(6.17), 0.2, 0.034, 0.014)),
  ...[-0.05, 0.05].map((u) => attach(cab.top, -0.42, cab.at(0.66), box(0.02, 0.05, 0.012, 0.004).translate(u, 0.045, 0.095))),
  flat(cab.side, -1.13, 0.735, 0.06, 0.012, 0.012),
];

/** 왼쪽 전면 기둥 아래에 덧댄 흰 장치와, 거기서 지붕으로 올라가는 전선 */
const PATCH = { u: 0.03, s: cab.at(1.62) };
const patchSurface = (u, v) => cab.edge(PATCH.u + u, PATCH.s + v);

function buildPatch() {
  const plate = (scale) => [[-0.09, -0.13], [0.04, -0.15], [0.1, -0.07], [0.1, 0.1], [0.04, 0.15], [-0.08, 0.13], [-0.12, 0.03]].map(([a, b]) => new THREE.Vector2(a * scale, b * scale));
  const solid = (scale, depth, lift) => attach(patchSurface, 0, 0, finish(new THREE.ExtrudeGeometry(new THREE.Shape(plate(scale)), {
    depth, bevelEnabled: true, bevelSize: 0.012, bevelOffset: -0.012, bevelThickness: 0.012, bevelSegments: 3,
  }), 0.5).translate(0, 0, lift));
  const on = (w, h, d, u, v, lift, radius) => attach(patchSurface, 0, 0, box(w, h, d, radius).translate(u, v, lift));
  return {
    base: [solid(0.98, 0.03, -0.03), on(0.006, 0.2, 0.008, -0.03, 0, 0.05, 0.002), on(0.1, 0.006, 0.008, 0.022, -0.075, 0.05, 0.002), on(0.03, 0.05, 0.02, -0.065, -0.05, 0.05, 0.006), on(0.03, 0.035, 0.05, -0.04, 0.115, 0.04, 0.008)],
    cover: [solid(0.88, 0.03, 0.012), on(0.075, 0.12, 0.02, 0.028, 0.015, 0.052, 0.008), on(0.03, 0.05, 0.016, -0.065, 0.045, 0.05, 0.006)],
  };
}
const buildHoses = () => [0.012, 0.034].map((u, k) => hose([
  patchSurface(u - 0.06, 0.1).add(new THREE.Vector3(-0.02, 0.035, 0)), cab.edge(u, cab.at(1.8)).add(new THREE.Vector3(-0.02, 0.05, 0)),
  ...[1.95, 2.2, 2.5, 2.8, 2.95, 3.05, 3.2, 3.45, 3.6 + k * 0.05].map((i) => {
    const s = cab.at(i);
    const n = cab.edge(u, s).sub(cab.edge(u, s - 0.01)).normalize();
    return cab.edge(u, s).add(new THREE.Vector3(-n.y, n.x, 0).multiplyScalar(0.013));
  }),
], 0.0095, { sides: 10 }));

/** 열린 정비구 속의 구리 코일 달린 모터와 붉은 전선 */
const MOTOR = [-0.99, 0.826];
const buildMotor = () => [
  attach(cab.side, ...MOTOR, finish(new THREE.TorusGeometry(0.03, 0.011, 12, 36), 0.3).translate(0, 0, 0.008)),
];
const buildMotorCase = () => [
  attach(cab.side, ...MOTOR, finish(disc([[0, -0.012], [0.014, -0.012], [0.016, 0.004], [0.024, 0.004], [0.026, -0.02], [0.04, -0.02], [0.044, 0.004], [0.054, 0.002], [0.056, -0.045]].toReversed(), 40), 0.3)),
];
const buildWires = () => [[0.79, 0.8, 0.84], [0.8, 0.83, 0.86], [0.815, 0.79, 0.81], [0.86, 0.85, 0.8]].map(([a, b, c], i) => hose(
  [[-1.18, a, -0.045], [-1.15, b, -0.015 - i * 0.004], [-1.1, c, -0.008], [-1.05, 0.82 + (i - 1.5) * 0.02, -0.02], [-1.03, 0.82 + (i - 1.5) * 0.014, -0.035]].map(([x, y, d]) => cab.side(x, y).add(new THREE.Vector3(0, 0, d))), 0.0055, { sides: 8 }));

const buildMirrors = () => withTwin([boxAt(-0.845, 1.065, 0.875, 0.065, 0.125, 0.17, 0.02)]);

/** 앉는 자리 둘과 계기판. 유리 너머로 비친다 */
function buildCabin() {
  const seat = (z) => [
    boxAt(0.12, 0.78, z, 0.5, 0.16, 0.46, 0.06), finish(new RoundedBoxGeometry(0.15, 0.62, 0.45, 3, 0.06).rotateZ(-0.24).translate(0.42, 1.08, z), 0.5),
    finish(new RoundedBoxGeometry(0.1, 0.17, 0.26, 3, 0.045).rotateZ(-0.2).translate(0.51, 1.43, z), 0.5),
  ];
  const wheel = new THREE.TorusGeometry(0.155, 0.014, 12, 40).rotateY(Math.PI / 2).rotateZ(-0.42).translate(-0.36, 1.06, 0.29);
  return {
    seat: [...seat(0.3), ...seat(-0.3)],
    cloth: [
      boxAt(-0.68, 0.86, 0, 0.36, 0.26, 1.26, 0.05), boxAt(-0.56, 0.98, 0.29, 0.2, 0.1, 0.4, 0.03), boxAt(-0.05, 0.72, 0, 0.7, 0.16, 0.1, 0.03), boxAt(0.86, 0.9, 0, 0.36, 0.4, 1.1, 0.04),
      finish(wheel, 0.3), finish(new RoundedBoxGeometry(0.03, 0.04, 0.29, 2, 0.01).rotateZ(-0.42).translate(-0.365, 1.06, 0.29), 0.3), hose([[-0.6, 0.96, 0.29], [-0.37, 1.055, 0.29]], 0.024),
    ],
  };
}

const sticker = (surface, name, u, v, w, h, lift, turn = 0) => attach(surface, u, v, decalPlane(SHEET, name, w, h).translate(0, 0, lift), turn).toNonIndexed();
function buildDecals() {
  return [
    sticker(cab.top, 'logo', 0.02, cab.at(0.64), 0.15, 0.1, 0.004), sticker(cab.top, 'badge', 0.12, cab.at(0.4), 0.14, 0.037, 0.012),
    sticker(cab.top, 'logo', 0, cab.at(6.42), 0.12, 0.08, 0.004, Math.PI), sticker(cab.top, 'badge', -0.34, cab.at(6.62), 0.15, 0.039, 0.004, Math.PI),
    ...[cab.side, cab.right].flatMap((surface, k) => {
      const flip = k ? -1 : 1; // 오른쪽 면은 u 가 -x 이다
      return [
        sticker(surface, 'recycle', flip * -0.875, 0.905, 0.05, 0.05, 0.004), sticker(surface, 'stamp', flip * 0.77, 1.155, 0.045, 0.062, 0.01),
        sticker(surface, 'small', flip * 0.85, 0.86, 0.08, 0.019, 0.004),
      ];
    }),
    sticker(tub.side, 'small', -0.7, 0.655, 0.09, 0.021, 0.004), sticker(tub.right, 'small', 0.7, 0.655, 0.09, 0.021, 0.004),
    attach(patchSurface, 0, 0, decalPlane(SHEET, 'caution', 0.06, 0.035).rotateZ(Math.PI / 2).translate(0.028, 0.025, 0.0632)).toNonIndexed(),
    decalPlane(SHEET, 'plate', 0.25, 0.156).rotateY(-Math.PI / 2).translate(-1.619, 0.4, 0.06).toNonIndexed(),
    decalPlane(SHEET, 'plate', 0.25, 0.156).rotateY(Math.PI / 2).translate(1.63, 0.34, -0.02).toNonIndexed(),
    decalPlane(SHEET, 'meter', 0.2, 0.1).rotateY(Math.PI / 2).rotateZ(0.3).translate(-0.452, 1.0, 0.29).toNonIndexed(),
  ];
}

/** @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]} */
export function buildMaimaiParts() {
  const cabin = buildCabin();
  const patch = buildPatch();
  const parts = [
    ['body', 'yellow', buildYellow()], ['tub', 'brown', buildLower(tub, [0, tub.at(12)], [tub.at(2) + 0.005, tub.at(9)])], ['trim', 'trim', buildTrim()], ['black', 'black', buildBlack()],
    ['tubes', 'brass', buildBrass()], ['tires', 'tire', buildTire()], ['rims', 'rim', buildRims()], ['grille', 'grille', buildGrille()],
    ['seats', 'seat', cabin.seat], ['cabin', 'cloth', cabin.cloth], ['mirrors', 'trim', buildMirrors()],
    ['patch-base', 'black', patch.base], ['patch', 'white', patch.cover], ['hoses', 'blue', buildHoses()],
    ['motor', 'copper', buildMotor()], ['motor-case', 'black', buildMotorCase()], ['wires', 'wire', buildWires()],
    ['plates', 'chrome', [boxAt(-1.61, 0.4, 0.06, 0.012, 0.168, 0.262, 0.005), boxAt(1.621, 0.34, -0.02, 0.012, 0.168, 0.262, 0.005)]],
    ['headlight', 'clear', buildClear()], ['markers', 'amber', buildAmber()], ['taillights', 'red', buildRed()],
  ].map(([name, surface, list]) => ({ name, geometry: mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.022, distance: 0.26, strength: 1.25 });
  const [body, lower] = parts;
  soil(body.geometry, { from: 0.95, to: 0.6, strength: 0.75 });
  soil(lower.geometry, { from: 0.7, to: 0.3, strength: 0.8, tint: [0.6, 0.5, 0.42] });
  // 유리와 딱지는 비치므로 틈새 그림자를 만들지 않는다
  parts.push({ name: 'glass', geometry: mergeGeometries(buildGlass()), material: { surface: 'glass' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(buildDecals()), material: { surface: 'decal' } });
  return parts;
}

export async function writeMaimai(outputPath) {
  const { decal, ...surfaces } = await buildMaimaiTextures();
  await writeModel(outputPath, 'maimai', buildMaimaiParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/maimai.glb');
  await writeMaimai(output);
  const { size } = await stat(output);
  console.log(`models/maimai.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
