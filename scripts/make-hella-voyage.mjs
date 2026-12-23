// 헬라 EC-V i660 보야지 만들기: 기본 헬라의 지붕에 태양광 판과 전선을 얹고 뒷면과 앞면의 등을 바꾼다
// 게임 화면의 앞, 옆, 뒤, 위 모습을 보고 맞췄다. npm run make:hella-voyage 로 다시 뽑는다.
import * as THREE from 'three';
import { attach, hose, withTwin, wrap } from './car-tools.mjs';
import { SHEET } from './hella-textures.mjs';
import { buildVoyageTextures } from './hella-voyage-textures.mjs';
import { body, box, noseAt, rect, runHella, sticker, tailAt, topAt, wrapLamp } from './make-hella.mjs';
import { decalPlane } from './model-tools.mjs';

/** 태양광 판 [좌우 가운데, 앞뒤 가운데, 좌우 폭, 앞뒤 길이] */
const PANELS = [[0.375, 0.655, 0.34, 0.31], [0.375, 0.135, 0.34, 0.65], [-0.385, 0.215, 0.35, 0.49]];
const CELL = 0.045;
/** 지붕에 부품을 세운다. 위쪽이 차 뒤를 향한다 */
const onRoof = (z, x, geometry, turn) => attach(body.top, z, topAt(x), geometry, turn);

const buildPanelFrames = () => PANELS.flatMap(([z, x, w, d]) => [
  onRoof(z, x, box(w, d, 0.022, 0.006).translate(0, 0, 0.018)),
  // 네 귀퉁이의 고정쇠
  ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => onRoof(z, x, box(0.05, 0.03, 0.026, 0.004).translate(a * (w / 2 - 0.06), b * (d / 2 + 0.006), 0.012))),
]);
const buildCells = () => PANELS.map(([z, x, w, d]) => {
  const [across, along] = [w - 0.036, d - 0.036];
  const g = new THREE.PlaneGeometry(across, along, 4, 6);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * Math.round(across / CELL), uv.getY(i) * Math.round(along / CELL));
  return onRoof(z, x, g.translate(0, 0, 0.0305));
});

/** 전선이 지나는 자리: 지붕 위, 그리고 뒤 유리 옆 기둥의 둥근 모서리 */
const above = (z, x, lift = 0.01) => body.top(z, topAt(x)).add(new THREE.Vector3(0, lift, 0));
const pillar = (x, turn) => body.edge(body.edgeLength * turn, topAt(x)).add(new THREE.Vector3(0.004, 0.009, 0.004));
const buildCables = () => [
  // 상자에서 기둥을 타고 올라와 왼쪽 판 둘로 간다
  hose([pillar(1.74, 0.35), pillar(1.5, 0.3), pillar(1.2, 0.22), above(0.565, 1.0), above(0.56, 0.86), above(0.3, 0.86), above(0.17, 0.79), above(0.165, 0.58), above(0.2, 0.478), above(0.3, 0.475)], 0.0075, { sides: 8 }),
  // 나란히 올라와 가운데를 가로질러 오른쪽 판으로 간다
  hose([pillar(1.74, 0.6), pillar(1.5, 0.55), pillar(1.2, 0.45), above(0.59, 1.0), above(0.575, 0.885), above(0.3, 0.885), above(0.145, 0.8), above(0.135, 0.56), above(0.03, 0.46), above(-0.12, 0.4), above(-0.19, 0.28), above(-0.195, 0), above(-0.24, -0.055), above(-0.38, -0.06), above(-0.42, -0.025)], 0.0075, { sides: 8 }),
  // 지붕 앞 장치에서 앞 유리 쪽으로
  hose([above(-0.24, -0.43, 0.02), above(-0.18, -0.46), above(-0.16, -0.53)], 0.006, { sides: 8 }),
];
/** 트렁크 옆에 붙인 흰 상자 */
const JUNCTION = [body.edgeLength * 0.2, topAt(1.84)];
const buildJunction = () => [
  attach(body.edge, ...JUNCTION, box(0.13, 0.22, 0.06, 0.016).translate(-0.02, 0, 0.022)), attach(body.edge, ...JUNCTION, box(0.09, 0.14, 0.02, 0.008).translate(-0.02, 0, 0.055)),
];

/** 지붕의 판 사이 틈, 앞쪽 장치, 뒤쪽 바람구멍 */
const buildRoofGear = () => {
  const seam = (a, b, c, d) => wrap(body.top, rect(a, b, topAt(c), topAt(d)), { lift: 0.0015, depth: 0.006, bevel: 0.001, detail: 0.12 });
  return [
    seam(0.166, 0.172, -0.45, 0.97), seam(-0.172, -0.166, -0.45, 0.97), seam(0.172, 0.6, -0.347, -0.341), seam(-0.6, -0.172, -0.347, -0.341),
    ...Array.from({ length: 9 }, (_, i) => seam(-0.13 + i * 0.03, -0.114 + i * 0.03, 0.92, 0.965)),
    onRoof(-0.38, -0.43, box(0.29, 0.17, 0.05, 0.016).translate(0, 0, 0.026)), onRoof(-0.38, -0.42, box(0.2, 0.1, 0.02, 0.008).translate(0, 0, 0.055)),
  ];
};

