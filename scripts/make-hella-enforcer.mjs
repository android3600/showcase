// 헬라 EC-H i860 NCPD 인포서 만들기: 기본 헬라에 쇠 파이프 범퍼, 뒷바퀴 장갑판, 경광등, 유리 앞 철망을 두른다
// 게임 화면의 앞, 옆, 뒤, 위 모습을 보고 맞췄다. npm run make:hella-enforcer 로 다시 뽑는다.
import * as THREE from 'three';
import { attach, disc, hose, withTwin, wrap } from './car-tools.mjs';
import { buildEnforcerTextures } from './hella-enforcer-textures.mjs';
import { SHEET, WHEELS } from './hella-textures.mjs';
import { LOOK as VOYAGE } from './make-hella-voyage.mjs';
import { across, body, COWL, DOOR_WINDOW, noseAt, rect, runHella, sticker, tailAt, topAt, wheelParts } from './make-hella.mjs';
import { decalPlane, finish } from './model-tools.mjs';

const TUBE = 0.027;
/** 옆에서 본 윤곽을 z 자리에서 바깥쪽으로 두껍게 뽑은 판 */
function slab(outline, z, depth, bevel = 0.006) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 1 });
  return finish(g.translate(0, 0, z + bevel), 0.6);
}
/** 모서리를 한 번만 깎은 상자. 덧단 부품이 많아서 면을 아낀다 */
function boxAt(x, y, z, w, h, d, radius = 0.008) {
  const bevel = Math.min(radius, w / 3, h / 3, d / 3);
  return slab([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], -d / 2, d, bevel).translate(x, y, z);
}
const box = (w, h, d, radius) => boxAt(0, 0, 0, w, h, d, radius);
const pipe = (points, bend = 0.08, radius = TUBE) => hose(points, radius, { bend, sides: 10 });
/** 가운데를 지나는 파이프. 한쪽 절반의 점을 반대쪽으로 이어 붙인다 */
const loop = (half, bend, radius) => pipe([...half, ...half.toReversed().map(([x, y, z]) => [x, y, -z])], bend, radius);
/** 옆을 보는 여섯모 볼트 머리 */
const hexBolt = (x, y, z, radius = 0.016) => finish(new THREE.CylinderGeometry(radius * 0.85, radius, 0.016, 6).rotateX(Math.PI / 2).translate(x, y, z), 0.3);
/** 점 사이를 잇는 네모 막대 */
function beam(from, to, width, height) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const turn = new THREE.Matrix4().lookAt(b, a, new THREE.Vector3(0, 1, 0));
  return box(width, height, a.distanceTo(b), 0.008).applyMatrix4(turn).translate(...a.add(b).multiplyScalar(0.5).toArray());
}

