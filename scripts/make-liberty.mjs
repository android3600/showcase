// 리버티 모델 만들기: 도형을 조립해 models/liberty.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:liberty 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildLibertyTextures, DECALS } from './liberty-textures.mjs';
import { both, createShapes, finish, shade, writeModel } from './model-tools.mjs';

// 폭 1280화소로 키운 그림에서 잰 위치를 그대로 쓰고, 289화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 289;
const X = (px) => (px - 640) / SCALE;
const Y = (py) => (320 - py) / SCALE;
const NOSE = 1082; // 앞코가 좁아지기 시작하는 자리
const FRONT = 1114; // 앞쪽 끝
const SLIDE_HALF = 0.2;
const FRAME_HALF = 0.19;
const GRIP_HALF = 0.235;
const BARREL_Y = Y(139);
const ROD_Y = Y(228); // 총구 아래 막대

const { tube, slab, screw, box, rail, ring, place, pipe, plug } = createShapes(X, Y);

/** 위쪽 모서리가 깎인 슬라이드 단면 */
const slideSection = [
  [-SLIDE_HALF, 168], [SLIDE_HALF, 168], [SLIDE_HALF, 126], [SLIDE_HALF - 0.08, 103],
  [-SLIDE_HALF + 0.08, 103], [-SLIDE_HALF, 126],
];

/** 앞쪽 끝으로 갈수록 좁힌다 */
function narrow(geometry) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    p.setZ(i, p.getZ(i) * (1 - (0.24 * (p.getX(i) - X(NOSE))) / (X(FRONT) - X(NOSE))));
  }
  return geometry;
}

function buildSlide() {
  // 뒤쪽 끝은 위로 갈수록 앞으로 기운다
  const rear = rail(slideSection, 167, 409);
  const p = rear.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    if (p.getX(i) < X(200)) p.setX(i, p.getX(i) + ((p.getY(i) - Y(168)) / (Y(103) - Y(168))) * (21 / SCALE));
  }
  const serrations = Array.from({ length: 6 }, (_, i) => {
    const x = 217 + i * 23.5;
    return slab([[x + 2, 116], [x + 18, 116], [x + 15, 166], [x - 1, 166]], SLIDE_HALF + 0.016, 0.012);
  });
  return [
    rear,
    ...serrations,
    rail([[-SLIDE_HALF, 168], [SLIDE_HALF, 168], [SLIDE_HALF, 151], [-SLIDE_HALF, 151]], 405, 538),
    rail(slideSection, 533, NOSE + 2),
    narrow(rail(slideSection, NOSE - 1, FRONT)),
  ];
}

function buildFrame() {
  const body = [
    [167, 168], [NOSE + 2, 168], [NOSE + 2, 264], [628, 264], [602, 240], [562, 225], [430, 225], [396, 243], [373, 280],
    [353, 342], [335, 385], [313, 450], [303, 500], [299, 538], [127, 530], [129, 500], [145, 455], [174, 385],
    [200, 325], [209, 290], [206, 262], [186, 243], [148, 240], [148, 225],
  ];
  // 방아쇠울 안쪽의 뚫린 자리
  const hole = [
    [397, 310], [401, 288], [414, 268], [432, 258], [482, 253], [556, 253], [578, 263], [592, 285], [595, 312],
    [583, 338], [557, 353], [437, 353], [412, 340],
  ];
  return [
    slab(body, FRAME_HALF, 0.022),
    narrow(slab([[NOSE - 4, 168], [FRONT, 168], [FRONT, 264], [NOSE - 4, 264]], FRAME_HALF, 0.016)),
    slab(
      [[372, 218], [604, 218], [628, 254], [642, 286], [634, 310], [602, 343], [565, 365], [420, 365], [394, 354], [345, 362]],
      0.13, 0.03, [hole],
    ),
    // 총열 아래: 오목한 목과 둥근 받침
    box(615, 256, FRONT - 4, 296, 0.125, 0.012),
    slab([[618, 284], [FRONT + 2, 284], [FRONT + 2, 308], [622, 308]], 0.18, 0.035),
    slab([[628, 302], [1024, 302], [1018, 329], [610, 329]], 0.155, 0.03),
    slab([[1036, 302], [1064, 302], [1058, 329], [1030, 329]], 0.155, 0.02),
    slab([[1076, 302], [FRONT + 2, 302], [FRONT + 2, 318], [1106, 329], [1070, 329]], 0.155, 0.02),
  ];
}

function buildGrip() {
  return [
    slab([[287, 222], [369, 222], [350, 262], [320, 320], [288, 420], [262, 510], [252, 520], [150, 530], [156, 490],
      [192, 400], [234, 300], [256, 258]], GRIP_HALF, 0.05),
  ];
}

/** 옆구리가 뚫린 소염기의 위아래 벽: from~to 각도의 부채꼴 테를 앞뒤로 뽑는다 */
function wall(from, to, left, right) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.127, from, to, false);
  shape.absarc(0, 0, 0.085, to, from, true);
  const g = new THREE.ExtrudeGeometry(shape, { depth: X(right) - X(left), bevelEnabled: false, curveSegments: 20 });
  g.rotateY(Math.PI / 2);
  return g.translate(X(left), BARREL_Y, 0);
}

