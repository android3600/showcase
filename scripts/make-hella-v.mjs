// V의 헬라 만들기: 기본 헬라에 깊은 휠과 펜더 덧판을 달고, 뒤 범퍼 대신 연두색 관과 전선을 묶는다
// 게임 화면의 앞, 옆, 뒤, 위 모습을 보고 맞췄다. 왼쪽 뒤에만 소음기가 나와 있다. npm run make:hella-v 로 다시 뽑는다.
import * as THREE from 'three';
import { attach, disc, hose, withTwin, wrap } from './car-tools.mjs';
import { ARCH, AXLE, LIVERY_UV, SHEET, WHEELS } from './hella-textures.mjs';
import { buildVTextures } from './hella-v-textures.mjs';
import { body, box, boxAt, buildTailCorners, bumperAt, coat, film, rect, runHella, skirt, slash, sticker, tailAt, topAt, wheelParts } from './make-hella.mjs';
import { decalPlane, finish } from './model-tools.mjs';

const TRACK = 0.985; // 바퀴가 옆으로 더 나와 있다
const range = (count) => Array.from({ length: count }, (_, i) => i);

/** 단면을 차례로 이은 덩어리. 단면마다 점의 수가 같다 */
function loft(sections, tile = 1) {
  const count = sections[0].length;
  const points = [];
  for (const [a, b] of sections.slice(1).map((next, i) => [sections[i], next])) {
    for (const i of range(count)) {
      const j = (i + 1) % count;
      points.push(a[i], a[j], b[i], b[i], a[j], b[j]);
    }
  }
  const [first, last] = [sections[0], sections.at(-1)];
  for (let i = 1; i < count - 1; i += 1) points.push(first[0], first[i + 1], first[i], last[0], last[i], last[i + 1]);
  // 부피가 음수이면 면이 안쪽을 보고 있으므로 뒤집는다
  let volume = 0;
  for (let i = 0; i < points.length; i += 3) volume += points[i].dot(points[i + 1].clone().cross(points[i + 2]));
  if (volume < 0) for (let i = 0; i < points.length; i += 3) [points[i], points[i + 1]] = [points[i + 1], points[i]];
  return finish(new THREE.BufferGeometry().setFromPoints(points), tile);
}

/** 위에서 본 윤곽 [x, z] 을 눕힌 판 */
function plate(outline, y, thickness) {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  return finish(new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0), 0.6);
}
const bolt = (radius, height, sides = 6) => finish(new THREE.CylinderGeometry(radius * 0.92, radius, height, sides).rotateX(Math.PI / 2), 0.3);

/** 바퀴 위에 덧댄 판의 바깥 윤곽: 어깨가 살짝 각진 둥근 활 */
const flareReach = (a) => 0.482 + 0.012 * Math.cos(4 * a + Math.PI);
const flarePoint = (x, a, r, out) => {
  const [px, py] = [x + r * Math.cos(a), AXLE + r * Math.sin(a)];
  const p = body.side(px, py);
  // 앞뒤 모서리에서 차체가 안쪽으로 꺾여도 덧판은 바퀴를 덮는다
  return new THREE.Vector3(px, py, out > 0.03 ? Math.max(p.z + out, 0.985) : p.z + out);
};
const FLARE_ENDS = [0.33, Math.PI - 0.33];
function buildFlares() {
  const [from, to] = FLARE_ENDS;
  return withTwin(WHEELS.map((x) => loft(range(41).map((i) => {
    const a = THREE.MathUtils.lerp(from, to, i / 40);
    const far = flareReach(a);
    return [[far, -0.012], [far, 0.01], [ARCH + 0.004, 0.06], [ARCH - 0.022, 0.066], [ARCH - 0.032, 0.05], [ARCH - 0.02, -0.012]].map(([r, out]) => flarePoint(x, a, r, out));
  }))));
}
/** 덧판을 박은 볼트와 그 둘레의 우묵한 자리 */
const flareBolts = (make) => withTwin(WHEELS.flatMap((x) => [0.5, 0.95, 1.36, 1.78, 2.19, 2.64].map((a) => {
  const r = ARCH + 0.022;
  const at = flarePoint(x, a, r, 0.045);
  const out = new THREE.Vector3(Math.cos(a) * 0.75, Math.sin(a) * 0.75, 1).normalize();
  return make().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), out)).translate(at.x, at.y, at.z - 0.002);
})));