// 앞 범퍼: 비스듬히 선 두꺼운 판 두 장에 파이프를 꿰었다
const GUARD = 0.335;
const GUARD_PLATE = [[-2.99, 0.16], [-2.76, 0.14], [-2.75, 0.46], [-2.71, 0.6], [-2.52, 0.93], [-2.6, 1.01], [-2.7, 1.0], [-3.03, 0.47]];
const buildGuardPlates = () => withTwin([
  slab(GUARD_PLATE, GUARD - 0.035, 0.07, 0.01),
  // 판을 범퍼에 잇는 팔, 아래쪽 고리가 걸리는 쪽판
  boxAt(-2.68, 0.36, GUARD, 0.2, 0.12, 0.05), boxAt(-2.62, 0.24, GUARD, 0.32, 0.07, 0.05),
  slab([[-3.03, 0.12], [-2.96, 0.12], [-2.94, 0.3], [-3.03, 0.32]], GUARD - 0.02, 0.04),
  finish(new THREE.TorusGeometry(0.032, 0.01, 8, 24).scale(0.8, 1.5, 1).translate(-3.0, 0.1, GUARD), 0.3),
  ...[-1, 1].flatMap((side) => [[-2.65, 0.945], [-2.9, 0.42], [-2.93, 0.23], [-2.82, 0.22], [-2.83, 0.4]].map(([x, y]) =>
    finish(new THREE.CylinderGeometry(0.02, 0.022, 0.014, 18).rotateX(Math.PI / 2).translate(x, y, GUARD + side * 0.038), 0.3))),
]);
const CROSS_BARS = [[-2.66, 0.875], [-2.79, 0.655], [-2.93, 0.53], [-2.955, 0.33]];
const collar = (x, y, z) => finish(new THREE.CylinderGeometry(0.036, 0.04, 0.02, 20).rotateX(Math.PI / 2).translate(x, y, z), 0.3);
/** 옆으로 뻗어 등을 감싸는 파이프 한 바퀴와 가운데 파이프 */
const buildGuardPipes = () => [
  ...CROSS_BARS.map(([x, y]) => pipe([[x, y, -GUARD], [x, y, GUARD]], 0)),
  ...withTwin([
    pipe([[-2.68, 0.85, GUARD], [-2.68, 0.84, 0.62], [-2.5, 0.8, 0.96], [-2.14, 0.775, 1.03], [-2.32, 0.42, 1.03], [-2.62, 0.36, 0.95], [-2.88, 0.33, 0.62], [-2.9, 0.33, GUARD]], 0.09),
    pipe([[-2.87, 0.56, GUARD], [-2.83, 0.56, 0.62], [-2.57, 0.55, 0.96], [-2.25, 0.56, 1.03]], 0.09),
    ...[[-2.68, 0.85], [-2.87, 0.56], [-2.9, 0.33]].map(([x, y]) => collar(x, y, GUARD + 0.044)), ...CROSS_BARS.map(([x, y]) => collar(x, y, GUARD - 0.044)),
  ]),
  // 앞 덮개 위로 뻗은 고리
  loop([[-2.62, 0.96, GUARD], [-2.46, 1.035, GUARD], [-2.15, 1.0, 0.33], [-1.64, 1.055, 0.26], [-1.5, 1.07, 0.18]], 0.07),
];
/** 파이프를 차체에 물리는 집게. x, z 는 자리, y 는 파이프 높이 */
const grip = (x, y, z, floor) => [boxAt(x, floor + 0.022, z, 0.15, 0.044, 0.12), boxAt(x, (y + floor) / 2 + 0.015, z, 0.075, y - floor + 0.055, 0.075, 0.02)];
const roofY = (x, z) => body.top(z, topAt(x)).y;

