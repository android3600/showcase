// DR5 노바 모델 만들기: 도형을 조립해 models/nova.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:nova 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, createShapes, decalPlane, finish, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { buildNovaTextures, DECALS } from './nova-textures.mjs';

// 6.65배로 키운 그림에서 잰 위치를 그대로 쓰고, 620화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 620;
const X = (px) => (px - 1100) / SCALE;
const Y = (py) => (550 - py) / SCALE;
const UPPER_HALF = 0.142;
const PANEL_HALF = 0.158;
const SHROUD_HALF = 0.1;
const GRIP_HALF = 0.182;
const BARREL_Y = Y(350);
const LOWER_Y = Y(487);
const BORE = 0.066;
const DRUM_PX = 503; // 실린더 축의 높이
const DRUM_Y = Y(DRUM_PX);
const DRUM_R = 222;

const { slab, screw, box, rail, ring, place, pipe, plug, tube } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();

/** 찍은 점을 지나는 매끄러운 선. 끝과 끝은 잇지 않는다 */
const flow = (points, count = 40) => new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  .getSpacedPoints(count).map(({ x, y }) => [x, y]);

/** 실린더 옆면에 놓을 도형을 축 둘레로 돌린다. angle 0 이 옆, 90 이 위(도) */
function around(geometry, angle) {
  geometry.translate(0, -DRUM_Y, 0);
  geometry.rotateX((-angle * Math.PI) / 180);
  return geometry.translate(0, DRUM_Y, 0);
}

/** 등부터 손잡이까지 한 덩어리로 감싼 고무의 옆모습 */
const RUBBER = [
  ...flow([[690, 76], [660, 68], [620, 52], [540, 47], [450, 51], [380, 76], [320, 124], [283, 180], [268, 235], [268, 300], [286, 340], [312, 368],
    [316, 402], [290, 445], [230, 500], [170, 580], [110, 690], [75, 780], [55, 852]], 60),
  [376, 986],
  ...flow([[378, 945], [392, 895], [426, 868], [439, 838], [436, 802], [456, 772], [490, 746], [499, 715], [500, 682], [522, 650], [560, 628], [584, 598],
    [588, 560], [574, 512]], 44),
  [474, 447], [462, 400], [480, 350], [525, 325], [525, 268], [500, 266], [462, 248], [446, 210], [460, 175], [500, 160], [980, 160], [980, 76],
];

/** 윤곽에 가까울수록 얇게 깎아 손에 쥐는 물건처럼 둥글린다. 윗몸을 덮은 가는 팔은 좁게, 손잡이는 넓게 깎는다 */
function buildRubber() {
  const g = new TessellateModifier(0.05, 7).modify(slab(RUBBER, GRIP_HALF, 0.05));
  const p = g.getAttribute('position');
  const edges = RUBBER.map((point, i) => {
    const [a, b] = [point, RUBBER[(i + 1) % RUBBER.length]].map(([px, py]) => new THREE.Vector3(X(px), Y(py), 0));
    return new THREE.Line3(a, b);
  });
  const [here, near] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 1) {
    here.set(p.getX(i), p.getY(i), 0);
    const gap = Math.min(...edges.map((edge) => edge.closestPointToPoint(here, true, near).distanceTo(here)));
    const wide = 0.066 + 0.08 * THREE.MathUtils.smoothstep(X(640) - here.x, 0, 0.25);
    const rise = Math.sqrt(1 - (1 - Math.min(1, gap / wide)) ** 2);
    const limit = GRIP_HALF * (0.42 + 0.58 * rise);
    p.setZ(i, THREE.MathUtils.clamp(p.getZ(i), -limit, limit));
  }
  return [g];
}

/** 손가락이 들어가는 방아쇠울 안쪽 */
const GUARD = smoothOutline([[640, 412], [760, 410], [860, 411], [905, 432], [921, 480], [919, 560], [890, 608], [780, 614], [655, 613], [606, 592], [592, 540], [597, 465]]);

/** 윗몸과 방아쇠울, 실린더 뒤의 받침 */
const buildFrame = () => [
  slab([[440, 150], [980, 150], [980, 100], [1112, 100], [1138, 119], [1368, 119], [1368, 288], [1030, 288], [990, 380], [600, 380], [440, 270]], UPPER_HALF, 0.012),
  slab([[460, 330], [545, 326], [642, 376], [1040, 376], [1040, 660], [1096, 700], [1096, 727], [958, 727], [941, 710], [934, 657], [900, 650], [650, 652], [590, 628],
    [560, 560], [470, 450]], 0.112, 0.022, [GUARD]),
  tube([[960, 0], [962, 70], [980, 128], [1006, 180], [1032, 212], [1044, 212], [1044, 0]].map(([px, r]) => [px, r / SCALE]), DRUM_Y),
];