/** 넓적한 타이어. 트레드에 비스듬한 골이 있다 */
const WIDTH = 0.3;
const buildTires = () => wheelParts(() => {
  const r = 0.346;
  const shell = disc([[0.258, -0.025], [0.268, -0.002], [0.288, 0.01], [0.314, 0.009], [0.332, -0.004], [r, -0.03], [r, -WIDTH + 0.03], [0.335, -WIDTH + 0.01], [0.258, -WIDTH]].toReversed(), 72);
  const block = (i, z, skew) => new THREE.BoxGeometry(0.02, 0.0225, 0.098).rotateX(skew).translate(0.3448, 0, z).rotateZ((i / 60) * 2 * Math.PI);
  const shoulder = (i) => new THREE.BoxGeometry(0.018, 0.02, 0.016).translate(0.334, 0, -0.012).rotateZ(((i + 0.5) / 60) * 2 * Math.PI);
  return [shell, ...range(60).flatMap((i) => [block(i, -0.09, 0.3), block(i, -0.212, -0.3), shoulder(i)])].map((g) => finish(g, 0.3));
}, WHEELS, TRACK);

/** 깊이 파인 은빛 휠. 가운데 검은 원판에 금빛 너트 여덟 개와 붉은 뚜껑이 있다 */
const deepWheels = () => {
  const parts = (make) => wheelParts(make, WHEELS, TRACK);
  const spin = (count, make) => range(count).map((i) => make().rotateZ((i / count) * 2 * Math.PI));
  return [
    ['wheels', 'dish', parts(() => [
      finish(disc([[0.15, -0.135], [0.186, -0.128], [0.192, -0.1], [0.206, -0.094], [0.216, -0.085], [0.232, -0.03], [0.24, -0.008], [0.25, 0.007], [0.262, 0.009], [0.271, 0.001], [0.271, -0.03]].toReversed(), 72), 0.4),
      // 안쪽 턱의 잔 돌기
      ...spin(84, () => new THREE.BoxGeometry(0.01, 0.007, 0.01).translate(0.2, 0, -0.095)).map((g) => finish(g, 0.4)),
    ])],
    ['hubs', 'hub', parts(() => [
      finish(disc([[0, -0.092], [0.05, -0.092], [0.062, -0.104], [0.118, -0.104], [0.142, -0.094], [0.152, -0.098], [0.158, -0.14]].toReversed(), 56), 0.4),
      // 너트마다 눈물 모양의 턱
      ...spin(8, () => finish(new THREE.TorusGeometry(0.0185, 0.005, 6, 14).scale(1.25, 1, 1).translate(0.094, 0, -0.103), 0.3)),
    ])],
    ['nuts', 'nut', parts(() => spin(8, () => bolt(0.0135, 0.024).translate(0.091, 0, -0.092)))],
    ['caps', 'cap', parts(() => [bolt(0.034, 0.03, 8).translate(0, 0, -0.08), finish(new THREE.TorusGeometry(0.02, 0.005, 8, 28).translate(0, 0, -0.065), 0.3)])],
    ['wheel-back', 'black', parts(() => [finish(disc([[0, -0.15], [0.262, -0.15]].toReversed(), 40), 0.4)])],
  ];
};

/** 트렁크 끝에서 치켜 올라간 날개와 뒤 유리 위의 차양 */
function buildSpoilers() {
  const up = (z, x, forward, height) => body.top(z, topAt(x)).add(new THREE.Vector3(forward, height, 0));
  const reach = body.half(topAt(2.3)) + 0.02;
  const lip = range(21).map((i) => {
    const z = THREE.MathUtils.lerp(-reach, reach, i / 20);
    const end = 1 - 0.35 * Math.max(0, Math.abs(z / reach) - 0.9) / 0.1;
    return [up(z, 2.18, 0, -0.012), up(z, 2.2, 0, 0.006), up(z, 2.34, 0.075 * end, 0.062 * end), up(z, 2.34, 0.085 * end, 0.034 * end), up(z, 2.35, 0.02, -0.02)];
  });
  const visor = range(17).map((i) => {
    const z = THREE.MathUtils.lerp(-0.585, 0.585, i / 16);
    return [up(z, 0.95, 0, -0.008), up(z, 0.955, 0, 0.014), up(z, 1.12, 0.02, 0.052), up(z, 1.13, 0.025, 0.036), up(z, 1.06, 0, 0.004)];
  });
  return [loft(lip), loft(visor), ...withTwin([loft([0.575, 0.605].map((z) => [up(z, 0.96, 0, -0.01), up(z, 0.96, 0, 0.014), up(z, 1.12, 0.02, 0.05), up(z, 1.3, 0, -0.01)]))])];
}

