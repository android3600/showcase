// 팬앰 팔머 임무용 콜비 만들기: 콜비와 같은 차체에 초록 칠, 흰 테를 두른 검은 판, 원판 휠, 지붕 짐을 얹는다
// 문서에 앞 왼쪽 사진 한 장만 있어 뒷면과 오른쪽 면은 기본 콜비와 왼쪽 면을 따랐다. npm run make:colby-panam 으로 다시 뽑는다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { disc, hose, withTwin, wrap } from './car-tools.mjs';
import { buildPanamTextures } from './colby-panam-textures.mjs';
import { atWheels, body, runColby, shrinkBy, sticker } from './make-colby.mjs';
import { boxAt } from './make-hella.mjs';
import { finish } from './model-tools.mjs';

const range = (count) => Array.from({ length: count }, (_, i) => i);

/** 옆면의 검은 판 셋: 앞 펜더, 문, 뒤 펜더 [바깥 윤곽, 흰 테 안쪽 윤곽] */
const BAND = 0.018;
const PANELS = [
  [[-1.99, 0.712], [-1.36, 0.722], [-1.36, 0.864], [-1.92, 0.8], [-1.995, 0.752]],
  [[-0.86, 0.725], [0.848, 0.742], [0.828, 0.915], [-0.885, 0.9]],
  [[0.925, 0.75], [1.72, 0.75], [1.795, 0.795], [1.765, 0.91], [0.91, 0.91]],
].map((outline) => [outline, shrinkBy(outline, BAND)]);

const thin = { depth: 0.012, bevel: 0.002, detail: 0.06 };
const buildPanels = () => withTwin(PANELS.map(([, inside]) => wrap(body.side, inside, { ...thin, lift: 0.004 })));
const buildBorders = () => withTwin(PANELS.map(([outline, inside]) => wrap(body.side, outline, { ...thin, lift: 0.006, holes: [inside.toReversed()] })));

/** 흰 고리에 어두운 원판을 끼운 휠. 고리는 네 조각이다 */
const plateWheels = () => [
  ['wheels', 'disc', atWheels(() => range(4).map((i) => {
    const [from, to] = [i * (Math.PI / 2) + 0.012, (i + 1) * (Math.PI / 2) - 0.012];
    const shape = new THREE.Shape().absarc(0, 0, 0.24, from, to, false);
    shape.absarc(0, 0, 0.148, to, from, true);
    return finish(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.005, bevelOffset: -0.005, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 20 }).translate(0, 0, -0.018), 0.4);
  }))],
  ['wheel-core', 'disc-core', atWheels(() => [
    finish(disc([[0, -0.012], [0.082, -0.012], [0.086, -0.006], [0.112, -0.006], [0.116, -0.014], [0.144, -0.014], [0.15, -0.03]].toReversed(), 64), 0.4), finish(disc([[0.14, -0.022], [0.24, -0.022]].toReversed(), 64), 0.4),
  ])],
  ['wheel-caps', 'chrome', atWheels(() => [finish(disc([[0, 0.002], [0.014, 0.002], [0.018, -0.004], [0.018, -0.014]].toReversed(), 24), 0.3), boxAt(0.0, -0.052, -0.0105, 0.004, 0.05, 0.004, 0.001)])],
];

/** 지붕 선반에 눕혀 묶은 여행 가방 하나. 길이 방향은 앞뒤, 바퀴는 앞쪽 끝에 달렸다 */
function suitcase([x, y, z], [length, height, width], turn) {
  const place = (g) => g.rotateY(turn).translate(x, y, z);
  const shell = [finish(new RoundedBoxGeometry(length, height, width, 4, 0.035), 0.5), ...range(5).map((i) => finish(new RoundedBoxGeometry(length * 0.86, 0.012, 0.022, 2, 0.005).translate(0, height / 2, (i - 2) * width * 0.16), 0.5))];
  const black = [
    boxAt(0, 0, 0, length + 0.004, 0.012, width + 0.004, 0.004), hose([[length / 2, 0.02, -0.07], [length / 2 + 0.035, 0.02, -0.06], [length / 2 + 0.035, 0.02, 0.06], [length / 2, 0.02, 0.07]], 0.008, { bend: 0.02, sides: 8 }),
    ...[-1, 1].flatMap((side) => [-1, 1].map((up) => finish(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 16).rotateX(Math.PI / 2).translate(-length / 2 - 0.016, up * height * 0.32, side * width * 0.38), 0.3))),
  ];
  // 가방을 한 바퀴 감아 선반에 묶은 끈
  const strap = [-0.27, 0.24].map((k) => hose([[k * length, -height / 2 - 0.02, -width / 2 - 0.012], [k * length, height / 2 + 0.014, -width / 2 - 0.012], [k * length, height / 2 + 0.014, width / 2 + 0.012], [k * length, -height / 2 - 0.02, width / 2 + 0.012]], 0.005, { bend: 0.03, sides: 8 }));
  return { shell: shell.map(place), black: black.map(place), strap: strap.map(place) };
}
function buildLoad() {
  const roof = body.top(0, body.at(4)).y;
  const cases = [suitcase([0.93, roof + 0.158, 0.1], [0.62, 0.17, 0.44], 0.04), suitcase([1.4, roof + 0.13, 0.16], [0.27, 0.12, 0.38], -0.06)];
  const all = (key) => cases.flatMap((one) => one[key]);
  return [
    ['luggage', 'luggage', all('shell')], ['luggage-trim', 'black', all('black')], ['straps', 'red', all('strap')],
    // 선반 앞쪽에 기대어 놓은 흰 판
    ['board', 'border', [boxAt(0, 0, 0, 0.44, 0.016, 0.74, 0.005).rotateZ(0.13).translate(0.37, roof + 0.108, 0)]],
  ];
}

export const LOOK = {
  wheels: plateWheels,
  dust: { strength: 0.5, tint: [1.5, 1.35, 1.1] },
  decals: () => [sticker(body.side, 'graffiti', 1.42, 1.185, 0.3, 0.2, 0)],
  extra: () => [['panels', 'panel', buildPanels()], ['borders', 'border', buildBorders()], ...buildLoad(), ['bag', 'blue', [finish(new RoundedBoxGeometry(0.3, 0.2, 0.36, 4, 0.08).translate(0.85, 1.05, 0.42), 0.4)]]],
};

await runColby(import.meta.url, 'colby-panam', buildPanamTextures, LOOK);
