// 연소 모델 만들기: 도형을 조립해 models/scorch.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:scorch 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, decalPlane, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { ART, buildScorchTextures, CARD, DECALS } from './scorch-textures.mjs';

// 원본 그림(400x200)의 화소 위치를 그대로 쓰고, 80화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 80;
const X = (px) => (px - 200) / SCALE;
const Y = (py) => (98 - py) / SCALE;
const HALF = 0.17; // 위쪽 몸통의 절반 두께
const BODY_HALF = 0.18; // 그림이 그려진 아래 몸체
const GRIP_HALF = 0.17;
const WELL_HALF = 0.195; // 탄창
const BARREL_PX = 45.5;
const BARREL_Y = Y(BARREL_PX);
const BORE = 0.056;

const { slab, screw, box, rail, ring, place, pipe, plug, trigger } = createShapes(X, Y);

// 탄창은 뒤로 누워 있다. a 는 앞쪽, b 는 아래쪽으로 잰 거리(화소)
const TILT = Math.atan2(21.3, 48);
const well = (a, b) => [194.5 + a * Math.cos(TILT) - b * Math.sin(TILT), 72 + a * Math.sin(TILT) + b * Math.cos(TILT)];
const wellSlab = (outline, half, bevel, holes = []) => {
  const tilt = (list) => list.map(([a, b]) => well(a, b));
  return slab(tilt(outline), half, bevel, holes.map(tilt));
};

/** 앞쪽 끝을 아래로 갈수록 앞으로 내민다 */
function slantFront(geometry) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) if (p.getX(i) > X(305)) p.setX(i, p.getX(i) + (Y(33) - p.getY(i)) * 0.24);
  return geometry;
}

/** 총열을 가로지르지 않게 옆면에만 붙이는 얇은 판. reach 는 바깥 면까지의 거리 */
const onSides = (make, reach) => both((side) => make(0.012).translate(0, 0, side * (reach - 0.012)));

/** 뒷면에 거울처럼 뒤집은 짝을 만든다. 몸체 윤곽을 따라가는 그림은 양쪽이 같은 자리에 와야 한다 */
function mirrored(geometry) {
  const front = geometry.index ? geometry.toNonIndexed() : geometry;
  const back = front.clone().scale(1, 1, -1);
  for (const attribute of Object.values(back.attributes)) {
    const { array, itemSize } = attribute;
    for (let i = 0; i < array.length; i += 3 * itemSize) {
      for (let k = 0; k < itemSize; k += 1) [array[i + k], array[i + itemSize + k]] = [array[i + itemSize + k], array[i + k]];
    }
  }
  return [front, back];
}

/** 총열을 감싼 회색 위 몸통 */
const buildHousing = () => [
  slantFront(rail([[-HALF, 57.5], [HALF, 57.5], [HALF, 36], [HALF - 0.05, 33], [-HALF + 0.05, 33], [-HALF, 36]], 150, 320, 0.006, [[BARREL_PX, 0.098]])),
];

/** 뒤쪽 뚜껑과 매끈한 검은 띠, 총구까지 이어지는 아래쪽 검은 줄 */
const buildBlack = () => [
  rail([[-0.165, 58.3], [0.165, 58.3], [0.165, 34], [0.12, 31.2], [-0.12, 31.2], [-0.165, 34]], 66, 77.4, 0.014),
  slab([[146.5, 31], [155.5, 31], [155, 47], [155, 58], [141.5, 58], [143, 46]], HALF + 0.014, 0.02),
  ...onSides((half) => slantFront(box(150, 49.6, 320, 57.6, half, 0.001)), HALF + 0.008),
];

/** 가죽을 감은 뒤쪽 몸통 */
const buildWrap = () => [
  slab([[82, 32.4], [106, 32.4], [120, 34.6], [132, 32], [147, 31], [143.2, 46], [141.8, 58], [82, 58]], HALF + 0.004, 0.035),
];

/** 위에 얹은 가죽 덮개 */
const buildCover = () => [
  slab([[163.6, 22.4], [185.4, 24.4], [185.4, 40], [202, 46.8], [163.6, 46.8]], HALF + 0.018, 0.02),
  slab([[185, 24.3], [241, 30], [241.6, 33.6], [236, 46.8], [202, 47.4], [186, 40]], HALF + 0.026, 0.024),
];

/** 방아쇠울 안쪽과 손잡이 앞쪽의 빈자리 */
const GUARD = smoothOutline([
  [149, 77], [166, 76.6], [182, 77], [184, 80], [181.5, 88], [178, 96], [174, 98.8], [158, 98.4], [149, 96.4], [143.4, 91], [142.4, 84], [144.4, 79.4],
], 60);