/** 지붕 가운데의 솟은 판과 앞쪽 오른편의 상자 */
const RIDGE = [[-0.195, -0.4], [0.195, -0.4], [0.195, 0.93], [-0.195, 0.93]];
const buildRidge = () => [wrap(body.top, RIDGE.map(([z, x]) => [z, topAt(x)]), { lift: 0.014, depth: 0.03, bevel: 0.006, tile: 1.6 })];
const buildRoofBox = () => {
  const on = (z, x, g) => attach(body.top, z, topAt(x), g);
  return [
    on(-0.4, -0.33, box(0.34, 0.17, 0.062, 0.022).translate(0, 0, 0.022)), on(-0.4, -0.425, box(0.3, 0.03, 0.045, 0.012).translate(0, 0, 0.02)),
    ...range(4).map((i) => on(-0.33, -0.36 + i * 0.022, box(0.09, 0.009, 0.01, 0.003).translate(0, 0, 0.054))),
    hose([[-0.35, -0.24], [-0.33, -0.215], [-0.27, -0.215], [-0.2, -0.235]].map(([z, x]) => body.top(z, topAt(x)).add(new THREE.Vector3(0, 0.018, 0))), 0.008, { sides: 8 }),
  ];
};

/** 앞 범퍼의 흰 고리 일곱 개 */
const RINGS = range(7).map((i) => 0.24 - i * 0.085);
const buildRings = () => RINGS.map((z) => attach(skirt.top, z, bumperAt(0.578), finish(new THREE.TorusGeometry(0.032, 0.0062, 10, 36), 0.3).translate(0, 0, 0.004)));
const buildRingHoles = () => RINGS.map((z) => attach(skirt.top, z, bumperAt(0.578), finish(new THREE.CircleGeometry(0.031, 32).translate(0, 0, 0.0025), 0.3)));

/** 앞 범퍼 밑과 문턱 앞뒤의 얇은 날개 */
const buildLips = () => withTwin([
  plate([[-2.62, 0.42], [-2.68, 0.52], [-2.56, 0.84], [-2.2, 0.955], [-2.14, 0.95], [-2.14, 0.42]], 0.155, 0.016),
  // 날개를 범퍼 밑에 매단 받침
  plate([[-2.56, 0.45], [-2.57, 0.6], [-2.47, 0.76], [-2.2, 0.86], [-2.15, 0.85], [-2.15, 0.45]], 0.165, 0.1),
  boxAt(-2.25, 0.18, 0.932, 0.13, 0.042, 0.03, 0.004),
  plate([[-1.17, 0.8], [-1.17, 0.975], [-0.78, 0.95], [-0.62, 0.8]], 0.168, 0.014),
  plate([[1.19, 0.8], [1.19, 0.975], [0.8, 0.95], [0.64, 0.8]], 0.168, 0.014),
]);

/** 왼쪽 뒤 옆면에 뚫린 구멍. 여기서 소음기로 가는 관이 나온다 */
const VENT = [[1.655, 1.018], [1.83, 1.012], [1.905, 0.978], [1.85, 0.926], [1.735, 0.922], [1.685, 0.955]];
const MUFFLER = [[2.1, 0.925, 0.905], [2.46, 0.9, 0.885]];
/** 두 점 사이에 눕힌 둥근 통. 단면은 [길이 비율, 반지름] */
function drum(from, to, profile) {
  const [a, b] = [from, to].map((p) => new THREE.Vector3(...p));
  const g = new THREE.LatheGeometry(profile.map(([t, r]) => new THREE.Vector2(r, t * a.distanceTo(b))), 32);
  return finish(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate(...from), 0.4);
}
const ball = (x, y, z, radius) => finish(new THREE.SphereGeometry(radius, 20, 14), 0.3).translate(x, y, z);
const buildMuffler = () => [
  drum(...MUFFLER, [[0, 0], [0, 0.034], [0.05, 0.036], [0.06, 0.049], [0.3, 0.049], [0.31, 0.045], [0.92, 0.045], [0.93, 0.05], [1, 0.05], [1, 0]]),
  drum([1.79, 0.985, 0.835], [1.865, 0.968, 0.89], [[0, 0], [0, 0.034], [0.6, 0.036], [0.62, 0.028], [1, 0.028], [1, 0]]), ball(1.785, 0.985, 0.84, 0.036),
];
const buildPipe = () => [hose([[1.84, 0.972, 0.88], [1.89, 0.95, 0.905], [1.935, 0.915, 0.915], [1.99, 0.905, 0.915], [2.04, 0.925, 0.91], [2.12, 0.925, 0.905]], 0.0225, { sides: 18, tile: 0.12 })];
const buildValve = () => [ball(1.735, 0.975, 0.835, 0.032), drum([1.72, 0.97, 0.835], [1.77, 0.985, 0.85], [[0, 0], [0, 0.02], [1, 0.02], [1, 0]])];