// 앞바퀴 위의 꺾인 파이프와 뒷바퀴를 덮는 장갑판
const SIDE = 1.0;
const FRONT_ARCH = [[-1.05, 0.17, 0.88], [-1.09, 0.17, SIDE], [-1.2, 0.56, SIDE], [-1.38, 0.8, SIDE], [-1.86, 0.8, SIDE], [-2.09, 0.52, SIDE], [-2.12, 0.17, SIDE], [-2.18, 0.17, 0.82]];
const ARMOR = [[1.25, 0.14], [2.24, 0.14], [2.26, 0.26], [2.32, 0.58], [2.05, 0.83], [1.53, 0.83], [1.24, 0.57]];
const buildArmorPipes = () => withTwin([
  pipe(FRONT_ARCH, 0.06),
  pipe([[1.12, 0.26, 0.9], [1.17, 0.26, SIDE + 0.02], [1.24, 0.57, SIDE + 0.02], [1.53, 0.84, SIDE + 0.02], [2.05, 0.84, SIDE + 0.02], [2.33, 0.58, SIDE + 0.02], [2.26, 0.24, SIDE + 0.02], [2.24, 0.24, 0.8]], 0.06),
  // 차체에 고정하는 받침
  ...[[-1.62, 0.82], [1.62, 0.8], [1.95, 0.8]].map(([x, y]) => boxAt(x, y, 0.94, 0.09, 0.035, 0.14)), boxAt(-1.17, 0.42, 0.94, 0.05, 0.09, 0.12), boxAt(1.2, 0.45, 0.95, 0.07, 0.09, 0.14),
]);
const ARMOR_BOLTS = [[2.0, 0.765], [1.81, 0.765], [1.615, 0.765], [2.055, 0.53], [1.82, 0.53], [1.585, 0.53], [2.0, 0.44, 1], [1.81, 0.44, 1], [1.615, 0.44, 1], [2.27, 0.475], [2.11, 0.475], [1.52, 0.475], [1.32, 0.475], [1.895, 0.18, 1], [1.655, 0.18, 1]];
/** 등 상자를 떼어 낸 받침의 자리 */
const BRACKETS = [[-1.76, 0.855], [-1.5, 0.87], [1.68, 0.89], [1.93, 0.875]];
const PANEL_X = [[1.02, 0.77], [0.755, 0.485], [0.47, 0.19]];
/** 앞문의 경찰 판: 얇은 판에서 앞쪽이 두껍게 튀어나온 상자가 된다 */
const DOOR_BOX = [[-0.385, 0.985], [-1.0, 0.955], [-1.01, 0.84], [-0.88, 0.755], [-0.56, 0.755], [-0.385, 0.875]];
const buildArmor = ({ police }) => withTwin([
  slab(ARMOR, SIDE - 0.02, 0.035), slab([[1.545, 0.15], [2.04, 0.15], [2.04, 0.49], [1.545, 0.49]], SIDE + 0.008, 0.018),
  ...[[1.26, 1.5], [2.09, 2.25]].map(([a, b]) => slab([[a, 0.15], [b, 0.15], [b, 0.5], [a, 0.5]], SIDE + 0.006, 0.014)),
  ...[1.38, 2.17].flatMap((x) => [0.24, 0.435].map((y) => boxAt(x, y, SIDE + 0.018, 0.075, 0.034, 0.012, 0.004))),
  // 뒤 옆창을 덮는 판 석 장과 아래 띠
  ...PANEL_X.map(([a, b], i) => wrap(body.side, [[b, 1.035], [a + (i ? 0 : 0.1), 1.035], [a + (i ? 0 : -0.085), 1.342], [b, 1.342]], { lift: 0.03, depth: 0.045, bevel: 0.006, detail: 0.1 })),
  wrap(body.side, [[0.18, 0.985], [1.145, 0.985], [1.12, 1.05], [0.18, 1.05]], { lift: 0.04, depth: 0.05, bevel: 0.006, detail: 0.1 }),
  ...PANEL_X.map(([a, b]) => attach(body.side, (a + b) / 2, 1.23, box(0.11, 0.05, 0.02, 0.01).translate(0, 0, 0.03))),
  // 앞문의 경찰 판과 바퀴 위의 작은 등 상자. 경찰차가 아니면 등 상자를 떼어 낸 받침만 남는다
  ...(police ? [
    wrap(body.side, [[0.145, 0.88], [0.14, 0.975], [-0.4, 0.99], [-0.4, 0.88]], { lift: 0.022, depth: 0.03, bevel: 0.004, detail: 0.1 }),
    slab(DOOR_BOX, 0.89, 0.15, 0.022), slab([[-0.45, 0.94], [-0.92, 0.925], [-0.92, 0.85], [-0.45, 0.85]], 1.03, 0.025),
    ...[[-1.72, 0.885], [1.9, 0.905]].map(([x, y]) => lampBox(x, y)),
  ] : BRACKETS.map(([x, y]) => attach(body.side, x, y, box(0.075, 0.11, 0.014, 0.004).translate(0, 0, 0.006)))),
]);
/** 앞뒤 펜더에 붙은 등 상자의 자리 */
function lampBox(x, y) { return boxAt(x, y, 0.965, 0.34, 0.07, 0.07, 0.008); }

const buildBolts = ({ police }) => withTwin([
  ...ARMOR_BOLTS.map(([x, y, raised = 0]) => hexBolt(x, y, SIDE + 0.024 + raised * 0.008)),
  ...PANEL_X.flatMap(([a, b]) => [0.25, 0.75].map((t) => attach(body.side, THREE.MathUtils.lerp(a, b, t), 1.018, hexBolt(0, 0, 0.044, 0.01)))),
  ...(police ? [-0.5, -0.86].map((x) => hexBolt(x, 0.8, 1.043, 0.011)) : BRACKETS.flatMap(([x, y]) => [-1, 1].map((side) => attach(body.side, x + side * 0.018, y + 0.03, hexBolt(0, 0, 0.016, 0.009))))),
]);
/** 앞문 창틀. 지붕 옆 판과 겹치는 자리에서 칠이 섞여 보이지 않게 문 색으로 한 겹 덮는다 */
const buildWindowSurround = () => withTwin([
  wrap(body.side, [[-1.1, 0.985], [0.158, 0.985], [0.153, 1.347], [-0.5, 1.347]], { holes: [DOOR_WINDOW], lift: 0.005, depth: 0.02, bevel: 0.002, detail: 0.08 }),
]);
/** 납작한 흰 거울 */
const buildMirrors = () => withTwin([slab([[-0.99, 1.02], [-0.7, 1.03], [-0.7, 1.07], [-0.76, 1.1], [-0.95, 1.095], [-1.0, 1.06]], 0.93, 0.19, 0.014), boxAt(-0.85, 1.0, 0.98, 0.1, 0.05, 0.1)]);
/** 뒷문 손잡이 자리를 덮는 바람구멍 판 */
const buildVentPlate = () => withTwin([
  attach(body.side, 0.945, 0.868, box(0.51, 0.11, 0.05, 0.01).translate(0, 0, 0.012)),
]);
const buildVentSlots = () => withTwin([[0.76, 3], [0.9, 2], [1.06, 5]].flatMap(([x, count]) =>
  Array.from({ length: count }, (_, i) => attach(body.side, x + i * 0.026, 0.868, box(0.01, 0.055, 0.008, 0.003).translate(0, 0, 0.036)))));

