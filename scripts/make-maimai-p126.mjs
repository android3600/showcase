// 마키가이 마이마이 P126 모델 만들기: 마이마이의 상위 모델을 models/maimai-p126.glb 로 내보낸다
// E126 과 같은 윗몸에 비스듬한 앞뒤 범퍼, 막대 전조등, 여섯 갈래 휠, 밝은 실내를 단다. 앞과 옆은 게임 화면을 보고 맞췄고, 뒷면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:maimai-p126 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { attach, createHull, disc, hose, soil, withTwin, wrap } from './car-tools.mjs';
import {
  across, box, boxAt, buildFloor, buildGlass, buildLower, buildTire, buildTrim, buildWells, buildWipers, cab, cabSide,
  DETAIL, door, FUEL, HATCH, RADIUS, split, strip, TRACK, tubWidth, wheelParts, WHEELS,
} from './make-maimai.mjs';
import { buildMaimaiP126Textures, SHEET } from './maimai-p126-textures.mjs';
import { decalPlane, finish, shade, writeModel } from './model-tools.mjs';

/** 앞뒤가 비스듬히 튀어나온 아랫몸. 6번과 7번 꼭짓점은 E126 과 같은 턱이다 */
const lower = createHull([[-1.25, 0.25], [-1.43, 0.28, 0.03], [-1.5, 0.42], [-1.55, 0.515, 0.02], [-1.562, 0.57, 0.024], [-1.43, 0.725, 0.03], [-1.3, split(-1.3) - 0.003, 0.05],
  [1.36, split(1.36) - 0.003, 0.03], [1.47, 0.6, 0.02], [1.57, 0.5, 0.02], [1.555, 0.445, 0.02], [1.45, 0.28, 0.03], [1.25, 0.26]], tubWidth, 0.026, 0.004);
/** 검은 앞뒤 범퍼가 시작되는 자리 */
const [FRONT, REAR] = [lower.at(2.6), lower.at(10.3)];
const BAR = { x: -1.405, y: 0.788, radius: 0.036 };

/** 윗면에서 z 로 a 와 b 사이인 띠. a, b 는 폭의 절반에서 뺀 길이 */
function lane(from, to, a, b) {
  const line = Array.from({ length: 13 }, (_, i) => THREE.MathUtils.lerp(from, to, i / 12));
  return [...line.map((s) => [cab.half(s) - a, s]), ...line.toReversed().map((s) => [cab.half(s) - b, s])];
}

function buildBody() {
  const side = cabSide(false);
  const deck = [cab.at(4) + 0.5, cab.at(6) - 0.03];
  const hood = [cab.at(1) - 0.035, cab.at(1.74)];
  return [
    ...withTwin([side, door(), strip(cab, cab.at(0.38), cab.at(7))]),
    // 양옆 기둥보다 조금 낮은 앞 덮개
    wrap(cab.top, across(cab, ...hood, 0.095), { lift: -0.007, detail: DETAIL }),
    ...withTwin([wrap(cab.top, lane(...hood, 0, 0.088), { detail: DETAIL })]),
    wrap(cab.top, across(cab, cab.at(3) - 0.1, cab.at(4) + 0.035), { detail: DETAIL, back: true }),
    wrap(cab.top, across(cab, ...deck), { detail: 0.08, back: true }),
    wrap(cab.top, across(cab, cab.at(6) - 0.022, cab.at(7)), { detail: DETAIL, back: true }),
    ...Array.from({ length: 7 }, (_, i) => {
      const s = deck[0] + 0.075 + i * 0.045;
      return wrap(cab.top, across(cab, s, s + 0.026, 0.07, 1), { depth: 0.012, lift: 0.01, bevel: 0.004, detail: 0.09 });
    }),
    // 앞바퀴 위 덮개에 새긴 팔각 테두리 둘과 빗금
    ...withTwin([
      outline(HATCH, 0.009), outline(octagon(-1.147, 0.823, 0.026, 0.046), 0.007), outline(octagon(-1.01, 0.825, 0.078, 0.046), 0.007),
      wrap(cab.side, [[-1.166, 0.793], [-1.158, 0.79], [-1.128, 0.853], [-1.136, 0.856]], { depth: 0.012, lift: 0.007, bevel: 0.002 }),
    ]),
    // 문턱 밑의 붉은 띠
    ...withTwin([boxAt(-0.05, 0.252, 0.645, 0.74, 0.03, 0.07, 0.006)]),
  ];
}