/** 뒤 범퍼가 있던 자리: 검은 가로 보, 등 상자, 굵은 배기관 네 개 */
const PIPES = [0.62, 0.49, -0.49, -0.62];
const LAMPS = [-0.1, -0.215, -0.33];
const buildBeam = () => [
  boxAt(2.485, 0.505, 0, 0.08, 0.1, 1.62, 0.012), boxAt(2.36, 0.46, 0, 0.2, 0.2, 1.3, 0.02),
  ...[0.65, 0.53, -0.6].map((z) => ball(2.527, 0.51, z, 0.017)),
  ...LAMPS.map((z) => boxAt(2.624, 0.405, z, 0.02, 0.078, 0.1, 0.012)), boxAt(2.62, 0.4, 0.02, 0.014, 0.034, 0.12, 0.008),
  // 소음기 끝의 검은 상자와 아래로 도는 관
  boxAt(2.5, 0.83, 0.875, 0.075, 0.19, 0.075, 0.014), hose([[2.5, 0.75, 0.88], [2.55, 0.66, 0.885], [2.56, 0.55, 0.86], [2.53, 0.47, 0.8]], 0.016, { sides: 12 }),
];
const buildExhausts = () => PIPES.map((z) => {
  const g = disc([[0, -0.12], [0.041, -0.12], [0.044, -0.002], [0.048, 0.002], [0.052, -0.002], [0.052, -0.42]].toReversed(), 32);
  return finish(g.rotateY(Math.PI / 2).translate(2.62, 0.335, z), 0.4);
});
const buildLampBox = () => [boxAt(2.575, 0.405, -0.12, 0.09, 0.1, 0.56, 0.01)];
const buildLamps = () => [
  ...LAMPS.map((z) => boxAt(2.632, 0.405, z, 0.016, 0.048, 0.07, 0.008)),
  // 뒷면 왼쪽의 비스듬한 등 다섯 칸
  ...range(5).map((i) => slash(0.525 - i * 0.082)),
];

/** 칠이 벗겨진 연두색 관: 가운데가 처진 가로 관, 옆으로 나온 두 줄, 그 둘을 묶는 고리 */
const buildLime = () => [
  hose([[2.3, 0.43, 0.83], [2.575, 0.43, 0.79], [2.585, 0.43, 0.47], [2.59, 0.325, 0.4], [2.59, 0.325, -0.4], [2.585, 0.43, -0.47], [2.575, 0.43, -0.79], [2.3, 0.43, -0.83]], 0.032, { bend: 0.05, sides: 12, tile: 0.4 }),
  ...withTwin([
    hose([[2.07, 0.43, 0.845], [2.42, 0.43, 0.845]], 0.029, { sides: 12, tile: 0.4 }), hose([[2.05, 0.335, 0.845], [2.42, 0.335, 0.845]], 0.029, { sides: 12, tile: 0.4 }),
    hose([[2.12, 0.52, 0.845], [2.14, 0.31, 0.845]], 0.022, { sides: 14, tile: 0.4 }), ...[0.43, 0.335].map((y) => drum([2.1, y, 0.845], [2.16, y, 0.845], [[0, 0], [0, 0.04], [1, 0.04], [1, 0]])),
    hose([[2.5, 0.35, 0.8], [2.62, 0.35, 0.8]], 0.03, { sides: 12, tile: 0.4 }),
  ]),
];