// 유리 앞의 철망
const WINDSHIELD = [COWL + 0.035, topAt(-0.575)];
const BACKLIGHT = [topAt(1.015), topAt(1.615)];
const CELL = { r: 0.027, squash: 0.72 };
/** 벌집 모양으로 늘어선 가는 살. 유리 위로 lift 만큼 떠 있다 */
function mesh([from, to], lift = 0.03) {
  const { r, squash } = CELL;
  const pitch = Math.sqrt(3) * r * squash;
  const inside = ([z, s]) => s > from + 0.015 && s < to - 0.015 && Math.abs(z) < body.half(s) - 0.025;
  const positions = [];
  const strand = (a, b) => {
    const place = ([z, s], out) => body.top(z, s).addScaledVector(up, out);
    const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const up = body.top(middle[0], middle[1] + 0.004).sub(body.top(middle[0], middle[1] - 0.004)).normalize().cross(new THREE.Vector3(0, 0, -1));
    const [p, q] = [place(a, lift), place(b, lift)];
    const wide = q.clone().sub(p).normalize().cross(up).multiplyScalar(0.0042);
    const low = up.clone().multiplyScalar(-0.007);
    // 윗면 하나와 양옆 두 면
    const quad = (i, j, k, l) => [i, j, k, i, k, l].forEach((v) => positions.push(...v.toArray()));
    const [pa, pb, qa, qb] = [p.clone().add(wide), p.clone().sub(wide), q.clone().add(wide), q.clone().sub(wide)];
    quad(pa, qa, qb, pb);
    quad(pa.clone().add(low), qa.clone().add(low), qa, pa);
    quad(pb, qb, qb.clone().add(low), pb.clone().add(low));
  };
  const columns = Math.ceil(0.9 / (1.5 * r));
  for (let i = -columns; i <= columns; i += 1) {
    for (let j = 0; j * pitch < to - from + pitch; j += 1) {
      const center = [i * 1.5 * r, from + (j + (i & 1) / 2) * pitch];
      const corner = (k) => [center[0] + r * Math.cos((k * Math.PI) / 3), center[1] + r * squash * Math.sin((k * Math.PI) / 3)];
      for (const k of [0, 1, 2]) if (inside(corner(k)) && inside(corner(k + 1))) strand(corner(k), corner(k + 1));
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(positions.flatMap((_, i) => (i % 3 ? [] : [positions[i] * 2, positions[i + 2] * 2])), 2));
  return g;
}
/** 철망의 테와 나사 */
function meshFrame([from, to]) {
  const screws = [];
  for (const side of [1, -1]) {
    for (const t of [0.04, 0.35, 0.65, 0.96]) { const s = THREE.MathUtils.lerp(from, to, t); screws.push([side * (body.half(s) - 0.017), s]); }
    for (const z of [0.12, 0.36]) for (const s of [from + 0.017, to - 0.017]) screws.push([side * z, s]);
  }
  return [
    wrap(body.top, across(body, from, to, 0), { holes: [across(body, from + 0.034, to - 0.034, 0.036).toReversed()], lift: 0.032, depth: 0.032, bevel: 0.004, detail: 0.08 }),
    ...screws.map(([z, s]) => attach(body.top, z, s, hexBolt(0, 0, 0.034, 0.009))),
  ];
}

// 지붕: 경광등, 가로대, 뒤쪽 받침대와 가운데 탐조등
const BAR = { x: -0.05, y: 1.525 };
/** 경광등 칸 [왼쪽 끝, 오른쪽 끝, 표면] */
const SIREN = [[0.6, 0.45, 'blue'], [0.445, 0.32, 'case'], [0.315, 0.055, 'red'], [0.05, -0.05, 'case'], [-0.055, -0.315, 'blue'], [-0.32, -0.445, 'case'], [-0.45, -0.6, 'red']];
const sirenCells = (kind) => SIREN.filter(([, , surface]) => surface === kind);
/** 앞뒤가 비스듬히 깎인 단면을 좌우로 뽑은 칸 */
function wedge([a, b], w, h) {
  const g = slab([[-w, -h], [w, -h], [w, h * 0.35], [w * 0.62, h], [-w * 0.62, h], [-w, h * 0.35]], 0, a - b, 0.005);
  return g.translate(BAR.x, BAR.y, b);
}
const lensCells = (kind) => sirenCells(kind).map((cell) => wedge(cell, 0.105, 0.05));
const buildSirenCase = ({ police }) => [
  ...(police ? [...sirenCells('case').map((cell) => wedge(cell, 0.115, 0.064)), boxAt(BAR.x, 1.464, 0, 0.2, 0.028, 1.2, 0.008)] : []),
  ...withTwin([...(police ? [boxAt(BAR.x, 1.44, 0.42, 0.13, 0.06, 0.09)] : []), boxAt(-0.31, 1.455, 0.36, 0.12, 0.05, 0.06), boxAt(-0.31, 1.47, 0.55, 0.13, 0.05, 0.13, 0.015)]), boxAt(-0.31, 1.468, 0, 0.12, 0.05, 0.06),
];
/** 경광등을 감싸는 가는 철사 */
const buildCage = () => ['blue', 'red'].flatMap((kind) => sirenCells(kind)).flatMap(([a, b]) => {
  const count = Math.round((a - b) / 0.065);
  return Array.from({ length: count }, (_, i) => {
    const z = b + ((i + 0.5) * (a - b)) / count;
    const [w, h] = [0.116, 0.06];
    return hose([[-w, -h], [-w, h * 0.35], [-w * 0.62, h], [w * 0.62, h], [w, h * 0.35], [w, -h]].map(([x, y]) => [BAR.x + x, BAR.y + y, z]), 0.0045, { bend: 0.012, sides: 6 });
  });
});
const TORCH = 1.63;
const buildRoofRack = ({ police }) => [
  boxAt(-0.31, 1.475, 0, 0.09, 0.03, 1.14),
  ...withTwin([
    // 바깥 가로대와 뒤로 흘러내리는 다리
    beam([0.2, 1.478, 0.56], [1.1, 1.462, 0.56], 0.055, 0.05), beam([1.09, 1.462, 0.56], [1.66, 1.165, 0.67], 0.05, 0.045), beam([0.21, 1.478, 0.56], [0.13, 1.478, 0.42], 0.055, 0.045),
    // Y 자 받침
    beam([0.1, 1.462, 0.38], [0.86, 1.455, 0.38], 0.075, 0.03), beam([0.84, 1.462, 0.38], [0.66, 1.468, 0.04], 0.06, 0.03),
    // 뒤쪽 가로 막대
    beam([1.0, 1.455, 0.56], [1.0, 1.45, 0.16], 0.03, 0.035), beam([1.0, 1.45, 0.17], [0.95, 1.45, 0.06], 0.03, 0.035),
  ]),
  beam([0.95, 1.45, 0.07], [0.95, 1.45, -0.07], 0.03, 0.035), boxAt(0.95, 1.435, 0, 0.12, 0.03, 0.12), boxAt(0.95, 1.46, 0.035, 0.06, 0.05, 0.03), boxAt(0.95, 1.46, -0.035, 0.06, 0.05, 0.03),
  beam([0.7, 1.468, 0], [0.12, 1.478, 0], 0.09, 0.035),
  ...(police ? [boxAt(0.18, 1.53, 0, 0.16, 0.1, 0.05), boxAt(0.18, 1.6, 0, 0.12, 0.05, 0.17, 0.02)] : []),
];
/** 앞을 보는 둥근 등 통. 앞끝이 (x, y, z) 이다 */
function torch(x, y, z, radius, length) {
  const profile = [[0, -length], [radius * 0.85, -length], [radius * 0.95, -length + 0.015], [radius * 0.95, -0.05], [radius * 1.08, -0.045], [radius * 1.08, 0], [radius * 0.86, 0], [radius * 0.8, -0.012]];
  return finish(disc(profile, 32).rotateY(-Math.PI / 2).translate(x, y, z), 0.4);
}
const torchLens = (x, y, z, radius) => finish(new THREE.CylinderGeometry(radius * 0.86, radius * 0.86, 0.012, 32).rotateZ(Math.PI / 2).translate(x + 0.012, y, z), 0.2);

// 왼쪽 기둥 앞에 단 탐조등
const SPOT = [-1.2, 1.245, 0.8];
function buildSpotlight() {
  const [x, y, z] = SPOT;
  const arms = [-1, 1].map((side) => boxAt(x + 0.075, y - 0.02, z + side * 0.103, 0.07, 0.19, 0.016));
  return [
    torch(x, y, z, 0.082, 0.14), ...arms, boxAt(x + 0.075, y - 0.115, z, 0.09, 0.02, 0.222), boxAt(x + 0.02, y + 0.098, z, 0.15, 0.012, 0.14),
    beam([x + 0.08, y - 0.12, z], [x + 0.15, y - 0.2, z - 0.03], 0.06, 0.05), ...arms.map((_, i) => finish(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 20).rotateX(Math.PI / 2).translate(x + 0.075, y, z + (i ? 1 : -1) * 0.115), 0.3)),
  ];
}