function buildBarrel() {
  const middle = Math.PI / 2;
  return [
    tube([[1108, 0], [1108, 0.127], [1144, 0.127], [1144, 0.085]], BARREL_Y),
    pipe(1161, 1172, 0.127, 0.066, BARREL_Y),
    wall(middle - 0.75, middle + 0.75, 1143, 1162),
    wall(-middle - 0.75, -middle + 0.75, 1143, 1162),
  ];
}

/** 가늠자, 가늠쇠, 공이치기, 방아쇠: 콩고에서는 자주색으로 칠하는 부품 */
function buildAccents() {
  return [
    slab([[197, 82], [206, 80], [250, 93], [286, 91], [285, 106], [200, 106]], 0.12, 0.01),
    slab([[1023, 88], [1032, 81], [1062, 82], [1073, 95], [1071, 106], [1026, 106]], 0.045, 0.01),
    slab(
      [[107, 190], [110, 172], [130, 156], [146, 157], [166, 180], [166, 206], [152, 210], [112, 210]], 0.058, 0.014,
      [[[119, 200], [118, 188], [126, 180], [134, 184], [135, 196], [129, 203]]],
    ),
    slab([[424, 262], [458, 262], [457, 284], [443, 294], [433, 310], [430, 326], [435, 345], [424, 341], [416, 322],
      [418, 300], [430, 284]], 0.045, 0.013),
  ];
}

function buildDark() {
  const dimple = GRIP_HALF - 0.002;
  return [
    box(343, 121, 414, 143, SLIDE_HALF + 0.003, 0.006), // 약실 뒤의 긴 틈
    slab([[301, 300], [310, 293], [345, 304], [364, 318], [366, 334], [352, 344], [332, 338], [303, 314]], GRIP_HALF + 0.012, 0.02),
    box(1010, 300, 1090, 324, 0.13, 0.006), // 받침 앞쪽 홈의 바닥
    ...both((side) => screw(444, 205, side * (FRAME_HALF + 0.002), 0.028)),
    ...both((side) => screw(196, 215, side * (FRAME_HALF + 0.002), 0.02)),
    ...[384, 464].flatMap((py) => [
      ...both((side) => ring(231, py, side * GRIP_HALF, 0.056, 0.012)),
      ...both((side) => screw(231, py, side * dimple, 0.026)),
    ]),
    pipe(1110, 1163, 0.082, 0.062, BARREL_Y), // 총구 안쪽
    pipe(1100, 1121, 0.054, 0.03, ROD_Y), // 총구 아래 막대 끝
  ];
}

/** 총을 이루는 부품의 표면 이름. 변형 모델은 accent 와 barrel 만 바꾼다 */
const LIBERTY = { accent: 'dark', barrel: 'dark', decals: [['emblem', 0.29, 0.29, 987, 218, FRAME_HALF + 0.002]] };

/**
 * @param {object} options
 * @param {string} options.accent 가늠쇠, 공이치기, 방아쇠를 칠할 표면 이름
 * @param {string} options.barrel 총열 끝을 칠할 표면 이름
 * @param {[string, number, number, number, number, number][]} options.decals 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildLibertyParts({ accent, barrel, decals } = LIBERTY) {
  const parts = [
    ['frame', 'body', [...buildFrame(), ...both((side) => screw(622, 193, side * (FRAME_HALF + 0.002), 0.084))], 1],
    ['slide', 'body', buildSlide(), 1],
    ['grip', 'grip', buildGrip(), 0.5],
    ['dark', 'dark', [...buildDark(), ...both((side) => ring(622, 193, side * FRAME_HALF, 0.09, 0.008))], 0.4],
    ['chamber', 'chamber', [box(409, 105, 536, 154, SLIDE_HALF - 0.025, 0.03)], 0.5],
    ['magazine', 'lip', [slab([[128, 531], [292, 540], [293, 552], [286, 558], [136, 551], [129, 545]], 0.215, 0.02)], 0.4],
    ['accents', accent, buildAccents(), 0.4],
    ['barrel', barrel, buildBarrel(), 0.4],
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));

  const holes = [plug(1144, 0.0625, BARREL_Y), plug(1115, 0.031, ROD_Y), tube([[1141, 0.084], [1163, 0.084]], BARREL_Y)];
  parts.push({ name: 'void', geometry: mergeGeometries(holes.map((g) => finish(g, 1))), material: { surface: 'void' } });

  const plates = [...decals, ['caliber', 0.25, 0.0635, 474, 134, SLIDE_HALF - 0.023]];
  parts.push({
    name: 'decals',
    geometry: mergeGeometries(plates.flatMap((plate) => place(DECALS, ...plate))).toNonIndexed(),
    material: { surface: 'decal' },
  });
  return parts;
}

/** 콩고: 같은 모양에 자주색 부품과 은색 총열, 한자 각인을 쓴다 */
export const buildKongouParts = () => buildLibertyParts({
  accent: 'chamber',
  barrel: 'lip',
  decals: [
    ['motto', 1.12, 0.2734, 827, 218, FRAME_HALF + 0.002],
    ['seal', 0.105, 0.21, 185, 474, GRIP_HALF + 0.002],
  ],
});

export async function writeLiberty(outputPath) {
  const { decal, ...surfaces } = await buildLibertyTextures();
  await writeModel(outputPath, 'liberty', buildLibertyParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/liberty.glb');
  await writeLiberty(output);
  const { size } = await stat(output);
  console.log(`models/liberty.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
