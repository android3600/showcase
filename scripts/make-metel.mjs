// 테크트로니카 메텔 모델 만들기: 도형을 조립해 models/metel.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:metel 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildMetelTextures, DECALS } from './metel-textures.mjs';
import { both, createShapes, finish, onSides, shade, smoothOutline, writeModel } from './model-tools.mjs';
import { smooth } from './texture-tools.mjs';

// 6배로 키운 그림에서 잰 위치를 그대로 쓰고, 540화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const SCALE = 540;
const X = (px) => (px - 1200) / SCALE;
const Y = (py) => (550 - py) / SCALE;
const FRAME_HALF = 0.165;
const GRIP_HALF = 0.185;
const LOW_HALF = 0.12;
export const BARREL_Y = Y(252);
const BORE = 0.082;
const DRUM_PX = 318; // 실린더 축의 높이
const DRUM_Y = Y(DRUM_PX);
const TUBE_PX = 463; // 아래 막대 축의 높이

const { slab, screw, box, rail, ring, place, plug, tube, trigger } = createShapes(X, Y);
const sides = (make) => both((side) => make(side)).flat();

/** 찍은 점을 지나는 매끄러운 선. 끝과 끝은 잇지 않는다 */
const flow = (points, count) => new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  .getSpacedPoints(count).map(({ x, y }) => [x, y]);

/** 양 끝이 둥근 길쭉한 윤곽. reach 는 가운데에서 둥근 끝의 중심까지 */
const pill = (px, py, reach, radius) => Array.from({ length: 28 }, (_, k) => {
  const angle = ((k + 0.5) / 28) * 2 * Math.PI - Math.PI / 2;
  return [px + (k < 14 ? reach : -reach) + Math.cos(angle) * radius, py + Math.sin(angle) * radius];
});

/** [화소 x, 화소 y, z] 점을 잇는 둥근 막대. 꺾인 자리는 조금만 둥글린다 */
function rod(points, radius, bend = 0.05) {
  const spots = points.map(([px, py, z = 0]) => new THREE.Vector3(X(px), Y(py), z));
  const path = new THREE.CurvePath();
  let from = spots[0];
  for (let i = 1; i < spots.length - 1; i += 1) {
    const before = spots[i].clone().add(spots[i - 1].clone().sub(spots[i]).setLength(bend));
    const after = spots[i].clone().add(spots[i + 1].clone().sub(spots[i]).setLength(bend));
    path.add(new THREE.LineCurve3(from, before));
    path.add(new THREE.QuadraticBezierCurve3(before, spots[i], after));
    from = after;
  }
  path.add(new THREE.LineCurve3(from, spots.at(-1)));
  const g = new THREE.TubeGeometry(path, points.length > 2 ? 70 : 12, radius, 14);
  const caps = [[spots[0], 0], [spots.at(-1), 1]].map(([spot, t]) => {
    const cap = new THREE.CircleGeometry(radius, 14);
    cap.lookAt(path.getTangentAt(t).multiplyScalar(t ? 1 : -1));
    return cap.translate(spot.x, spot.y, spot.z);
  });
  return [g, ...caps];
}

/**
 * 앞뒤로 단면이 변하는 덩어리
 * @param {[number, number, number, number, number?][]} stations [화소 x, 위, 아래, 두께 절반, 각진 정도(2 는 타원)]
 * @param {number} [bore] 앞면 가운데에 뚫을 총구의 반지름
 */