// 뒤 범퍼: 옆에서 돌아 나오는 파이프 두 줄, 트렁크 위의 고리, 밀어내는 기둥 넷
const RAILS = [0.84, 0.655];
const buildRearPipes = () => [
  ...[[2.0, 0.97], [2.3, 1.03]].map(([x, z], i) => loop([[x, RAILS[i] - 0.015, z], [x + 0.08, RAILS[i], 1.02], [2.48, RAILS[i], 0.97], [2.73, RAILS[i], 0.7], [2.76, RAILS[i], 0.3]], 0.09)),
  ...withTwin([pipe([[2.7, RAILS[0], 0.75], [2.7, RAILS[1], 0.75], [2.62, 0.5, 0.75]], 0.04)]),
  loop([[2.76, RAILS[1], 0.4], [2.72, 0.86, 0.4], [2.5, 1.0, 0.4], [2.2, 1.055, 0.38], [1.78, 1.15, 0.22], [1.72, 1.16, 0.12]], 0.08),
];
const POSTS = [[2.7, 0.36, 0.15], [2.6, 0.79, 0.14]];
const buildRearBlocks = () => [
  ...withTwin([
    ...POSTS.flatMap(([x, z, w]) => [boxAt(x - 0.03, 0.4, z, 0.17, 0.34, w, 0.012), boxAt(x - 0.1, 0.25, z + w * 0.62, 0.14, 0.14, 0.04)]),
    boxAt(2.76, 0.79, 0.4, 0.075, 0.13, 0.075, 0.01), ...grip(2.28, 1.045, 0.387, 0.972),
  ]),
  ...grip(1.735, 1.16, 0, 1.095), boxAt(2.66, 0.44, 0, 0.09, 0.12, 0.48, 0.015), boxAt(2.68, 0.51, 0, 0.09, 0.03, 0.3),
];
const buildRubber = () => withTwin(POSTS.map(([x, z, w]) => boxAt(x + 0.058, 0.36, z, 0.025, 0.24, w - 0.035, 0.012)));