const octagon = (x, y, w, h, cut = 0.018) => [[-w, cut - h], [cut - w, -h], [w - cut, -h], [w, cut - h], [w, h - cut], [w - cut, h], [cut - w, h], [-w, h - cut]].map(([a, b]) => [x + a, y + b]);
/** 윤곽을 따라 도는 얇은 테두리 */
function outline(points, width) {
  const middle = points.reduce(([a, b], [x, y]) => [a + x / points.length, b + y / points.length], [0, 0]);
  const inner = points.map((p) => p.map((v, k) => v - Math.sign(v - middle[k]) * width));
  return wrap(cab.side, points, { holes: [inner], depth: 0.012, lift: 0.007, bevel: 0.002 });
}

/** 범퍼 아래쪽에서 옆으로 돌아가는 검은 모서리. 바퀴 쪽으로 갈수록 낮아진다 */
const corner = (from, to, foot) => wrap(lower.side, [...lower.rim(from, to, 16), foot], { depth: 0.035, detail: DETAIL });

function buildBlack() {
  const handle = [[-0.3, 0.598], [-0.25, 0.568], [0.07, 0.568], [0.088, 0.58], [0.08, 0.622], [0.06, 0.632], [-0.27, 0.632]];
  const twins = [
    wrap(lower.side, handle, { depth: 0.045, lift: 0.036, bevel: 0.01 }),
    ...[0.588, 0.6, 0.612].flatMap((y) => Array.from({ length: 13 }, (_, i) => attach(lower.side, -0.23 + i * 0.023 + (y === 0.6 ? 0.011 : 0), y, finish(new THREE.BoxGeometry(0.009, 0.005, 0.006), 0.6).translate(0, 0, 0.037)))),
    // 앞 옆 등을 받치는 쐐기
    wrap(lower.side, [[-1.17, 0.612], [-0.95, 0.612], [-0.915, 0.64], [-0.93, 0.668], [-1.17, 0.668]], { depth: 0.02, lift: 0.006, bevel: 0.003 }),
    attach(lower.side, -1.05, 0.641, box(0.13, 0.042, 0.03, 0.008).translate(0, 0, 0.014)),
    corner(0, FRONT, [-1.282, 0.303]), corner(REAR, lower.at(12), [1.195, 0.303]),
    strip(lower, 0, FRONT), strip(lower, REAR, lower.at(12)),
    ...buildWells(),
    wrap(cab.side, FUEL, { depth: 0.02, lift: -0.02, bevel: 0.002 }),
    // 거울 대신 달린 카메라
    boxAt(-0.8, 0.995, 0.745, 0.075, 0.034, 0.09), boxAt(-0.785, 0.995, 0.8, 0.12, 0.068, 0.05, 0.01),
    boxAt(-0.05, 0.25, 0.6, 1, 0.08, 0.12, 0.01),
  ];
  const roof = [cab.top, -0.2, THREE.MathUtils.lerp(cab.at(3), cab.at(4), 0.02)];
  return [
    ...withTwin(twins), ...buildFloor(), ...buildWipers(),
    wrap(lower.top, across(lower, 0, FRONT), { detail: DETAIL }), wrap(lower.top, across(lower, REAR, lower.at(12)), { detail: DETAIL }),
    // 막대 전조등과 그 뒤의 어두운 홈
    boxAt(-1.33, 0.785, 0, 0.05, 0.17, 1.08), barPiece(BAR.radius, -0.5, 0.53), barPiece(BAR.radius + 0.006, -0.5, -0.38), barPiece(BAR.radius + 0.005, 0.41, 0.53),
    // 앞 오른쪽 모서리에 세운 등 상자
    ...lampBox(box(0.12, 0.31, 0.15, 0.018)), ...[-0.13, 0, 0.13].flatMap((y) => lampBox(box(0.13, 0.035, 0.158, 0.008).translate(0, y, 0))),
    // 번호판 받침
    boxAt(-1.525, 0.465, 0.06, 0.05, 0.03, 0.27, 0.008), boxAt(1.535, 0.42, 0, 0.05, 0.03, 0.27, 0.008),
    // 지붕 앞 가장자리의 카메라 장치
    attach(...roof, box(0.32, 0.18, 0.03, 0.012).translate(0, 0, 0.014)), attach(...roof, box(0.15, 0.12, 0.055, 0.018).translate(0.02, 0, 0.045)),
    // 뒷면을 가로지르는 등 자리
    wrap(cab.top, across(cab, cab.at(6.07), cab.at(6.33), 0.03), { depth: 0.02, lift: 0.012, bevel: 0.004, detail: DETAIL }),
    ...WHEELS.map((x) => finish(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 16).rotateX(Math.PI / 2).translate(x, RADIUS, 0), 0.5)),
    boxAt(0.35, 0.24, 0.2, 0.5, 0.1, 0.3, 0.03), boxAt(-0.4, 0.24, -0.15, 0.4, 0.09, 0.4, 0.03),
  ];
}