function loft(stations, bore = 0) {
  const count = 64;
  const rings = stations.map(([px, top, bottom, half, square = 2]) => Array.from({ length: count }, (_, k) => {
    const angle = (k / count) * 2 * Math.PI;
    const bow = (v) => Math.sign(v) * Math.abs(v) ** (2 / square);
    return new THREE.Vector3(X(px), Y((top + bottom) / 2) + bow(Math.sin(angle)) * ((bottom - top) / 2 / SCALE), bow(Math.cos(angle)) * half);
  }));
  const circle = (px, radius) => Array.from({ length: count }, (_, k) => {
    const angle = (k / count) * 2 * Math.PI;
    return new THREE.Vector3(X(px), BARREL_Y + Math.sin(angle) * radius, Math.cos(angle) * radius);
  });
  const front = stations.at(-1)[0];
  if (bore) rings.push(circle(front + 2, bore + 0.012), circle(front - 4, bore), circle(front - 78, bore));
  const triangles = [];
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let k = 0; k < count; k += 1) {
      const n = (k + 1) % count;
      const [a, b, c, d] = [rings[i][k], rings[i][n], rings[i + 1][k], rings[i + 1][n]];
      triangles.push(a, c, b, b, c, d);
    }
  }
  const lid = (list, flip) => {
    const center = list.reduce((sum, v) => sum.add(v), new THREE.Vector3()).divideScalar(count);
    list.forEach((v, k) => triangles.push(center, ...(flip ? [v, list[(k + 1) % count]] : [list[(k + 1) % count], v])));
  };
  lid(rings[0], true);
  if (!bore) lid(rings.at(-1), false);
  return new THREE.BufferGeometry().setFromPoints(triangles);
}

/** 등부터 손잡이까지 한 덩어리로 감싼 고무의 옆모습 */
const RUBBER = [
  [292, 258], [289, 300], ...flow([[288, 345], [298, 360], [330, 364], [390, 361], [450, 348], [505, 346], [538, 364], [553, 400], [552, 440], [534, 484],
    [490, 542], [440, 607], [400, 668], [370, 732], [348, 790], [334, 822]], 50),
  ...flow([[590, 976], [608, 960], [624, 922], [640, 882], [680, 836], [752, 792], [763, 762], [775, 725], [798, 705], [838, 695], [853, 668], [847, 610],
    [851, 570], [870, 536], [908, 510]], 44),
  [898, 496], ...flow([[757, 398], [735, 368], [718, 322], [710, 275], [705, 260], [690, 251]], 14), [300, 251],
];
const EDGES = RUBBER.map((point, i) => new THREE.Line3(...[point, RUBBER[(i + 1) % RUBBER.length]]
  .map(([px, py]) => new THREE.Vector3(X(px), Y(py), 0))));

/** 이 자리에서 고무가 옆으로 부푼 정도. 윤곽에 가까울수록 얇다. 몸체와 만나는 앞쪽은 덜 깎는다 */
function rubberHalf(x, y) {
  const [here, near] = [new THREE.Vector3(x, y, 0), new THREE.Vector3()];
  const gap = Math.min(...EDGES.map((edge) => edge.closestPointToPoint(here, true, near).distanceTo(here)));
  const wide = 0.07 + 0.07 * smooth(Y(330) - y, 0, 0.2);
  const rise = Math.sqrt(1 - (1 - Math.min(1, gap / wide)) ** 2);
  return GRIP_HALF * (0.5 + 0.5 * rise);
}

/**
 * 긴 모서리를 반으로 나누는 일을 되풀이한다. 맞닿은 두 면이 같은 자리에서 나뉘므로,
 * 나눈 점을 옮겨도 사이가 벌어지지 않는다 (three 의 TessellateModifier 는 틈이 생긴다)
 */
function subdivide(geometry, longest) {
  const p = (geometry.index ? geometry.toNonIndexed() : geometry).getAttribute('position');
  let list = Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i));
  for (let split = true; split;) {
    split = false;
    const next = [];
    for (let i = 0; i < list.length; i += 3) {
      const corners = list.slice(i, i + 3);
      const middles = corners.map((v, k) => {
        const w = corners[(k + 1) % 3];
        return v.distanceTo(w) > longest ? v.clone().add(w).multiplyScalar(0.5) : null;
      });
      const count = middles.filter(Boolean).length;
      if (count) split = true;
      // 나눌 모서리가 앞으로 오게 돌린다
      const turn = count === 1 ? middles.findIndex(Boolean) : count === 2 ? (middles.findIndex((m) => !m) + 1) % 3 : 0;
      const [a, b, c] = [0, 1, 2].map((k) => corners[(turn + k) % 3]);
      const [ab, bc, ca] = [0, 1, 2].map((k) => middles[(turn + k) % 3]);
      if (count === 0) next.push(a, b, c);
      else if (count === 1) next.push(a, ab, c, ab, b, c);
      else if (count === 2) next.push(ab, b, bc, a, ab, bc, a, bc, c);
      else next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
    list = next;
  }
  return new THREE.BufferGeometry().setFromPoints(list);
}