const WORK_LAMPS = [0.215, 0.105, -0.105, -0.215];
/** 희게 켜진 등: 앞 범퍼의 작업등, 펜더 등, 탐조등 둘 */
const buildLights = ({ police }) => [
  ...WORK_LAMPS.map((z) => boxAt(-2.812, 0.765, z, 0.014, 0.036, 0.082, 0.005)),
  ...(police ? [...withTwin([[-1.65, 0.885], [1.83, 0.905]].map(([x, y]) => boxAt(x, y, 1.0, 0.09, 0.036, 0.008, 0.003))), torchLens(-0.1, TORCH, 0, 0.05), torchLens(...SPOT, 0.082)] : []),
];
const buildWorkBar = () => [
  boxAt(-2.775, 0.765, 0, 0.055, 0.065, 0.57), ...WORK_LAMPS.map((z) => boxAt(-2.8, 0.765, z, 0.02, 0.052, 0.1, 0.006)), boxAt(-2.803, 0.765, 0, 0.014, 0.03, 0.075, 0.004),
  // 표시창 둘
  attach(body.top, -0.475, noseAt(0.672), box(0.12, 0.03, 0.03, 0.006).translate(0, 0, 0.008)), attach(body.top, 0.5, tailAt(0.872), box(0.135, 0.05, 0.02, 0.008).translate(0, 0, 0.004)),
];