/** 앞 막대의 한 토막. z 는 from 에서 to 까지 */
const barPiece = (radius, from, to, tile = 0.3) =>
  finish(new THREE.CylinderGeometry(radius, radius, to - from, 32).rotateX(Math.PI / 2).translate(BAR.x, BAR.y, (from + to) / 2), tile);
const lampBox = (g) => [g.rotateZ(-0.32).translate(-1.44, 0.735, -0.515)];

/** 앞을 보는 켜진 등: 막대의 세 줄과 오른쪽 상자의 점 둘 */
const buildBeams = () => [
  ...[0.265, 0.315, 0.365].map((z) => barPiece(BAR.radius + 0.0065, z - 0.011, z + 0.011)),
  ...[-0.065, 0.065].flatMap((y) => lampBox(box(0.02, 0.028, 0.028, 0.008).translate(-0.06, y, 0))),
];
const buildMesh = () => [barPiece(BAR.radius + 0.004, 0.235, 0.4, 0.12)];

const flat = (surface, u, v, w, h, z) => attach(surface, u, v, box(w, h, 0.012, 0.005).translate(0, 0, z));
const buildAmber = () => [
  ...withTwin([attach(lower.side, -1.05, 0.645, box(0.1, 0.03, 0.028, 0.01).translate(0, 0, 0.034)), boxAt(-0.835, 1.01, 0.826, 0.012, 0.01, 0.006, 0.002)]),
  ...[0.3, -0.2].map((z) => flat(lower.top, z, FRONT - 0.03, 0.05, 0.014, 0.004)),
  attach(cab.top, -0.18, THREE.MathUtils.lerp(cab.at(3), cab.at(4), 0.02), box(0.05, 0.03, 0.02, 0.008).translate(0, -0.052, 0.05)),
];
const buildTail = () => [-1, 1].flatMap((side) => [0.24, 0.31, 0.38].map((z) => flat(cab.top, side * z, cab.at(6.2), 0.05, 0.05, 0.016)));

/** 옆 발판과 문의 은빛 관 */
const buildStep = () => withTwin([hose([[-0.6, 0.27, 0.68], [-0.57, 0.225, 0.77], [-0.46, 0.19, 0.81], [0.42, 0.19, 0.81], [0.52, 0.225, 0.77], [0.54, 0.27, 0.68]], 0.029, { bend: 0.05 })]);

const RIM = 0.206;
/** 바퀴 옆면이 얇은 타이어 */
const WALL = [[0.196, -0.012], [RIM, 0], [0.215, 0.004], [0.236, 0.003], [0.253, -0.011]];
const spin = (r, degrees) => new THREE.Vector2(r * Math.cos(THREE.MathUtils.degToRad(degrees)), r * Math.sin(THREE.MathUtils.degToRad(degrees)));

