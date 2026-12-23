// 캉 타오 A-22B 차오 모델 만들기: 도형을 조립해 models/chao.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:chao 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildChaoTextures, DECALS } from './chao-textures.mjs';
import { both, createShapes, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';

// 4배로 키운 그림에서 잰 위치를 그대로 쓰고, 250화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
export const SCALE = 250;
export const X = (px) => (px - 768) / SCALE;
export const Y = (py) => (384 - py) / SCALE;
const BARREL_PX = 215;
export const BARREL_Y = Y(BARREL_PX);
const BARREL_R = 0.252;
const BORE = 0.085;
export const OPTIC = { px: 109, half: 0.166, tall: 42 };
export const PANEL_HALF = 0.182;
const GRIP_HALF = 0.165;
const FRAME_HALF = 0.15;
const GUARD_HALF = 0.085;
const SLOTS = [913, 994, 1073, 1152]; // 앞쪽 총열에서 붉은 빛이 새는 자리

const { block, slab, screw, box, rail, ring, tube, place, pipe, plug, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();
const degrees = (value) => (value * Math.PI) / 180;

/** 모서리를 크게 굴린 네모 단면 [z, 화소 y] */
export const softSection = (half, tall, center, power = 0.55) => Array.from({ length: 56 }, (_, i) => {
  const angle = (i / 56) * 2 * Math.PI;
  const soft = (v) => Math.sign(v) * Math.abs(v) ** power;
  return [soft(Math.cos(angle)) * half, center - soft(Math.sin(angle)) * tall];
});

/** 총열 축에서 angle(도)만큼 올려다본 자리에 붙인 상자 */
function studAt(px, angle, radius, width, height, thick) {
  return new THREE.BoxGeometry(width / SCALE, height / SCALE, thick).translate(0, 0, radius).rotateX(-degrees(angle)).translate(X(px), BARREL_Y, 0);
}

/** 총열 둘레를 따라 질감을 감는다. finish 다음에 부른다. turns 는 한 바퀴에 질감이 되풀이되는 수 */
function wrapAround(geometry, turns) {
  const p = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const tile = (2 * Math.PI * BARREL_R) / turns;
  for (let i = 0; i < p.count; i += 3) {
    const angles = [0, 1, 2].map((k) => Math.atan2(p.getY(i + k) - BARREL_Y, p.getZ(i + k)) / (2 * Math.PI));
    const top = Math.max(...angles);
    // 이음매에 걸친 삼각형은 한 바퀴를 더해 같은 쪽으로 모은다
    angles.forEach((angle, k) => uv.setXY(i + k, p.getX(i + k) / tile, -(top - angle > 0.5 ? angle + 1 : angle) * turns));
  }
  return geometry;
}

/** 오목하게 눌린 자국이 있는 앞쪽 총열 */
function dentedSleeve(left, right, steps = 80, around = 100) {
  const bump = (d, width) => Math.max(0, 1 - (d / width) ** 2) ** 2;
  const rows = [24, 52, 90, -24, -52, -90, 128, 156, -128, -156];
  const radiusAt = (px, angle) => {
    const lift = Math.max(...SLOTS.map((slot) => bump(px - slot, 30)));
    let dent = 0;
    for (const middle of SLOTS.slice(1).map((slot, i) => (slot + SLOTS[i]) / 2)) {
      for (const row of rows) {
        const turn = Math.abs(((angle - row + 540) % 360) - 180);
        dent = Math.max(dent, bump(Math.hypot((px - middle) / 17, turn / 13), 1));
      }
    }
    return (64 + 2 * lift - 6 * dent) / SCALE;
  };
  const point = (i, k) => {
    const px = left + ((right - left) * i) / steps;
    const angle = ((k % around) / around) * 360;
    const r = radiusAt(px, angle);
    return new THREE.Vector3(X(px), BARREL_Y + r * Math.sin(degrees(angle)), r * Math.cos(degrees(angle)));
  };
  const triangles = [];
  for (let i = 0; i < steps; i += 1) {
    for (let k = 0; k < around; k += 1) {
      const [a, b, c, d] = [point(i, k), point(i + 1, k), point(i, k + 1), point(i + 1, k + 1)];
      triangles.push(a, b, c, b, d, c);
    }
  }
  return new THREE.BufferGeometry().setFromPoints(triangles);
}

/** 뒤쪽 통과 매끈한 총열 */
const buildBarrel = () => [
  tube([[360, 0], [360, 0.215], [366, 0.224], [416, 0.224], [418, 0.214], [422, 0.214], [424, 0.224], [464, 0.224], [464, 0]], BARREL_Y + 0.004),
  tube([[476, 0], [476, BARREL_R - 0.006], [478, BARREL_R], [592, BARREL_R], [592, 0]], BARREL_Y),
  tube([[866, 0.2], [866, BARREL_R - 0.004], [870, BARREL_R + 0.002], [880, BARREL_R + 0.002], [882, 0.2]], BARREL_Y),
];
const buildKnurl = () => [tube([[590, BARREL_R], [868, BARREL_R]], BARREL_Y)];
const buildSleeve = () => [dentedSleeve(880, 1172)];

/** 총구 마개: 앞 모서리를 굴리고 안쪽을 한 단 파냈다 */
const buildMuzzle = () => [
  tube([[1166, 0.2], [1166, 0.262], [1170, 0.266], [1184, 0.264], [1195, 0.25], [1202, 0.226], [1204, 0.21], [1204, 0.156], [1200, 0.15], [1180, 0.15], [1180, BORE + 0.004]], BARREL_Y),
];

/** 뒤쪽 덮개와 뒤끝 손잡이 */
const buildHousing = () => [
  slab([[333, 172], [343, 156], [399, 108], [463, 107], [463, 183], [366, 183], [366, 272], [353, 277], [339, 262], [332, 240]], 0.194, 0.05),
  tube([[332, 0], [332, 0.17], [338, 0.215], [350, 0.236], [366, 0.236], [366, 0]], BARREL_Y - 0.012),
  slab([[364, 266], [470, 266], [470, 316], [440, 311], [374, 294], [366, 286]], 0.13, 0.02),
  slab([[463, 124], [540, 124], [540, 158], [463, 158]], 0.125, 0.012),
];

/** 위에 얹은 조준 장치 */
const buildOptic = () => [
  rail(softSection(OPTIC.half, OPTIC.tall, OPTIC.px + 1), 596, 799, 0.006),
  slab([[545, 151], [558, 106], [592, 73], [604, 70], [604, 151]], OPTIC.half - 0.012, 0.05),
  rail(softSection(OPTIC.half + 0.004, OPTIC.tall + 1, OPTIC.px), 797, 842, 0.014, [[OPTIC.px, 0.118]]),
];

/** 몸체와 방아쇠울 */
const GUARD = smoothOutline([[735, 318], [800, 317], [868, 318], [894, 328], [908, 352], [908, 384], [895, 406], [870, 415], [812, 415], [794, 419], [776, 430], [752, 424], [726, 412],
  [706, 402], [700, 370], [710, 335]]);
const buildFrame = () => [
  slab([[575, 262], [986, 262], [986, 291], [745, 292], [716, 306], [696, 332], [682, 372], [672, 408], [640, 424], [600, 540], [560, 540]], FRAME_HALF, 0.014),
  slab([[700, 290], [980, 290], [980, 313], [952, 315], [735, 317], [712, 330], [700, 350]], FRAME_HALF - 0.03, 0.012),
  slab([
    [660, 290], [972, 290], [972, 312], [950, 316], [948, 384], [940, 411], [920, 432], [894, 445], [862, 445], [853, 440], [810, 440], [786, 450], [766, 448],
    [720, 442], [700, 444], [660, 460],
  ], GUARD_HALF, 0.022, [GUARD]),
];

/** 회색 손잡이: 둥근 속틀 위에 납작한 판을 덧댔다 */
const buildGrip = () => [
  slab([
    [463, 268], [577, 268], [581, 296], [590, 309], [654, 312], [651, 326], [630, 388], [614, 450], [594, 520], [578, 600], [574, 618], [440, 618], [433, 600], [440, 545],
    [456, 490], [480, 422], [500, 376], [515, 345], [511, 326], [494, 320], [463, 314],
  ], GRIP_HALF, 0.045),
  slab([
    [519, 316], [585, 313], [646, 317], [641, 335], [622, 392], [620, 404], [606, 420], [599, 470], [598, 482], [579, 503], [576, 560], [558, 590], [552, 602], [435, 602],
    [442, 545], [458, 490], [482, 422], [502, 376], [518, 345],
  ], PANEL_HALF, 0.03),
];

/** 손잡이 앞쪽의 굴곡진 검은 띠와 탄창 */
const buildStrap = () => [
  slab(smoothOutline([
    [666, 412], [700, 408], [716, 420], [714, 436], [698, 446], [682, 464], [674, 486], [661, 518], [652, 560], [634, 606], [628, 650], [630, 684], [619, 700], [588, 700],
    [582, 660], [584, 625], [604, 580], [612, 516], [630, 484], [640, 440],
  ], 110), 0.142, 0.035),
  slab([[438, 612], [600, 612], [600, 700], [584, 700], [462, 662], [446, 648], [438, 630]], GRIP_HALF - 0.012, 0.03),
  slab([[640, 400], [670, 404], [610, 540], [590, 625], [576, 625], [590, 540]], 0.156, 0.012),
];

/** 은빛 멈치, 핀, 조준 장치 앞 고리와 뒤쪽 가늠자 */
const buildSteel = () => [
  slab([[598, 291], [662, 291], [688, 281], [689, 285], [664, 296], [598, 296]], FRAME_HALF + 0.018, 0.004),
  slab([[486, 98], [533, 90], [534, 102], [500, 109], [486, 109]], 0.06, 0.008),
  slab([[467, 110], [486, 109], [502, 119], [533, 124], [533, 128], [467, 128]], 0.105, 0.008),
  ...sides((side) => [
    ring(556, 214, side * (BARREL_R + 0.006), 0.108, 0.008),
    ring(532, 550, side * PANEL_HALF, 0.108, 0.007),
    screw(503, 187, side * 0.226, 0.028),
    screw(761, 332, side * 0.056, 0.022),
    block(0, 0, 0, 20 / SCALE, 4 / SCALE, 0.02, 0.004).rotateZ(0.32).translate(X(719), Y(372), side * 0.044),
  ]),
];

/** 방아쇠, 큰 나사와 어두운 틈 */
const buildDark = () => [
  pipe(1130, 1186, 0.158, BORE, BARREL_Y),
  trigger([[752, 308, 52], [747, 340, 42], [741, 374, 40], [746, 400, 40], [757, 418, 20]], 0.056),
  // 방아쇠 뒤쪽을 채우는 몸통
  slab([[704, 310], [745, 308], [736, 340], [728, 374], [736, 412], [708, 402], [698, 372]], 0.044, 0.012),
  slab([[533, 151], [535, 94], [566, 63], [592, 71], [558, 106], [546, 151]], OPTIC.half, 0.012),
  slab([[566, 62], [764, 62], [764, 74], [566, 74]], 0.075, 0.008),
  box(814, 260, 818, 292, FRAME_HALF + 0.002, 0.002),
  ...sides((side) => [
    screw(556, 214, side * (BARREL_R - 0.002), 0.104),
    screw(532, 550, side * (PANEL_HALF - 0.004), 0.104),
    // 뒤끝을 두른 네모난 홈
    ...[193, 214, 247].map((py) => block(X(352), Y(py), side * (0.228 - ((py - 215) / 130) ** 2), 20 / SCALE, 8 / SCALE, 0.03, 0.006)),
  ]),
  // 붉은 빛이 새는 자리의 테두리
  ...SLOTS.flatMap((px) => [10, 38, 66, 114, 142, 170].map((angle) => studAt(px, angle, 0.262, 34, 13, 0.012))),
  // 총구 마개를 두른 작은 구멍
  ...[28, 72, 108, 152, -28, -72, -108, -152].flatMap((angle) => [
    studAt(1187, angle, 0.2535, 9, 12, 0.02),
    new THREE.CylinderGeometry(0.016, 0.016, 0.01, 14).rotateZ(Math.PI / 2)
      .translate(X(1204), BARREL_Y + 0.184 * Math.sin(degrees(angle)), 0.184 * Math.cos(degrees(angle))),
  ]),
];

/** 큰 나사의 일자 홈. 총열 쪽과 손잡이 쪽이 서로 반대로 기울었다 */
const buildNotches = () => sides((side) => [
  block(0, 0, 0, 48 / SCALE, 3.5 / SCALE, 0.012, 0.003).rotateZ(0.78).translate(X(556), Y(214), side * (BARREL_R + 0.006)),
  block(0, 0, 0, 48 / SCALE, 3.5 / SCALE, 0.012, 0.003).rotateZ(-0.78).translate(X(532), Y(550), side * (PANEL_HALF + 0.004)),
]);

const buildBand = () => [tube([[463, 0.2], [463, 0.246], [477, 0.246], [477, 0.2]], BARREL_Y)];
const buildGlow = () => [
  ...SLOTS.flatMap((px) => [10, 38, 66, 114, 142, 170].map((angle) => studAt(px, angle, 0.264, 28, 7, 0.012))),
];

/** 뒤쪽 덮개에서 가늠자 쪽으로 휘어 넘어가는 전선 */
const buildCable = () => sides((side) => {
  const path = new THREE.CatmullRomCurve3([[438, 158, 0.19], [438, 142, 0.2], [448, 118, 0.18], [462, 99, 0.13], [475, 94, 0.1], [484, 104, 0.085], [488, 116, 0.08]]
    .map(([px, py, z]) => new THREE.Vector3(X(px), Y(py), side * z)));
  return [new THREE.TubeGeometry(path, 30, 0.026, 12)];
});

const DEFAULT_DECALS = [['label', 0.42, 0.041, 686, 122, OPTIC.half + 0.002]];

/**
 * 변형 모델은 바꿀 표면 이름과 각인, 덧붙일 부품만 넘긴다
 * @param {object} [options]
 * @param {string} [options.barrel] 매끈한 총열
 * @param {string} [options.sleeve] 붉은 빛이 새는 앞쪽 총열과 총구 마개
 * @param {string} [options.knurl] 마름모를 새긴 총열
 * @param {string} [options.body] 뒤쪽 덮개와 손잡이 앞 띠, 탄창
 * @param {string} [options.frame] 몸체와 방아쇠울
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.optic] 조준 장치
 * @param {string} [options.steel] 은빛 멈치와 핀
 * @param {string} [options.accent] 방아쇠와 나사, 어두운 틈
 * @param {string} [options.band] 총열 뒤쪽의 붉은 고리
 * @param {string} [options.glow] 총열에서 새어 나오는 빛
 * @param {string} [options.mark] 조준 장치 위의 노란 표시
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildChaoParts({
  barrel = 'barrel', sleeve = 'sleeve', knurl = 'knurl', body = 'body', frame = 'frame', grip = 'grip', optic = 'optic', steel = 'steel', accent = 'dark',
  band = 'band', glow = 'red', mark = 'yellow', decals = DEFAULT_DECALS, sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['barrel', barrel, buildBarrel(), 0.5, 3],
    ['knurl', knurl, buildKnurl(), 0.5, 5],
    ['sleeve', sleeve, [...buildSleeve(), ...buildMuzzle()], 0.5, 3],
    ['housing', body, buildHousing(), 0.6],
    ['optic', optic, buildOptic(), 0.6],
    ['frame', frame, buildFrame(), 0.6],
    ['grip', grip, buildGrip(), 0.7],
    ['strap', body, buildStrap(), 0.6],
    ['steel', steel, buildSteel(), 0.4],
    ['dark', accent, buildDark(), 0.4],
    ['notches', steel, buildNotches(), 0.4],
    ['cable', accent, buildCable(), 0.4],
    ['band', band, buildBand(), 0.4],
    ['glow', glow, buildGlow(), 0.4],
    ['mark', mark, [box(714, 60.5, 756, 68, 0.05, 0.003)], 0.4],
    ['lens', 'lens', [tube([[826, 0.12], [830, 0.06], [831, 0]], Y(OPTIC.px))], 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile, turns]) => {
    const geometry = mergeGeometries(pieces.map((g) => finish(g, tile)));
    return { name, geometry: turns ? wrapAround(geometry, turns) : geometry, material: { surface } };
  });
  shade(parts.map((part) => part.geometry));

  parts.push({ name: 'void', geometry: finish(plug(1140, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({
    name: 'decals',
    geometry: mergeGeometries(decals.flatMap((plate) => place(sheet, ...plate))).toNonIndexed(),
    material: { surface: 'decal' },
  });
  return parts;
}

export async function writeChao(outputPath) {
  const { decal, ...surfaces } = await buildChaoTextures();
  await writeModel(outputPath, 'chao', buildChaoParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/chao.glb');
  await writeChao(output);
  const { size } = await stat(output);
  console.log(`models/chao.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