function buildRubber() {
  const g = subdivide(slab(RUBBER, GRIP_HALF, 0.006), 0.066);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const limit = rubberHalf(p.getX(i), p.getY(i));
    p.setZ(i, THREE.MathUtils.clamp(p.getZ(i), -limit, limit));
  }
  return [g];
}

/** 가늘게 쪼개진 면의 법선이 튀어 생기는 잔금을 없앤다: 옆면의 법선을 부푼 모양의 기울기로 다시 정한다 */
function smoothRubber(geometry) {
  const [p, n] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
  const step = 0.004;
  const known = new Map();
  const slope = (x, y) => {
    const key = `${x.toFixed(4)},${y.toFixed(4)}`;
    if (!known.has(key)) {
      const half = rubberHalf(x, y);
      known.set(key, [half, (rubberHalf(x - step, y) - rubberHalf(x + step, y)) / (2 * step), (rubberHalf(x, y - step) - rubberHalf(x, y + step)) / (2 * step)]);
    }
    return known.get(key);
  };
  const normal = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    const corners = [i, i + 1, i + 2].map((k) => [k, ...slope(p.getX(k), p.getY(k))]);
    if (corners.some(([k, half]) => half - Math.abs(p.getZ(k)) > 0.002)) continue; // 앞뒤 테두리 면은 그대로 둔다
    for (const [k, half, dx, dy] of corners) {
      if (half < GRIP_HALF * 0.6) continue; // 윤곽 바로 위에서는 기울기를 잴 수 없다
      normal.set(dx, dy, Math.sign(p.getZ(k))).normalize();
      n.setXYZ(k, normal.x, normal.y, normal.z);
    }
  }
}

/** 손잡이 옆면에 박은 단추 */
export const buildGripStud = (px, py, radius) => sides((side) => {
  const z = side * (rubberHalf(X(px), Y(py)) - 0.004);
  return [screw(px, py, z, radius), ring(px, py, z + side * 0.008, radius * 0.55, 0.005)];
});

/** 옆면의 길쭉한 홈 안에 선 빗살 */
export const buildSlotTeeth = () => [1003, 1022, 1041].flatMap((px) =>
  onSides((half) => slab([[px - 4, 289], [px + 4, 289], [px + 4, 317], [px - 4, 317]], half, 0.002), FRAME_HALF + 0.05));