/** 여섯 갈래 휠: 바깥 꽃잎 사이로 붉은 원판이 보인다 */
const buildWheelFace = () => wheelParts(() => {
  const face = new THREE.Shape().absarc(0, 0, RIM - 0.012, 0, Math.PI * 2);
  for (let i = 0; i < 6; i += 1) {
    const middle = 30 + i * 60;
    const points = [[0.056, -21], [0.056, 21], [0.108, 24.5], [0.146, 15], [0.176, 7], [0.176, -7], [0.146, -15], [0.108, -24.5]];
    face.holes.push(new THREE.Path(points.map(([r, a]) => spin(r, middle + a))));
  }
  const solid = new THREE.ExtrudeGeometry(face, { depth: 0.022, bevelEnabled: true, bevelSize: 0.004, bevelOffset: -0.004, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 60 }).translate(0, 0, -0.03);
  // 가운데로 갈수록 살짝 오목하다. 긴 세모가 휠을 가로질러 꺾이지 않게 먼저 잘게 나눈다
  const spokes = new TessellateModifier(0.04, 6).modify(solid.index ? solid.toNonIndexed() : solid);
  const p = spokes.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setZ(i, p.getZ(i) - 0.016 * (1 - Math.hypot(p.getX(i), p.getY(i)) / RIM));
  const lip = disc([[RIM - 0.022, -0.03], [RIM - 0.018, -0.004], [RIM - 0.008, 0.004], [RIM + 0.001, 0.002], [RIM + 0.001, -0.03]].toReversed(), 72);
  return [spokes, lip].map((g) => finish(g, 0.4));
});
const buildWheelDish = () => wheelParts(() => {
  const plate = disc([[0, -0.06], [0.06, -0.06], [0.07, -0.066], [0.12, -0.066], [0.13, -0.06], [RIM - 0.02, -0.056]].toReversed(), 48);
  return [finish(plate, 0.4)];
});
/** 휠 가운데의 육각 뚜껑과 꽃잎 끝의 어두운 홈 */
const buildWheelBlack = () => wheelParts(() => {
  const hub = new THREE.CylinderGeometry(0.036, 0.04, 0.02, 6).rotateX(Math.PI / 2).translate(0, 0, -0.024);
  const slots = Array.from({ length: 6 }, (_, i) => new THREE.BoxGeometry(0.03, 0.006, 0.01).translate(0.168, 0, -0.007).rotateZ((i * Math.PI) / 3));
  return [hub, ...slots].map((g) => finish(g, 0.4));
});

/** 앞에서 뒤로 누운 밝은 의자 둘, 네모난 계기판 상자, 운전대 */
function buildCabin() {
  const soft = (w, h, d, radius, lean, x, y, z) => finish(new RoundedBoxGeometry(w, h, d, 3, radius).rotateZ(lean).translate(x, y, z), 0.5);
  const seat = (z) => ({
    leather: [
      soft(0.46, 0.12, 0.3, 0.045, 0.05, 0.1, 0.8, z), soft(0.1, 0.5, 0.28, 0.04, -0.24, 0.39, 1.06, z), soft(0.1, 0.16, 0.25, 0.03, -0.2, 0.49, 1.43, z),
    ],
    cloth: [
      ...[-0.18, 0.18].flatMap((d) => [soft(0.48, 0.15, 0.08, 0.035, 0.05, 0.1, 0.8, z + d), soft(0.13, 0.52, 0.08, 0.035, -0.24, 0.385, 1.06, z + d)]),
      soft(0.06, 0.56, 0.42, 0.025, -0.24, 0.45, 1.05, z), boxAt(0.12, 0.7, z, 0.4, 0.12, 0.36),
      ...[-0.06, 0.06].map((d) => finish(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 10).rotateZ(-0.24).translate(0.46, 1.33, z + d), 0.3)),
    ],
  });
  const [driver, guest] = [seat(0.3), seat(-0.3)];
  const wheel = new THREE.TorusGeometry(0.155, 0.017, 12, 40).rotateY(Math.PI / 2).rotateZ(-0.42).translate(-0.36, 1.06, 0.29);
  return {
    leather: [
      ...driver.leather, ...guest.leather,
      boxAt(-0.68, 0.93, 0.33, 0.3, 0.17, 0.5, 0.025), boxAt(-0.68, 0.93, -0.36, 0.3, 0.17, 0.42, 0.025), boxAt(0.87, 0.95, 0, 0.26, 0.24, 1.04, 0.03),
    ],
    cloth: [
      ...driver.cloth, ...guest.cloth, boxAt(-0.7, 0.81, 0, 0.36, 0.16, 1.2, 0.03), boxAt(-0.66, 0.95, 0, 0.26, 0.2, 0.2, 0.02), boxAt(-0.05, 0.72, 0, 0.7, 0.16, 0.1, 0.03), boxAt(0.88, 0.78, 0, 0.34, 0.2, 1.1, 0.03),
      finish(wheel, 0.3), finish(new RoundedBoxGeometry(0.03, 0.04, 0.29, 2, 0.01).rotateZ(-0.42).translate(-0.365, 1.06, 0.29), 0.3), hose([[-0.6, 0.96, 0.29], [-0.37, 1.055, 0.29]], 0.024),
    ],
  };
}