/** 각인이 붙는 옆판 */
const buildPanel = () => [
  slab([[694, 196], [1170, 196], [1170, 284], [1034, 284], [992, 375], [642, 375], [548, 326], [530, 318], [530, 264], [694, 264]], PANEL_HALF, 0.01),
];

const VENTS = [[1448, 1594], [1686, 1834], [1925, 2072]].map(([left, right]) => [[left, 206], [right, 206], [right, 235], [left, 235]]);

/** 총열 위 덮개. 옆으로 뚫린 틈이 세 개 있다 */
const buildShroud = () => [
  slab([[1370, 110], [1402, 110], [1462, 153], [1895, 153], [1998, 101], [2152, 101], [2152, 284], [1370, 284]], SHROUD_HALF, 0.01, VENTS),
];

/** 윗면의 밝은 띠와 실린더 앞뒤 고리, 나사 */
const buildSteel = () => [
  box(978, 89, 1366, 130, UPPER_HALF - 0.03, 0.01),
  box(1378, 107, 2010, 176, SHROUD_HALF - 0.032, 0.01),
  tube([[1040, 0], [1040, 208], [1050, 219], [1096, 225], [1106, 218], [1106, 0]].map(([px, r]) => [px, r / SCALE]), DRUM_Y),
  tube([[1456, 0], [1456, 219], [1464, 225], [1488, 223], [1520, 207], [1544, 186], [1544, 0]].map(([px, r]) => [px, r / SCALE]), DRUM_Y),
];

/** 홈이 난 묶음과 매끈한 면이 번갈아 여섯 번 도는 실린더 몸통 */
function buildDrum() {
  const section = [];
  for (let k = 0; k < 6; k += 1) {
    const at = (degree, depth) => {
      const angle = ((k * 60 + degree) * Math.PI) / 180;
      section.push([Math.cos(angle) * (DRUM_R - 5 - depth) / SCALE, DRUM_PX - Math.sin(angle) * (DRUM_R - 5 - depth)]);
    };
    for (const center of [-10.4, -5.2, 0, 5.2, 10.4]) {
      at(center - 1.5, 0);
      at(center + 1.5, 0);
      at(center + 1.9, 11);
      at(center + 3.3, 11);
    }
    for (let degree = 14.5; degree <= 46; degree += 3.5) at(degree, 0);
    at(46.4, 11);
    at(47.6, 11);
  }
  return [rail(section, 1100, 1462, 0.004)];
}

/** 약실 자리: 둥근 앞면에 비스듬히 놓은 고리와 어두운 원판 */
const chamber = (make) => Array.from({ length: 6 }, (_, k) => {
  const g = make();
  g.rotateY(0.72); // 둥근 앞면의 기울기에 맞춘다
  g.translate(X(1567), DRUM_Y, 145 / SCALE);
  return around(g, k * 60 + 30);
});
const buildMouths = () => chamber(() => new THREE.CircleGeometry(0.047, 28).translate(0, 0, 0.014));

/** 실린더 앞의 둥근 면과 방아쇠 뒤 안전쇠, 홈, 나사 */
const buildDark = () => [
  tube([[1540, 0], [1540, 186], [1560, 160], [1580, 124], [1594, 80], [1602, 60], [1602, 0]].map(([px, r]) => [px, r / SCALE]), DRUM_Y),
  slab([[738, 430], [752, 480], [779, 546], [768, 560], [748, 545], [728, 470]], 0.018, 0.005),
  slab(smoothOutline([[454, 211], [470, 180], [510, 173], [640, 173], [652, 190], [652, 232], [640, 249], [510, 249], [470, 242]]), UPPER_HALF + 0.014, 0.012),
  box(2050, 138, 2112, 172, SHROUD_HALF + 0.002, 0.003),
  box(2116, 104, 2122, 282, SHROUD_HALF + 0.002, 0.002),
  box(2140, 128, 2154, 246, 0.04, 0.006), // 덮개 앞면의 홈 (상상해서 채운 자리)
  // 실린더에 새긴 더하기와 빼기 표시
  ...Array.from({ length: 6 }, (_, k) => {
    const lift = (DRUM_R - 5) / SCALE;
    const bar = (w, h) => new THREE.BoxGeometry(w / SCALE, h / SCALE, 0.012).translate(X(1379), DRUM_Y, lift);
    return (k % 2 ? [bar(62, 12)] : [bar(62, 12), bar(13, 46)]).map((g) => around(g, 30 + k * 60));
  }).flat(),
  ...sides((side) => [
    screw(523, 397, side * 0.152, 0.082), screw(170, 775, side * (GRIP_HALF - 0.004), 0.05),
    screw(655, 348, side * PANEL_HALF, 0.024), screw(1140, 224, side * PANEL_HALF, 0.024), screw(1406, 246, side * SHROUD_HALF, 0.016),
  ]),
];