/** 손잡이 옆면에 비스듬히 놓인 미끄럼 방지 줄. 부푼 면을 따라 붙인다 */
const RIBS = 17;
const buildRibs = () => sides((side) => Array.from({ length: RIBS }, (_, i) => {
  const t = i / (RIBS - 1);
  const [left, top] = [640 - 208 * t - 14 * Math.sin(t * Math.PI), 484 + 344 * t];
  const reach = 100 + 95 * Math.sin(Math.min(1, t * 1.9) * (Math.PI / 2)) - 88 * smooth(t, 0.55, 1);
  const points = Array.from({ length: 9 }, (_unused, k) => {
    const [px, py] = [left + (reach * k) / 8, top + (reach * 0.55 * k) / 8];
    const sink = k === 0 || k === 8 ? 0.012 : 0.002; // 끝은 살짝 묻는다
    return new THREE.Vector3(X(px), Y(py), side * (rubberHalf(X(px), Y(py)) - sink));
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 16, 0.013, 8);
}));

/** 방아쇠 위의 옆판과 실린더를 아래에서 받치는 틀 */
const buildFrame = () => [
  slab([[598, 218], [1040, 218], [1080, 300], [1080, 420], [1140, 470], [1640, 470], [1700, 455], [1722, 480], [1700, 510], [1620, 546], [1142, 546],
    [1062, 499], [900, 484], [757, 390], [735, 362], [718, 318], [708, 262], [690, 248], [598, 248]], FRAME_HALF, 0.014),
  box(300, 216, 700, 256, 0.15, 0.006),
  // 실린더 뒤를 감싼 어깨
  loft([[1000, 226, 330, 0.166, 5], [1050, 200, 385, 0.2, 4.4], [1110, 158, 428, 0.25, 3.8], [1160, 134, 452, 0.276, 3.4], [1190, 128, 458, 0.282, 3.4],
    [1234, 128, 458, 0.282, 3.4]]),
  // 아래 막대로 내려가는 기둥
  slab([[1896, 280], [1996, 280], [1996, 430], [1896, 430]], 0.085, 0.01),
];

/** 등줄기 위에 얹힌 긴 덮개 */
const buildTop = () => [
  slab([[294, 198], [400, 196], [440, 199], [596, 197], [600, 212], [298, 212]], 0.12, 0.004),
  slab([[596, 206], [848, 158], [858, 176], [1012, 176], [1012, 216], [596, 216]], 0.115, 0.012),
  slab([[905, 172], [938, 153], [1100, 151], [1118, 130], [1200, 130], [1200, 200], [905, 200]], 0.09, 0.01),
];

/** 총구 덮개 아래로 보이는 받침 */
const buildBracket = () => [
  slab([[1600, 146], [1700, 146], [1738, 196], [1850, 196], [1850, 292], [1800, 292], [1772, 266], [1600, 266]], 0.162, 0.012),
];

/** 실린더 앞을 막은 둥근 뚜껑 */
const buildCap = () => [
  tube([[1606, 0], [1606, 0.262], [1640, 0.262], [1668, 0.246], [1688, 0.21], [1700, 0.16], [1702, 0]], Y(332)),
];

/** 총열 아래 막대 */
const buildLower = () => [
  tube([[1704, 0], [1704, 38 / SCALE], [1990, 38 / SCALE], [1990, 34 / SCALE], [2000, 34 / SCALE], [2000, 40 / SCALE], [2094, 40 / SCALE], [2102, 36 / SCALE],
    [2102, 24 / SCALE], [2080, 24 / SCALE], [2080, 0]], Y(TUBE_PX)),
];

/** 손잡이 바닥판과 그 옆의 가는 줄 */
const buildBase = () => [
  slab([[584, 974], [334, 824], [316, 828], [300, 846], [295, 868], ...flow([[350, 935], [420, 1005], [500, 1050], [575, 1078], [592, 1074]], 16),
    [612, 1030], [586, 992]], GRIP_HALF - 0.012, 0.024),
  ...sides((side) => [slab([[372, 902], [500, 978], [494, 988], [366, 912]], 0.004, 0.0015).translate(0, 0, side * (GRIP_HALF - 0.011))]),
];

/** 방아쇠울 앞이 들어가는, 글자가 새겨진 통 */
const buildSleeve = () => sides((side) => [new THREE.CapsuleGeometry(0.052, 0.31, 6, 20).rotateZ(Math.PI / 2).translate(X(1499), Y(517), side * 0.14)]);

/** 양쪽 통에서 나와 가운데로 모이는 방아쇠울 */
const buildGuard = () => [
  slab([[846, 654], [908, 698], [1056, 698], [1088, 676], [1224, 514], [1262, 484], [1400, 484], [1400, 512], [1280, 512], [1246, 532], [1106, 697],
    [1064, 724], [900, 724], [838, 682]], 0.075, 0.02),
  slab([[1330, 484], [1400, 484], [1400, 546], [1330, 546]], 0.16, 0.012),
];

/** 총열과 막대 사이를 채우는 속 부품 */
const buildCore = () => [
  slab([[1600, 230], [1905, 230], [1905, 440], [1720, 480], [1600, 480]], 0.07, 0.008),
  slab([[1690, 260], [1770, 262], [1794, 290], [1788, 326], [1758, 350], [1690, 356]], 0.13, 0.02),
  slab([[1690, 374], [1752, 374], [1752, 392], [1690, 392]], 0.11, 0.008),
  // 덮개 아래로 보이는 실린더
  rail(Array.from({ length: 144 }, (_, k) => {
    const angle = (k / 144) * 2 * Math.PI;
    const groove = smooth(Math.cos(angle * 6), 0.55, 0.95) * 14;
    return [Math.cos(angle) * (146 - groove) / SCALE, DRUM_PX - Math.sin(angle) * (146 - groove)];
  }), 1232, 1612, 0.006),
];

/** 실린더 옆과 위를 감싼 매끈한 덮개 */
const coverSection = (grow = 0) => {
  const half = [[0.13, 128], [0.2, 136], [0.25, 156], [0.281, 190], [0.284, 230], [0.284, 342], [0.262, 354], [0.25, 412]].map(([z, py]) => [z + grow, py - grow * SCALE]);
  return [...half, ...half.map(([z, py]) => [-z, py]).reverse()];
};
const buildCover = () => [
  rail(coverSection(), 1240, 1550, 0.006),
];
const buildBezel = () => [rail(coverSection(-0.003), 1553, 1611, 0.006)];

/** 총구까지 덮은 둥근 앞머리 */
const buildShroud = () => [
  loft([[1604, 131, 156, 0.19, 3.6], [1697, 128, 156, 0.189, 3.6], [1734, 126, 205, 0.187, 3.5], [1810, 125, 207, 0.183, 3.4], [1840, 129, 208, 0.181, 3.3],
    [1842, 129, 290, 0.181, 3.3], [1880, 135, 290, 0.179, 3], [1930, 145, 290, 0.177, 2.7], [1975, 155, 294, 0.174, 2.5], [2002, 162, 318, 0.172, 2.4],
    [2028, 171, 338, 0.168, 2.3], [2048, 180, 340, 0.163, 2.2], [2066, 191, 326, 0.152, 2.1], [2078, 203, 306, 0.134, 2]], BORE),
];

/** 밝은 쇠: 등줄기의 얇은 띠, 실린더 아래 턱, 노리쇠 손잡이 */
const buildSteel = () => [
  box(296, 209, 1012, 217, 0.15, 0.003),
  box(1242, 408, 1610, 418, 0.256, 0.004),
  ...onSides((half) => slab([[836, 279], [918, 279], [930, 290], [930, 298], [836, 298]], half, 0.004), FRAME_HALF + 0.034),
];

/** 어두운 부품과 홈 */
const buildDark = () => [
  box(850, 180, 906, 206, 0.12, 0.004),
  // 노리쇠 손잡이 판
  ...onSides((half) => slab(smoothOutline([[806, 276], [870, 276], [925, 277], [943, 296], [940, 345], [936, 392], [904, 398], [858, 368], [806, 388],
    [764, 368], [749, 332], [764, 296]]), half, 0.008), FRAME_HALF + 0.02),
  // 덮개 이음매와 옆면의 긴 홈, 막대 밑의 돌기
  box(1549, 180, 1554, 340, 0.2815, 0.001),
  box(1808, 480, 1926, 514, 0.045, 0.006),
  ...onSides((half) => slab(smoothOutline([[1276, 380], [1290, 376], [1308, 380], [1312, 388], [1300, 394], [1276, 392]], 24), half, 0.002), 0.258),
  ...sides((side) => [
    screw(787, 640, side * (GRIP_HALF - 0.012), 0.077), screw(1277, 290, side * 0.279, 0.013), screw(1585, 290, side * 0.276, 0.013),
    screw(1225, 245, side * 0.279, 0.02), screw(1182, 200, side * 0.272, 0.024),
  ]),
  // 옆면의 길쭉한 단추
  ...onSides((half) => slab(pill(1022, 303, 24, 15), half, 0.004), FRAME_HALF + 0.045),
];

/** 몸체색의 작은 부품: 단추 테두리와 핀 */
const buildDetail = () => [
  ...onSides((half) => slab(pill(1022, 303, 24, 29), half, 0.008,
    [pill(1022, 303, 24, 17)]), FRAME_HALF + 0.052),
  ...sides((side) => [
    ring(806, 332, side * (FRAME_HALF + 0.02), 0.082, 0.008), screw(806, 332, side * (FRAME_HALF + 0.016), 0.046), ring(806, 332, side * (FRAME_HALF + 0.028), 0.032, 0.006),
    screw(905, 362, side * (FRAME_HALF + 0.018), 0.02), ring(905, 362, side * (FRAME_HALF + 0.027), 0.019, 0.005),
    screw(962, 452, side * (FRAME_HALF - 0.004), 0.022), ring(962, 452, side * (FRAME_HALF + 0.004), 0.024, 0.005),
    screw(966, 332, side * (FRAME_HALF - 0.004), 0.013), screw(956, 392, side * (FRAME_HALF - 0.004), 0.013),
    ring(787, 640, side * (GRIP_HALF + 0.002), 0.058, 0.012), screw(787, 640, side * GRIP_HALF, 0.024),
    ring(1182, 200, side * 0.283, 0.024, 0.005),
  ]),
];

/** 칠이 벗겨진 막대: 비스듬한 버팀대 한 쌍과 아래 막대 위의 띠 */
const buildRods = () => [
  ...sides((side) => rod([[1868, 288, side * 0.14], [1702, 494, side * 0.115]], 0.026)),
  box(1836, 418, 2004, 432, 0.05, 0.006),
];
const buildStruts = () => sides((side) => rod([[1932, 284, side * 0.12], [1772, 482, side * 0.095]], 0.034));

/** 앞머리는 총구로 갈수록 붉게 물들고 끝은 검다 */
export function blush(px, py) {
  const tip = smooth(px, 1850, 1990);
  const red = tip * smooth(262 - py, 0, 70) * (1 - 0.75 * smooth(px, 2040, 2076));
  const low = 0.5 - 0.36 * tip;
  return [low + 0.24 * red, low * (1 - 0.72 * red), low * (1 - 0.66 * red)];
}

/** 틈새 그림자 위에 자리마다 다른 색을 곱한다 */
function stain(geometry, tint) {
  const p = geometry.getAttribute('position');
  const color = geometry.getAttribute('color');
  for (let i = 0; i < p.count; i += 1) {
    const shadow = color.getX(i);
    color.setXYZ(i, ...tint(p.getX(i) * SCALE + 1200, 550 - p.getY(i) * SCALE).map((c) => c * shadow));
  }
}

const DEFAULT_DECALS = [['maker', 0.35, 0.058, 1499, 517, 0.1935]];

/**
 * 변형 모델은 바꿀 표면 이름과 각인만 넘긴다
 * @param {object} [options]
 * @param {string} [options.grip] 등과 손잡이를 감싼 고무
 * @param {string} [options.ribs] 손잡이의 미끄럼 방지 줄
 * @param {string} [options.frame] 옆판과 실린더 받침
 * @param {string} [options.detail] 핀과 단추 테두리
 * @param {string} [options.guard] 방아쇠울
 * @param {string} [options.top] 등줄기 위의 긴 덮개
 * @param {string} [options.cap] 실린더 앞의 둥근 뚜껑
 * @param {string} [options.bracket] 총구 덮개 아래 받침
 * @param {string} [options.cover] 실린더 덮개
 * @param {string} [options.bezel] 덮개 앞의 좁은 띠
 * @param {string} [options.shroud] 총구 쪽 앞머리
 * @param {string} [options.steel] 밝은 띠와 노리쇠 손잡이
 * @param {string} [options.dark] 홈과 나사, 노리쇠 판
 * @param {string} [options.base] 손잡이 바닥판
 * @param {string} [options.lower] 총열 아래 막대와 비스듬한 버팀대
 * @param {string} [options.sleeve] 글자가 새겨진 통
 * @param {string} [options.core] 실린더와 속 부품
 * @param {string} [options.rods] 칠이 벗겨진 버팀대
 * @param {string} [options.trigger] 방아쇠
 * @param {[string, ...number[]][]} [options.decals] 옆면 각인 [이름, 폭, 높이, 화소 x, 화소 y, z, 기울기]
 * @param {Record<string, number[]>} [options.sheet] 각인 모음의 자리표
 * @param {[string, string, THREE.BufferGeometry[], number][]} [options.extra] 덧붙일 부품 [이름, 표면, 도형, 질감 크기]
 * @param {Record<string, (px: number, py: number) => number[]>} [options.tints] 부품 이름마다, 자리에 따라 곱할 색 [빨강, 초록, 파랑]
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildMetelParts({
  grip = 'rubber', ribs = grip, frame = 'frame', detail = frame, guard = frame, top = frame, cap = frame, bracket = frame, cover = 'cover', bezel = cover,
  shroud = 'shroud', steel = 'steel', dark = 'dark', base = dark, lower = dark, sleeve = dark, core = dark, rods = 'rod', trigger: lever = 'dark', decals = DEFAULT_DECALS, sheet = DECALS, extra = [], tints = { shroud: blush },
} = {}) {
  const parts = [
    ['shroud', shroud, buildShroud(), 0.6],
    ['grip', grip, buildRubber(), 0.4],
    ['ribs', ribs, buildRibs(), 0.4],
    ['frame', frame, buildFrame(), 0.4],
    ['detail', detail, buildDetail(), 0.4],
    ['guard', guard, buildGuard(), 0.4],
    ['top', top, buildTop(), 0.4],
    ['cap', cap, buildCap(), 0.4],
    ['bracket', bracket, buildBracket(), 0.4],
    ['cover', cover, buildCover(), 0.6],
    ['bezel', bezel, buildBezel(), 0.6],
    ['steel', steel, buildSteel(), 0.4],
    ['dark', dark, buildDark(), 0.3],
    ['core', core, buildCore(), 0.3],
    ['rods', rods, buildRods(), 0.22],
    ['lower', lower, [...buildLower(), ...buildStruts()], 0.3],
    ['base', base, buildBase(), 0.3],
    ['sleeve', sleeve, buildSleeve(), 0.3],
    ['trigger', lever, [trigger([[966, 440, 88], [968, 500, 84], [968, 560, 62], [972, 620, 50], [986, 676, 36]], 0.056)], 0.3],
    ...extra,
  ].map(([name, surface, pieces, tile]) => ({
    name, geometry: mergeGeometries(pieces.map((g) => finish(g, tile))), material: { surface },
  }));
  smoothRubber(parts.find((part) => part.name === 'grip').geometry);
  shade(parts.map((part) => part.geometry));
  for (const { name, geometry } of parts) if (tints[name]) stain(geometry, tints[name]);

  parts.push({ name: 'void', geometry: finish(plug(2001, BORE + 0.001, BARREL_Y), 1), material: { surface: 'void' } });
  parts.push({
    name: 'decals', geometry: mergeGeometries(decals.flatMap((plate) => place(sheet, ...plate)).map((g) => g.toNonIndexed())), material: { surface: 'decal' },
  });
  return parts;
}

export async function writeMetel(outputPath) {
  const { decal, ...surfaces } = await buildMetelTextures();
  await writeModel(outputPath, 'metel', buildMetelParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/metel.glb');
  await writeMetel(output);
  const { size } = await stat(output);
  console.log(`models/metel.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