/** 앞면: 이름이 적힌 검은 띠와 오른쪽 등의 검은 틀 */
const buildNameStrips = () => [
  wrap(body.top, rect(-0.55, 0.27, noseAt(0.8), noseAt(0.836)), { lift: 0.026, depth: 0.02, bevel: 0.003, detail: 0.1 }),
  attach(body.top, -0.475, noseAt(0.672), box(0.12, 0.03, 0.03, 0.006).translate(0, 0, 0.008)),
  // 뒷면의 이름 띠와 왼쪽 표시창
  wrap(body.top, rect(-0.6, 0.6, tailAt(0.822), tailAt(0.786)), { lift: 0.012, depth: 0.03, bevel: 0.004, detail: 0.06 }),
  attach(body.top, 0.5, tailAt(0.872), box(0.135, 0.05, 0.02, 0.008).translate(0, 0, 0.004)),
];
const RIGHT_LAMPS = 6;
const buildBeams = (list) => [
  ...list.slice(0, 3), // 왼쪽 등은 기본 헬라와 같다
  ...Array.from({ length: RIGHT_LAMPS }, (_, i) => wrap(body.top, rect(-0.56 + i * 0.032, -0.535 + i * 0.032, noseAt(0.7), noseAt(0.75)), { lift: 0.006, depth: 0.02, bevel: 0.003, detail: 0.1 })),
];

/** 뒷면: 반들거리는 넓은 판, 모서리의 붉은 등, 비스듬한 흰 등 다섯 */
const REAR = [tailAt(0.785), tailAt(0.66)];
const buildTailPanel = () => [wrap(body.top, rect(-0.6, 0.6, ...REAR), { lift: 0.014, depth: 0.035, bevel: 0.004, detail: 0.06 })];
const buildRed = () => {
  const [high, low] = REAR;
  const front = [[body.half(high), high], [body.half(low), low], [0.612, low], [0.612, high]];
  return wrapLamp(front, [...body.rim(high, low, 8), [2.35, 0.685], [2.31, 0.785]], high, low);
};
const buildSlashes = () => [0.55, 0.482, 0.414, 0.346, 0.278].map((z) =>
  wrap(body.top, [[z, tailAt(0.776)], [z - 0.028, tailAt(0.776)], [z - 0.016, tailAt(0.728)], [z + 0.012, tailAt(0.728)]], { lift: 0.019, depth: 0.02, bevel: 0.003, detail: 0.08 }));
/** 뒷면 판과 범퍼 사이의 밝은 테 */
const buildTrim = () => [wrap(body.top, rect(-0.598, 0.598, tailAt(0.722), tailAt(0.7)), { lift: 0.034, depth: 0.04, bevel: 0.003, detail: 0.05 })];
/** 뒷면 오른쪽의 바람구멍 */
const buildVent = () => Array.from({ length: 12 }, (_, i) => wrap(body.top, rect(-0.575 + i * 0.022, -0.563 + i * 0.022, tailAt(0.816), tailAt(0.793)), { lift: 0.016, depth: 0.012, bevel: 0.002, detail: 0.1 }));

const buildBadges = () => [
  sticker(body.top, 'wide-archer', -0.3, noseAt(0.818), 0.44, 0.0264, 0.0275), sticker(body.top, 'unit', -0.475, noseAt(0.672), 0.085, 0.024, 0.0245),
  sticker(body.top, 'wide-archer', 0.04, tailAt(0.803), 0.55, 0.033, 0.0135, Math.PI), sticker(body.top, 'unit', 0.5, tailAt(0.872), 0.115, 0.0366, 0.0155, Math.PI),
  sticker(body.top, 'roof-mark', 0, topAt(0.18), 0.3, 0.3625, 0.004, Math.PI), ...[[-0.38, 0.65], [-0.38, -0.2], [0.38, -0.265]].map(([z, x]) => sticker(body.top, 'target', z, topAt(x), 0.095, 0.095, 0.004, Math.PI)),
  attach(body.edge, ...JUNCTION, decalPlane(SHEET, 'warning', 0.09, 0.027).translate(-0.02, 0, 0.066)).toNonIndexed(),
];

export const LOOK = {
  dust: { strength: 0.3, tint: [0.75, 0.62, 0.5] },
  trim: {
    gadget: 0.4, hose: [[-2.74, 0.5, 0.03], [-2.785, 0.49, 0.035], [-2.8, 0.42, 0.07], [-2.795, 0.36, 0.14], [-2.785, 0.335, 0.25]],
    exhausts: [0.62, 0.5, -0.5, -0.62].map((z) => [z, 2.55, 0.042, 0.033]), mounts: [[0.56, 0.24], [-0.56, 0.24]],
    plate: 0, plateArt: 'plain-plate', roofGear: buildRoofGear, badges: buildBadges,
  },
  swap: {
    headlight: buildBeams, taillights: buildRed, reverse: buildSlashes, 'tail-ribs': buildTrim, ribs: (list) => [...list, ...buildVent()], black: (list) => [...list, ...buildNameStrips(), ...buildCables()],
    markers: (list) => [...list, ...withTwin([attach(body.side, 2.17, 0.58, box(0.075, 0.04, 0.02, 0.01))]), onRoof(-0.44, -0.42, box(0.03, 0.02, 0.01, 0.004).translate(0, 0, 0.066))],
  },
  extra: () => [['tail-panel', 'tail', buildTailPanel()], ['solar-frames', 'line', buildPanelFrames()], ['solar-cells', 'solar', buildCells()], ['junction-box', 'casing', buildJunction()]],
};

await runHella(import.meta.url, 'hella-voyage', buildVoyageTextures, LOOK);