const sticker = (surface, name, u, v, w, h, lift, turn = 0) => attach(surface, u, v, decalPlane(SHEET, name, w, h).translate(0, 0, lift), turn).toNonIndexed();
function buildDecals() {
  const plate = () => decalPlane(SHEET, 'plate', 0.25, 0.153);
  const wheels = WHEELS.flatMap((x) => [0, Math.PI].map((turn) => mergeGeometries([
    decalPlane(SHEET, 'tire', 0.5, 0.5).translate(0, 0, TRACK + 0.0065), decalPlane(SHEET, 'hub', 0.034, 0.034).translate(0, 0, TRACK - 0.0125),
  ]).rotateY(turn).translate(x, RADIUS, 0)));
  return [
    sticker(lower.top, 'logo', -0.18, lower.at(4.5), 0.17, 0.09, 0.004), sticker(lower.top, 'arrows', 0.44, lower.at(4.4), 0.03, 0.038, 0.004),
    decalPlane(SHEET, 'name', 0.23, 0.04).rotateY(-Math.PI / 2).translate(BAR.x - BAR.radius - 0.002, BAR.y + 0.004, 0.08),
    sticker(cab.top, 'name', 0, cab.at(6.2), 0.23, 0.04, 0.016, Math.PI), sticker(cab.top, 'logo', 0.3, cab.at(6.62), 0.12, 0.064, 0.004, Math.PI),
    ...[1, -1].flatMap((flip) => {
      const [upper, under] = flip > 0 ? [cab.side, lower.side] : [cab.right, lower.right]; // 오른쪽 면은 u 가 -x 이다
      return [
        sticker(upper, 'ring', flip * -1.005, 0.825, 0.078, 0.078, 0.004), sticker(upper, 'recycle', flip * -0.88, 0.915, 0.05, 0.05, 0.004),
        sticker(upper, 'stamp', flip * 0.775, 1.15, 0.036, 0.054, 0.019), sticker(upper, 'arrows', flip * 0.86, 0.86, 0.03, 0.038, 0.004),
        sticker(under, 'hatch', flip * -1.36, 0.63, 0.2, 0.027, 0.004), sticker(under, 'bars', flip * -0.7, 0.655, 0.075, 0.0145, 0.004),
      ];
    }),
    plate().rotateY(-Math.PI / 2).translate(-1.5605, 0.4, 0.06), plate().rotateY(Math.PI / 2).translate(1.5685, 0.36, 0),
    decalPlane(SHEET, 'meter', 0.2, 0.1).rotateY(Math.PI / 2).rotateZ(0.3).translate(-0.51, 0.98, 0.29),
    ...wheels,
  ].map((g) => (g.index ? g.toNonIndexed() : g));
}

/** @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]} */
export function buildMaimaiP126Parts() {
  const cabin = buildCabin();
  const parts = [
    ['body', 'red', buildBody()], ['tub', 'red', buildLower(lower, [FRONT, REAR], [FRONT + 0.004, REAR - 0.004])], ['trim', 'trim', buildTrim()], ['black', 'black', buildBlack()],
    ['step', 'silver', buildStep()], ['tires', 'tire', buildTire(WALL)], ['wheels', 'alloy', buildWheelFace()], ['wheel-dish', 'dish', buildWheelDish()], ['wheel-hub', 'black', buildWheelBlack()],
    ['seats', 'leather', cabin.leather], ['cabin', 'cloth', cabin.cloth],
    ['plates', 'silver', [boxAt(-1.554, 0.4, 0.06, 0.012, 0.165, 0.262, 0.005), boxAt(1.562, 0.36, 0, 0.012, 0.165, 0.262, 0.005)]],
    ['lamp-mesh', 'mesh', buildMesh()], ['headlight', 'beam', buildBeams()], ['markers', 'amber', buildAmber()], ['taillights', 'tail', buildTail()],
    ['signals', 'signal', withTwin([boxAt(-0.81, 0.98, 0.826, 0.01, 0.01, 0.006, 0.002)])],
  ].map(([name, surface, list]) => ({ name, geometry: mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.022, distance: 0.26, strength: 1.25 });
  soil(parts[1].geometry, { from: 0.5, to: 0.25, strength: 0.3, tint: [0.6, 0.5, 0.42] });
  // 유리와 딱지는 비치므로 틈새 그림자를 만들지 않는다
  parts.push({ name: 'glass', geometry: mergeGeometries(buildGlass()), material: { surface: 'glass' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(buildDecals()), material: { surface: 'decal' } });
  return parts;
}

export async function writeMaimaiP126(outputPath) {
  const { decal, ...surfaces } = await buildMaimaiP126Textures();
  await writeModel(outputPath, 'maimai-p126', buildMaimaiP126Parts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/maimai-p126.glb');
  await writeMaimaiP126(output);
  const { size } = await stat(output);
  console.log(`models/maimai-p126.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