/** 그림이 그려진 아래 몸체 */
const BODY = [
  [137, 59], [327.4, 59], [329, 63], [331.4, 78], [332.6, 88], [331.6, 95.6], [329.4, 101.8], [325, 104.6], [205, 104.6], [196, 90], [188, 77], [184, 76.2], [137, 76.2],
];
const buildBody = () => [slab(BODY, BODY_HALF, 0.012)];

/** 몸체 윤곽대로 오린 그림. 방아쇠울 앞을 투명한 판이 가리지 않게 한다 */
function buildArt(sheet) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(BODY.map(([px, py]) => new THREE.Vector2(px, -py))));
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  const [left, top, width, height] = sheet.art;
  for (let i = 0; i < p.count; i += 1) {
    const [px, py] = [p.getX(i), Math.max(-p.getY(i), ART.top)];
    p.setXYZ(i, X(px), Y(py), BODY_HALF + 0.002);
    uv.setXY(i, (left + ((px - ART.left) / ART.width) * width) / sheet.size, (top + ((py - ART.top) / ART.height) * height) / sheet.size);
  }
  return g;
}

/** 손잡이 앞쪽 기둥, 얇은 방아쇠울, 탄창 아래로 이어지는 받침대 */
const buildStrap = () => [
  slab([
    [138, 72], [190, 72], [190, 105], [160, 105], [152, 103.8], [147, 101.4], [140, 104], [130, 104], [134, 84],
  ], 0.085, 0.014, [GUARD]),
  slab([[137, 60], [150, 72], [149, 76.6], [144.4, 79.4], [142.4, 84], [143.4, 91], [146.6, 95.6], [146, 101.8], [138, 107], [126, 107], [132, 74]], 0.15, 0.03),
  slab([[117, 142], [126, 143], [128.6, 148], [149, 160.4], [166, 160], [166, 171], [149, 168.6], [144.6, 165.8], [121.6, 153.4]], 0.075, 0.016),
];

const buildGrip = () => [
  slab([
    ...smoothOutline([
      [94, 59], [94, 64], [90.6, 69], [92, 71.8], [99.6, 77], [101.6, 83], [98.6, 90], [92, 102], [84.4, 118], [80, 130], [78.4, 141], [80, 146], [98, 149],
      [116, 152], [124, 149], [126.4, 140], [129.4, 131], [133.4, 117], [138, 105], [142, 97], [141.6, 84], [141, 72], [140, 59.4], [118, 58.4],
    ], 110),
  ], GRIP_HALF, 0.05),
  // 무늬가 있는 옆판
  slab([[109, 60.6], [137.6, 60.6], [134, 77], [115.4, 143.6], [85, 139.8], [90, 123], [101, 101], [108.6, 84]], GRIP_HALF + 0.01, 0.012),
];

/** 회녹색 부품: 뒤쪽 조준기, 손잡이 바닥, 탄창 바닥 */
const buildOlive = () => [
  slab([[104, 22.4], [106.6, 20.2], [155, 20.6], [155, 31.4], [131, 31.4], [122, 35], [108, 34.6], [106.8, 27.4], [103.4, 26.4]], 0.1, 0.014),
  slab([[104, 24], [106.6, 20.6], [118, 20.6], [118, 27], [104, 27]], 0.12, 0.01),
  slab([[78.2, 143], [98, 145.8], [105.6, 150.6], [118, 153], [117.4, 159.4], [92, 159.6], [79.6, 156.4], [76.8, 151.6]], GRIP_HALF + 0.012, 0.03),
  slab([
    [149.6, 167.6], [154.4, 160], [162, 160], [166.4, 157.6], [171, 157.8], [190, 160.6], [212.4, 163.4], [205, 179], [178, 174.8], [158, 172.6],
  ], WELL_HALF + 0.012, 0.02),
  slab([[160, 165], [166.6, 162], [178, 162.2], [172, 168], [168.6, 172.6], [160, 171.4]], WELL_HALF + 0.024, 0.01),
];

/** 천 아래의 탄창과 금빛 테 */
const buildWell = () => [wellSlab([[-1, 0], [52, 0], [52, 90], [-6, 97], [-6, 14]], WELL_HALF - 0.004, 0.03)];
const buildBrass = () => [
  wellSlab([[-0.6, -0.8], [52.6, -0.8], [52.6, 78], [-0.6, 78]], WELL_HALF + 0.006, 0.008, [[[2.6, 2.4], [49.4, 2.4], [49.4, 75], [2.6, 75]]]),
  ...mirrored(buildFlame()),
];