/** 두꺼운 강철 뚜껑을 씌운 휠 */
const steelDiscs = () => [
  ['wheels', 'steel', wheelParts(() => {
    const plate = disc([[0, -0.012], [0.05, -0.012], [0.058, 0.004], [0.088, 0.004], [0.094, -0.012], [0.196, -0.012], [0.202, -0.004], [0.214, -0.004], [0.22, -0.016], [0.24, -0.016], [0.25, 0.004], [0.27, 0.008], [0.275, -0.002], [0.275, -0.04]].toReversed(), 64);
    const teeth = Array.from({ length: 20 }, (_, i) => new THREE.BoxGeometry(0.014, 0.012, 0.018).translate(0.096, 0, -0.006).rotateZ((i / 20) * 2 * Math.PI));
    const studs = Array.from({ length: 10 }, (_, i) => new THREE.CylinderGeometry(0.009, 0.01, 0.012, 6).rotateX(Math.PI / 2).translate(0.178, 0, -0.007).rotateZ(((i + 0.5) / 10) * 2 * Math.PI));
    return [plate, ...teeth, ...studs].map((g) => finish(g, 0.4));
  })],
  ['wheel-marks', 'lime', wheelParts(() => [0.35, 1.05].map((a) => finish(new THREE.TorusGeometry(0.018, 0.0065, 8, 24).translate(0.15 * Math.cos(a), 0.15 * Math.sin(a), -0.008), 0.3)), [WHEELS[0]])],
];

/** 윗면에 넓게 붙인 그림. place 는 자리 (x, z) 를 그림 칸 안의 좌표(0~1)로 바꾼다 */
function print(name, outline, place) {
  const g = wrap(body.top, outline, { depth: 0.001, bevel: 0, lift: 0.004, detail: 0.06 });
  const [left, top, width, height] = SHEET[name];
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < p.count; i += 1) {
    const [u, v] = place(p.getX(i), p.getZ(i));
    uv.setXY(i, (left + u * width) / SHEET.size, (top + v * height) / SHEET.size);
  }
  return g;
}
/** 양쪽 옆면에 똑바로 읽히게 붙이는 그림 */
const onSides = (name, x, y, z, w, h) => [decalPlane(SHEET, name, w, h).translate(x, y, z), decalPlane(SHEET, name, w, h).rotateY(Math.PI).translate(x, y, -z)].map((g) => g.toNonIndexed());
const onWindows = (name, x, y, w, h, lift) => [sticker(body.side, name, x, y, w, h, lift), sticker(body.right, name, -x, y, w, h, lift)];
const behind = (name, x, y, z, w, h) => decalPlane(SHEET, name, w, h).rotateY(Math.PI / 2).translate(x, y, z).toNonIndexed();

/** 경찰차가 아니어도 붙어 있는 표시: 표시창 번호, 장갑판과 옆창 판의 주의 딱지 */
const buildMarks = () => [
  sticker(body.top, 'unit', -0.475, noseAt(0.672), 0.085, 0.024, 0.0245), sticker(body.top, 'unit', 0.5, tailAt(0.872), 0.115, 0.0366, 0.0155, Math.PI),
  ...onSides('warning', 1.8, 0.33, SIDE + 0.0275, 0.075, 0.0225), ...onWindows('stand-clear', 0.33, 1.3, 0.17, 0.047, 0.0315), ...onWindows('caution', 0.33, 1.1, 0.07, 0.026, 0.0315),
];
const buildPoliceMarks = () => [
  print('trunk', rect(-0.6, 0.6, topAt(1.8), topAt(2.34)), (x, z) => [(0.6 - z) / 1.2, (x - 1.78) / 0.58]),
  print('roof-code', rect(-0.42, 0.42, topAt(0.1), topAt(0.87)), (x, z) => [(0.87 - x) / 0.84, (0.42 - z) / 0.84]),
  ...onSides('police', 1.81, 0.655, SIDE + 0.0165, 0.33, 0.066), ...onSides('stand-clear', 1.79, 0.245, SIDE + 0.0275, 0.23, 0.064), ...onSides('shield', 2.175, 0.335, SIDE + 0.0215, 0.09, 0.106),
  ...onWindows('police', -0.09, 0.932, 0.24, 0.048, 0.0235), ...onWindows('shield', -0.27, 0.932, 0.045, 0.053, 0.0235),
  ...onSides('caution', -0.7, 0.8, 1.0415, 0.07, 0.026),
  behind('stand-clear', 2.7065, 0.44, 0, 0.3, 0.083),
];