/** 뒤 모서리에 덧댄 쇠판. 볼트가 박혀 있고 뒤로 갈수록 벌어진다 */
const GUARD = [[2.66, 0.6], [2.38, 0.555], [2.37, 0.43], [2.2, 0.35], [2.32, 0.285], [2.52, 0.31], [2.635, 0.47]];
const onGuard = (g) => g.translate(-2.4, 0, 0).rotateY(-0.13).translate(2.4, 0, 0.885);
const buildGuards = () => withTwin([
  onGuard(finish(new THREE.ExtrudeGeometry(new THREE.Shape(GUARD.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.008, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1 }), 0.4)),
  // 눌러 새긴 두 줄
  ...[[2.42, 2.5], [2.5, 2.57]].map(([a, b]) => onGuard(hose([[a, 0.5, 0.01], [b, 0.4, 0.01]], 0.006, { sides: 8 }))),
]);
const buildGuardBolts = () => withTwin([[2.625, 0.575], [2.4, 0.535], [2.26, 0.345], [2.34, 0.31], [2.5, 0.335], [2.6, 0.47]].map(([x, y]) => onGuard(bolt(0.012, 0.012).translate(x, y, 0.015))));

/** 뒷면을 가로지르는 주황색 관과 가죽으로 싼 묶음, 그 끝에서 이어지는 전선 */
const TUBE = { x: 2.565, y: 0.592 };
const buildOrange = () => [drum([TUBE.x, TUBE.y, 0.16], [TUBE.x, TUBE.y - 0.006, -0.67], [[0, 0], [0, 0.036], [1, 0.036], [1, 0]]), hose([[2.53, 0.76, 0.87], [2.59, 0.7, 0.885], [2.6, 0.6, 0.86], [2.57, 0.55, 0.79]], 0.014, { sides: 12 })];
const buildLeather = () => [
  loft(range(17).map((i) => {
    const t = i / 16;
    const r = 0.04 + 0.018 * Math.sin(Math.min(1, t * 1.5) * Math.PI) + 0.004 * Math.sin(t * 19);
    return range(18).map((k) => { const a = (k / 18) * 2 * Math.PI; return new THREE.Vector3(TUBE.x - 0.004 + r * 0.8 * Math.cos(a), TUBE.y - 0.012 * Math.sin(t * Math.PI) + r * Math.sin(a), 0.15 + t * 0.62); });
  }), 0.3),
  // 관을 보에 동여맨 띠
  ...[-0.39, -0.5, -0.56, -0.615].map((z, i) => drum([TUBE.x, TUBE.y, z], [TUBE.x, TUBE.y, z - 0.036], [[0, 0], [0, 0.0395], [1, 0.0395], [1, 0]]).applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, i * 0.001))),
  ...[-0.408, -0.518, -0.578].map((z) => boxAt(2.529, 0.52, z, 0.012, 0.12, 0.036, 0.003)), boxAt(2.529, 0.5, -0.33, 0.01, 0.1, 0.05, 0.003), boxAt(2.6, 0.33, -0.31, 0.08, 0.08, 0.036, 0.004),
];
const buildClamps = () => [
  ...[-0.35, -0.462, -0.65].map((z) => drum([TUBE.x, TUBE.y, z], [TUBE.x, TUBE.y, z - 0.022], [[0, 0], [0, 0.041], [1, 0.041], [1, 0]])),
  ...[0.62, 0.45, 0.3].map((z) => ball(TUBE.x + 0.038, TUBE.y - 0.018, z, 0.0095)),
];
const buildGreen = () => [
  hose([[TUBE.x, TUBE.y - 0.006, -0.66], [2.56, 0.59, -0.74], [2.52, 0.585, -0.81], [2.42, 0.55, -0.82]], 0.03, { sides: 16 }),
  hose([[2.52, 0.88, 0.89], [2.6, 0.87, 0.9], [2.635, 0.78, 0.905], [2.635, 0.63, 0.895], [2.6, 0.54, 0.85], [2.57, 0.58, 0.76]], 0.013, { sides: 12 }),
];