/** 불꽃이 사방으로 뻗은 금빛 장식. 가운데가 솟고 불꽃마다 능선이 있다 */
function buildFlame() {
  const outline = [
    [231, 83], [239.6, 85], [237, 80], [244.6, 81.4], [244.4, 76.6], [250, 79.4], [254.6, 74], [255.6, 79.8], [262, 72.8], [260.6, 81], [267.6, 79.6], [262.6, 84.6],
    [272.4, 84], [263.4, 88.4], [272, 95], [261.4, 92.4], [264.6, 98.6], [256, 94.8], [251, 98.8], [246.4, 94.8], [238.6, 98.6], [240.4, 92.2], [231.6, 94.4], [238.6, 88.8],
  ];
  const at = ([px, py], lift) => [X(px), Y(py), BODY_HALF + lift];
  const center = at([250.6, 86.4], 0.055);
  const rim = outline.map((point, i) => at(point, i % 2 ? 0.02 : 0.012));
  const position = rim.flatMap((point, i) => [...center, ...rim[(i + 1) % rim.length], ...point]);
  const star = new THREE.BufferGeometry();
  star.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  const dome = new THREE.SphereGeometry(0.066, 28, 10, 0, 2 * Math.PI, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 0.9, 0.5)
    .translate(center[0], center[1], BODY_HALF + 0.028).toNonIndexed();
  for (const name of ['normal', 'uv']) dome.deleteAttribute(name);
  return mergeGeometries([star, dome]);
}

/** 탄창을 동여맨 천. 끝이 옆으로 조금 튀어나와 있다 */
const buildCloth = () => {
  // [왼쪽 끝, 오른쪽 끝, 굵기, 두께]
  const bands = [
    [[182.6, 83], [239, 109], 8.4, 0.026], [[179.4, 92], [237, 115.4], 8, 0.034], [[173, 107.4], [233.6, 121.4], 7.4, 0.028], [[169.8, 115], [231, 128], 7.6, 0.036],
    [[161, 135.4], [217, 154.6], 8, 0.032], [[180, 97], [236, 119], 4, 0.018],
  ];
  const folds = [[[165.4, 121.6], [175, 124.6]], [[162.6, 127.4], [173, 131]]];
  const strip = ([lx, ly], [rx, ry], wide, half, bevel) => {
    const [dx, dy] = [rx - lx, ry - ly];
    const unit = wide / 2 / Math.hypot(dx, dy);
    const along = (t, side) => [lx + dx * t - dy * unit * side, ly + dy * t + dx * unit * side];
    return slab([along(0, -1), along(0.5, -1.1), along(1, -1), along(1, 1), along(0.5, 0.9), along(0, 1)], half, bevel);
  };
  return [
    ...bands.map(([from, to, wide, lift]) => strip(from, to, wide, WELL_HALF + lift, 0.024)),
    ...folds.map(([from, to]) => strip(from, to, 5.4, WELL_HALF + 0.02, 0.024)),
  ];
};

const WRAP_SCREWS = [[89.8, 40.8, 0.054], [105.2, 50.6, 0.05]];

/** 은빛 줄과 나사, 레버 */
const buildSteel = () => [
  ...onSides((half) => slantFront(box(154.6, 47, 320, 49.8, half, 0.001)), HALF + 0.012),
  box(77, 31, 82.6, 35.6, 0.158, 0.006),
  slab([[157, 60.8], [178.4, 59.4], [178, 62.6], [170, 65.2], [159, 66.6], [157.6, 65.6]], BODY_HALF + 0.024, 0.008),
  slantFront(box(140, 57.8, 320, 59.2, HALF + 0.014, 0.001)),
  box(176, 39.4, 184, 41.2, HALF + 0.03, 0.004), box(176.6, 42.4, 183.6, 44.2, HALF + 0.03, 0.004),
  ...WRAP_SCREWS.flatMap(([px, py, radius]) => both((side) => ring(px, py, side * (HALF + 0.004), radius, 0.011))),
  ...both((side) => ring(135, 96, side * 0.152, 0.034, 0.009)),
  ...both((side) => screw(190.4, 67, side * (BODY_HALF - 0.002), 0.03)),
  ...[235.4, 257.6].flatMap((px) => both((side) => screw(px, 63.4, side * (BODY_HALF - 0.004), 0.022))),
  ...[258, 312].flatMap((px) => both((side) => screw(px, 37.4, side * (HALF - 0.007), 0.012))),
  box(279, 53, 305, 54.6, HALF + 0.018, 0.003), slab([[303.4, 54.6], [305.6, 51.4], [307.4, 51.4], [305.6, 57], [303.4, 57]], HALF + 0.018, 0.003),
  pipe(324.6, 326.6, 0.094, BORE + 0.012, BARREL_Y),
];

/** 노란 표시띠 */
const buildYellow = () => [box(77.4, 42, 82.4, 44, 0.156, 0.003), box(77.4, 46.4, 82.4, 50, 0.156, 0.003)];