/** 몸체색의 작은 부품: 뒤쪽 둥근 단추, 나사 가운데, 가늠쇠 */
const buildDetail = () => [
  slab([[1996, 104], [2010, 92], [2072, 58], [2098, 55], [2092, 72], [2092, 104]], 0.034, 0.006),
  ...sides((side) => [
    screw(523, 397, side * 0.158, 0.064), ring(523, 397, side * 0.162, 0.066, 0.008), ring(170, 775, side * (GRIP_HALF + 0.002), 0.046, 0.009),
    screw(170, 775, side * GRIP_HALF, 0.022), ring(655, 348, side * (PANEL_HALF + 0.006), 0.022, 0.005), ring(1140, 224, side * (PANEL_HALF + 0.006), 0.022, 0.005),
  ]),
  ...chamber(() => new THREE.TorusGeometry(0.05, 0.009, 10, 32).translate(0, 0, 0.008)),
];

/** 손잡이 바닥판 */
const buildBase = () => [
  slab([[56, 850], [380, 988], [369, 1014], [383, 1044], [370, 1084], [330, 1080], [72, 964], [38, 936], [38, 890]], GRIP_HALF + 0.006, 0.026),
];

/** 굵은 위아래 총열 끝 */
const buildSleeves = () => [
  pipe(1763, 2160, 0.13, BORE, BARREL_Y), pipe(1763, 2150, 0.094, 0.05, LOWER_Y),
  tube([[1560, 0], [1560, 0.078], [1770, 0.078], [1770, 0]], LOWER_Y),
  tube([[2090, 0.052], [2090, 0]], LOWER_Y),
];

/** 붉은 속 총열과 총구 띠 */
const buildRed = () => [
  tube([[1500, 0], [1500, 0.106], [1770, 0.106], [1770, 0]], BARREL_Y),
  tube([[2116, 0.128], [2116, 0.1325], [2124, 0.1325], [2124, 0.128]], BARREL_Y),
];

/** 각지게 깎은 방아쇠 */
const buildTrigger = () => [
  slab([[612, 440], [640, 405], [742, 405], [743, 480], [752, 530], [764, 582], [758, 591], [732, 591], [722, 566], [713, 534], [672, 532], [664, 524], [661, 494], [636, 466]], 0.05, 0.014),
];

/** 틈새 그림자 위에 자리마다 다른 색을 곱한다 */
function stain(geometry, tint) {
  const p = geometry.getAttribute('position');
  const color = geometry.getAttribute('color');
  for (let i = 0; i < p.count; i += 1) {
    const [r, g, b] = tint(p.getX(i) * SCALE + 1100, 550 - p.getY(i) * SCALE);
    const shadow = color.getX(i);
    color.setXYZ(i, shadow * r, shadow * g, shadow * b);
  }
}

/** 이 자리에서 총열 부근 옆면이 튀어나온 정도. 붓칠처럼 굴곡을 따라가는 그림에 쓴다 */
function sideAt(px, py) {
  const y = Y(py);
  const round = (radius, center) => Math.sqrt(Math.max(0, radius ** 2 - (y - center) ** 2));
  const sleeve = px > 1763;
  return Math.max(py < 284 ? SHROUD_HALF : 0, round(sleeve ? 0.13 : 0.106, BARREL_Y), round(sleeve ? 0.094 : 0.078, LOWER_Y));
}