/** 짙은 뒷면 판, 숫자판의 틀, 오른쪽의 납작한 등 */
const buildPanel = () => {
  const [high, low] = [tailAt(0.79), tailAt(0.655)];
  return [
    wrap(body.top, [[-body.half(high) + 0.055, high], [body.half(high) - 0.055, high], [body.half(low) - 0.05, low], [-body.half(low) + 0.05, low]], { lift: 0.012, depth: 0.02, bevel: 0.004, detail: 0.06 }),
    attach(body.top, 0.5, tailAt(0.858), box(0.125, 0.052, 0.018, 0.008)), wrap(body.top, rect(-0.6, -0.33, tailAt(0.835), tailAt(0.8)), { lift: 0.01, depth: 0.02, bevel: 0.004 }),
  ];
};

/** 계기판 위의 흰 장치와 불도그 인형 */
const buildDashBox = () => [boxAt(-0.96, 1.02, -0.07, 0.13, 0.085, 0.21, 0.014)];
const buildBulldog = () => {
  const [x, y, z] = [-0.9, 0.975, 0.115];
  return [
    boxAt(x, y + 0.004, z, 0.06, 0.014, 0.07, 0.005), ball(x, y + 0.035, z, 0.024), ball(x, y + 0.082, z, 0.033), boxAt(x + 0.026, y + 0.07, z, 0.026, 0.026, 0.042, 0.01),
    ...[1, -1].map((side) => finish(new THREE.ConeGeometry(0.011, 0.034, 10), 0.2).translate(x, y + 0.124, z + side * 0.02)),
  ];
};

/** 지붕 그림을 옮기는 막. 가운데는 솟은 판 위에, 양옆은 지붕 위에 붙인다 */
const buildRoofFilm = () => [
  film(body.top, RIDGE.map(([z, x]) => [z * 0.96, topAt(x < 0 ? -0.38 : 0.91)]), { lift: 0.0155 }),
  ...[1, -1].map((side) => { const [a, b] = [0.2, 0.6].map((z) => side * z); return film(body.top, rect(Math.min(a, b), Math.max(a, b), topAt(side < 0 ? -0.2 : -0.5), topAt(0.93)), { lift: 0.002 }); }),
].map((g) => coat(g, LIVERY_UV.roof));

const nothing = () => [];
export const LOOK = {
  stripped: true, vent: VENT, wheels: deepWheels, paint: { roof: 'roof', mirrors: 'mirror' }, dust: { strength: 0.35, tint: [1.1, 0.95, 0.78] },
  trim: { exhausts: [], mounts: [], roofGear: buildRoofBox, badges: nothing },
  swap: { tires: buildTires, chrome: nothing, 'tail-ribs': nothing, taillights: buildTailCorners, reverse: buildLamps },
  extra: () => [
    ['flares', 'flare', buildFlares()], ['lips', 'hub', buildLips()], ['flare-bolts', 'black', flareBolts(() => finish(new THREE.SphereGeometry(0.0125, 10, 6).scale(1, 1, 0.6), 0.3))],
    ['spoilers', 'flare', buildSpoilers()], ['ridge', 'roof', buildRidge()],
    ['rings', 'frame', [...buildRings(), ...buildDashBox()]], ['ring-holes', 'black', buildRingHoles()],
    ['muffler', 'dish', buildMuffler()], ['pipe', 'leather', [...buildPipe(), ...buildLeather()]], ['valve', 'cap', buildValve()],
    ['beam', 'black', buildBeam()], ['exhausts', 'grille', buildExhausts()], ['lamp-box', 'grille', buildLampBox()], ['lime-bars', 'lime', buildLime()],
    ['guards', 'steel', [...buildGuards(), ...buildClamps()]], ['guard-bolts', 'black', buildGuardBolts()], ['orange-tube', 'orange', buildOrange()], ['green-hoses', 'green', buildGreen()],
    ['tail-panel', 'panel', buildPanel()], ['bulldog', 'leather', buildBulldog()],
    ['side-markers', 'amber', withTwin([attach(body.side, 2.2, 0.56, box(0.09, 0.045, 0.022, 0.01))])],
  ],
  overlay: () => [
    ...buildRoofFilm(), sticker(body.top, 'sign', 0.5, tailAt(0.858), 0.1, 0.032, 0.0098, Math.PI),
    // 앞 날개 옆의 파란 딱지
    ...[1, -1].map((side) => decalPlane(SHEET, 'badge', 0.11, 0.033).rotateY(side > 0 ? 0 : Math.PI).translate(-2.25, 0.18, side * 0.9475).toNonIndexed()),
  ],
};

await runHella(import.meta.url, 'hella-v', buildVTextures, LOOK);