/**
 * 인포서와 그 변형의 모양
 * @param {{ police?: boolean, vents?: boolean, badges?: () => THREE.BufferGeometry[] } & Parameters<typeof runHella>[3]} [options]
 *   police 는 경광등, 탐조등, 앞문의 경찰 판, 등 상자, 글자를 달지, vents 는 뒷문 손잡이를 바람구멍 판으로 덮을지, badges 는 그 차에만 붙는 표시
 */
export function enforcerLook({ police = true, vents = true, badges = () => [], wheels = steelDiscs, ...look } = {}) {
  const kit = { police };
  return {
    wheels, ...look,
    trim: {
      ...VOYAGE.trim, gadget: 0.115, hose: [[-2.74, 0.5, -0.12], [-2.8, 0.49, -0.12], [-2.81, 0.43, -0.11], [-2.81, 0.35, -0.08], [-2.79, 0.31, 0.0]],
      trunkWell: false, roofGear: () => [], badges: () => [...buildMarks(), ...(police ? buildPoliceMarks() : []), ...badges()],
    },
    swap: {
      headlight: VOYAGE.swap.headlight, taillights: VOYAGE.swap.taillights, reverse: VOYAGE.swap.reverse, 'tail-ribs': VOYAGE.swap['tail-ribs'],
      ...(police ? { mirrors: buildMirrors, 'front-doors': (list) => [...list, ...buildWindowSurround()] } : {}),
      handles: (list) => (vents ? list.slice(0, 4) : list), // 뒷문 손잡이는 바람구멍 판이 덮는다
      black: (list) => [...list, ...(vents ? buildVentSlots() : []), ...buildRubber(), ...buildWorkBar()],
    },
    extra: () => [
      ...VOYAGE.extra().filter(([name]) => name === 'tail-panel'),
      ['guard-plates', 'steel', buildGuardPlates()], ['guard-pipes', 'bar', buildGuardPipes()],
      ['clamps', 'steel', withTwin(grip(-2.24, 1.005, 0.333, roofY(-2.24, 0.333)))],
      ['armor-pipes', 'bar', buildArmorPipes()], ['armor', 'armor', buildArmor(kit)], ['bolts', 'bolt', buildBolts(kit)], ...(vents ? [['vent-plates', 'handle', buildVentPlate()]] : []),
      ['mesh', 'armor', [mesh(WINDSHIELD), mesh(BACKLIGHT)]], ['mesh-frames', 'armor', [...meshFrame(WINDSHIELD), ...meshFrame(BACKLIGHT)]],
      ['siren-case', 'black', buildSirenCase(kit)],
      ...(police ? [['siren-red', 'siren-red', lensCells('red')], ['siren-blue', 'siren-blue', lensCells('blue')], ['siren-cage', 'bolt', buildCage()]] : []),
      ['roof-rack', 'steel', buildRoofRack(kit)], ...(police ? [['spotlights', 'armor', [torch(-0.1, TORCH, 0, 0.05, 0.42), ...buildSpotlight()]]] : []),
      ['rear-pipes', 'bar', buildRearPipes()], ['rear-blocks', 'armor', buildRearBlocks()], ['lights', 'white', buildLights(kit)],
    ],
  };
}
export const LOOK = enforcerLook({ paint: { doors: 'doors', mirrors: 'doors' }, dust: { strength: 0.6, tint: [0.62, 0.48, 0.36] } });

await runHella(import.meta.url, 'hella-enforcer', buildEnforcerTextures, LOOK);