/** 덮개와 총열에 걸쳐 두르는 그림. 덮개의 뚫린 틈 위에는 그리지 않는다 */
export const wrapBarrel = (sheet, name, left, top, right, bottom) => both((side) => {
  const g = decalPlane(sheet, name, X(right) - X(left), Y(top) - Y(bottom), 44).toNonIndexed();
  if (side < 0) g.rotateY(Math.PI);
  g.translate((X(left) + X(right)) / 2, (Y(top) + Y(bottom)) / 2, 0);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  const [points, coords] = [[], []];
  const at = (i) => [p.getX(i) * SCALE + 1100, 550 - p.getY(i) * SCALE];
  for (let i = 0; i < p.count; i += 3) {
    const corners = [i, i + 1, i + 2];
    const open = corners.some((k) => VENTS.some(([[l, t], , [r, b]]) => {
      const [px, py] = at(k);
      return px > l && px < r && py > t && py < b;
    }));
    if (open) continue;
    for (const k of corners) {
      points.push(p.getX(k), p.getY(k), side * (sideAt(...at(k)) + 0.005));
      coords.push(uv.getX(k), uv.getY(k));
    }
  }
  const result = new THREE.BufferGeometry();
  result.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  result.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2));
  result.computeVertexNormals();
  return result;
});

/** 위 총열 끝에 두른 가는 고리들 */
export const buildHoops = (...places) => places.map((px) => tube([[px, 0.129], [px + 2, 0.1325], [px + 8, 0.1325], [px + 10, 0.129]], BARREL_Y));

const DEFAULT_DECALS = [['maker', 0.48, 0.1125, 856, 246, PANEL_HALF + 0.002]];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.grip] 등과 손잡이를 감싼 고무
 * @param {string} [options.base] 손잡이 바닥판
 * @param {string} [options.frame] 윗몸과 방아쇠울
 * @param {string} [options.panel] 각인이 붙는 옆판
 * @param {string} [options.shroud] 총열 위 덮개
 * @param {string} [options.steel] 윗면 띠와 실린더 고리
 * @param {string} [options.drum] 실린더 몸통
 * @param {string} [options.sleeves] 위아래 총열 끝
 * @param {string} [options.inner] 덮개 아래로 보이는 속 총열
 * @param {string} [options.trigger] 방아쇠
 * @param {string} [options.dark] 나사와 어두운 틈
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @param {(px: number, py: number) => number[]} [options.tint] 손잡이 고무에 자리마다 곱할 색 [빨강, 초록, 파랑]
 * @param {THREE.BufferGeometry[]} [options.paint] 각인 모음을 쓰는, 옆면이 아닌 곳에 두를 그림
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildNovaParts({
  grip = 'rubber', frame = 'frame', panel = frame, base = panel, shroud = frame, steel = 'steel', drum = 'drum', sleeves = 'barrel', inner = 'red',
  trigger = 'brass', dark = 'dark', decals = DEFAULT_DECALS, sheet = DECALS, extra = [], tint, paint = [],
} = {}) {
  const parts = [
    ['grip', grip, buildRubber(), 0.24],
    ['base', base, buildBase(), 0.4],
    ['frame', frame, buildFrame(), 0.4],
    ['panel', panel, buildPanel(), 0.4],
    ['shroud', shroud, buildShroud(), 0.4],
    ['steel', steel, buildSteel(), 0.32],
    ['drum', drum, buildDrum(), 0.7],
    ['sleeves', sleeves, buildSleeves(), 0.3],
    ['inner', inner, buildRed(), 0.4],
    ['trigger', trigger, buildTrigger(), 0.4],
    ['dark', dark, buildDark(), 0.26],
    ['detail', frame, buildDetail(), 0.4],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  shade(parts.map((part) => part.geometry));
  if (tint) stain(parts[0].geometry, tint);

  parts.push({
    name: 'void',
    geometry: mergeGeometries([plug(1880, BORE + 0.001, BARREL_Y), ...buildMouths()].map((g) => finish(g, 1))),
    material: { surface: 'void' },
  });
  parts.push({
    name: 'decals',
    geometry: mergeGeometries([...decals.flatMap((plate) => place(sheet, ...plate)).map((g) => g.toNonIndexed()), ...paint]),
    material: { surface: 'decal' },
  });
  return parts;
}

export async function writeNova(outputPath) {
  const { decal, ...surfaces } = await buildNovaTextures();
  await writeModel(outputPath, 'nova', buildNovaParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/nova.glb');
  await writeNova(output);
  const { size } = await stat(output);
  console.log(`models/nova.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