/** 방아쇠, 가늠자, 나사 속, 총열 창, 앞면의 가로 홈 */
const buildDark = () => [
  rail([[-0.15, 57.6], [0.15, 57.6], [0.15, 35], [0.11, 32], [-0.11, 32], [-0.15, 35]], 76, 84, 0.004),
  ...both((side) => box(106, 18.6, 116, 21.4, 0.028, 0.006).translate(0, 0, side * 0.07)),
  slab([[162.6, 24], [165, 24], [165, 31.4], [162.6, 31.4]], HALF - 0.02, 0.006),
  slab([[304, 34], [305.6, 30], [308.4, 28.4], [312, 28.4], [314, 30], [314.4, 34]], 0.03, 0.008),
  box(155, 32, 163, 33.8, 0.09, 0.004),
  ...[[266.4, 3], [304.6, 4.4]].flatMap(([px, r]) => onSides((half) => slab([[px - r, 47], [px - r, 43.6], [px - r * 0.6, 42.2], [px + r * 0.6, 42.2], [px + r, 43.6], [px + r, 47]], half, 0.003), HALF + 0.004)),
  ...WRAP_SCREWS.flatMap(([px, py, radius]) => both((side) => screw(px, py, side * (HALF - 0.004), radius - 0.006))),
  ...both((side) => screw(135, 96, side * 0.144, 0.03)),
  ...[69, 75.6, 82.2, 88.8].map((py, i) => box(318, py, [331, 332, 332.9, 333][i], py + 3, 0.1, 0.006)),
  pipe(300, 326, 0.09, BORE, BARREL_Y),
  trigger([[154.4, 73, 9], [155.4, 81, 7], [158, 88, 5.2], [162.6, 93.4, 3]], 0.056, [28, 20]),
];

/** 그림과 표시. 탄창 카드는 탄창과 함께 기울인다 */
function buildDecals(sheet) {
  const card = decalPlane(sheet, 'card', CARD.width / SCALE, CARD.height / SCALE).rotateZ(-TILT);
  const [cx, cy] = well(2 + CARD.width / 2, 1.6 + CARD.height / 2);
  return [
    ...mirrored(buildArt(sheet)),
    ...mirrored(card.translate(X(cx), Y(cy), WELL_HALF)),
    ...[
      ['mark', 0.3, 0.36, 119, 95, GRIP_HALF + 0.012, -0.28],
      ['digits', 0.15, 0.062, 196.6, 164.8, WELL_HALF + 0.014, -0.14],
      ['plate', 0.21, 0.06, 167.4, 62.8, BODY_HALF + 0.026, 0.1],
      ['label', 0.11, 0.04, 141, 24.4, 0.102],
    ].flatMap((plate) => place(sheet, ...plate)).map((g) => g.toNonIndexed()),
  ];
}

/**
 * 변형 모델은 바꿀 표면 이름만 넘긴다
 * @param {object} [options]
 * @param {string} [options.housing] 총열을 감싼 위 몸통
 * @param {string} [options.body] 아래 몸체
 * @param {string} [options.wrap] 뒤쪽을 감은 가죽
 * @param {string} [options.cover] 위에 얹은 덮개
 * @param {string} [options.grip] 손잡이
 * @param {string} [options.base] 조준기와 바닥 부품
 * @param {string} [options.strap] 탄창을 동여맨 천
 * @param {string} [options.accent] 탄창의 테와 불꽃 장식
 * @param {Record<string, number[]>} [options.sheet] 그림 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildScorchParts({
  housing = 'housing', body = 'black', wrap = 'wrap', cover = 'cover', grip = 'grip', base = 'olive', strap = 'strap', accent = 'brass',
  sheet = DECALS, extra = [],
} = {}) {
  const parts = [
    ['housing', housing, buildHousing(), 1],
    ['black', 'black', buildBlack(), 1],
    ['wrap', wrap, buildWrap(), 0.32],
    ['cover', cover, buildCover(), 0.22],
    ['body', body, buildBody(), 1],
    ['frame', 'dark', buildStrap(), 0.5],
    ['grip', grip, buildGrip(), 0.24],
    ['base', base, buildOlive(), 1],
    ['well', 'dark', buildWell(), 0.5],
    ['brass', accent, buildBrass(), 0.5],
    ['cloth', strap, buildCloth(), 0.4],
    ['steel', 'steel', buildSteel(), 0.5],
    ['yellow', 'yellow', buildYellow(), 0.5],
    ['dark', 'dark', buildDark(), 0.5],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));

  parts.push({ name: 'void', geometry: finish(plug(303, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({ name: 'decals', geometry: mergeGeometries(buildDecals(sheet)), material: { surface: 'decal' } });
  return parts;
}

export async function writeScorch(outputPath) {
  const { decal, ...surfaces } = await buildScorchTextures();
  await writeModel(outputPath, 'scorch', buildScorchParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/scorch.glb');
  await writeScorch(output);
  const { size } = await stat(output);
  console.log(`models/scorch.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
