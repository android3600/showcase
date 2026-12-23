// 이글라 개머리판: 이글라, 소베린, 테스테라, 사타라, 팔리카가 함께 쓰는 부품
// 그림(384x192)에서 다섯 자루의 개머리판이 같은 자리에 있어 화소 위치를 그대로 나눠 쓴다.
import * as THREE from 'three';

/** 자리마다 적은 값을 매끄럽게 잇는다. 값이 넘치지 않아 턱처럼 갑자기 꺾이는 자리도 그대로 남는다. table 은 [화소 x, 값] 을 x 순으로 적은 것 */
function along(table, px) {
  const next = table.findIndex(([x]) => x >= px);
  if (next === 0) return table[0][1];
  if (next < 0) return table.at(-1)[1];
  const slope = (i) => (table[i + 1][1] - table[i][1]) / (table[i + 1][0] - table[i][0]);
  const tangent = (i) => {
    if (i === 0) return slope(0);
    if (i === table.length - 1) return slope(i - 1);
    const [before, after] = [slope(i - 1), slope(i)];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const [[x0, from], [x1, to]] = [table[next - 1], table[next]];
  const width = x1 - x0;
  const t = (px - x0) / width;
  return from * (1 + 2 * t) * (1 - t) ** 2 + to * t * t * (3 - 2 * t) + width * (tangent(next - 1) * t * (1 - t) ** 2 - tangent(next) * t * t * (1 - t));
}

const [START, END] = [33, 159];
/** 윗선. 볼이 닿는 턱이 114 에서 끝난다 */
const TOP = [[33, 84], [50, 81.2], [70, 78.3], [90, 75.3], [110, 72.4], [113.6, 72], [114.8, 77.6], [118, 78.7], [122, 78.7], [126, 77.8], [130, 76],
  [135, 73.5], [140, 71], [145, 69], [150, 67.4], [159, 66]];
/** 옆면이 안쪽으로 꺾이는 선 */
const CREASE = [[33, 91], [50, 88.7], [80, 84], [100, 80.8], [113.6, 79.6], [118, 81.4], [124, 81.4], [130, 79], [140, 74.4], [150, 70.8], [159, 69.4]];
/** 아랫선. 129 부터는 손잡이 앞면을 따라 가파르게 올라간다 */
const BOTTOM = [[33, 130], [50, 124.4], [70, 117], [90, 109.4], [100, 105.6], [104, 104.8], [110, 104.8], [120, 105.7], [128.6, 106.8], [128.9, 104.6], [129.4, 102],
  [130, 99.4], [130.8, 96.6], [132, 93.4], [134, 90.3], [137, 87.7], [140, 86], [145, 84.4], [150, 83.4], [159, 82.2]];
const HALF = [[33, 0.083], [80, 0.088], [104, 0.083], [118, 0.068], [128, 0.064], [138, 0.069], [148, 0.083], [159, 0.093]];
const TOP_HALF = [[33, 0.045], [80, 0.043], [113.6, 0.037], [114.8, 0.03], [130, 0.03], [145, 0.042], [159, 0.056]];
/** 어두운 손잡이 판의 윗선 */
const PANEL = [[112, 104], [114, 100.6], [116, 96.4], [118, 92.4], [120, 89.4], [125, 84.8], [130, 81.8], [135, 79.6], [137, 80], [140, 81.1], [145, 82], [150, 82.2], [158, 81.6]];
/** 위아래로 기운 정도. 어깨판 쪽 끝과 띠가 비스듬하다 */
const SLANT = [[33, 0.04], [40, 0.025], [48, 0.07], [57, 0.075], [63, 0]];
const BULGE = [[33, 1.4], [41, 0]];

const slide = (px, py) => px + along(SLANT, px) * (py - 100) - along(BULGE, px) * (1 - ((py - 105) / 26) ** 2);

/** 한 자리의 오른쪽 절반 단면 [z, 화소 y]. 위 가운데에서 아래 가운데로 내려간다 */
function section(px) {
  const [top, crease, bottom, half, topHalf] = [TOP, CREASE, BOTTOM, HALF, TOP_HALF].map((table) => along(table, px));
  const points = [[0, top], [topHalf * 0.5, top], [topHalf * 0.8, top + 0.12], [topHalf, top + 0.7]];
  // 턱에서 꺾이는 선까지 곧게, 그 아래는 배가 부른 곡면
  for (const t of [0.3, 0.6, 0.85]) points.push([topHalf + (half * 0.965 - topHalf) * t, top + 0.7 + (crease - top - 0.7) * t]);
  for (let i = 0; i <= 22; i += 1) {
    const angle = (i / 22) * (Math.PI / 2);
    const lift = 0.035 * (1 - Math.sin(Math.min(1, i / 6) * (Math.PI / 2)));
    points.push([half * (Math.max(0, Math.cos(angle)) ** (2 / 3) - lift), crease + (bottom - crease) * Math.sin(angle) ** (2 / 2.6)]);
  }
  return points;
}

/** 단면에서 높이가 py 보다 아래인 부분만 같은 점 수로 다시 나눈다 */
function below(points, py, count = 20) {
  const start = points.findIndex(([, y]) => y >= py);
  const [a, b] = [points[start - 1], points[start]];
  const t = (py - a[1]) / (b[1] - a[1]);
  const rest = [[a[0] + (b[0] - a[0]) * t, py], ...points.slice(start)];
  const lengths = [0];
  for (let i = 1; i < rest.length; i += 1) lengths.push(lengths[i - 1] + Math.hypot((rest[i][0] - rest[i - 1][0]) * 100, rest[i][1] - rest[i - 1][1]));
  return Array.from({ length: count + 1 }, (_, k) => {
    const goal = (lengths.at(-1) * k) / count;
    const i = Math.max(1, lengths.findIndex((v) => v >= goal - 1e-9));
    const s = (goal - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
    return [0, 1].map((n) => rest[i - 1][n] + (rest[i][n] - rest[i - 1][n]) * s);
  });
}

/** 단면을 바깥으로 살짝 부풀린다. distance 는 모델 길이 */
function inflate(points, distance) {
  return points.map(([z, py], i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    const [dz, dy] = [(b[0] - a[0]) * 100, b[1] - a[1]];
    const length = Math.hypot(dz, dy) || 1;
    // 가운데 줄에 있던 점은 그대로 가운데에 둔다
    return [z < 1e-9 ? 0 : Math.max(0, z + (distance * dy) / length), py - (distance * 100 * dz) / length];
  });
}

/** 볼록한 다각형 안에 드는 부분을 세모에서 오려 낸다 */
function punch(triangles, polygon) {
  const split = (piece, [ax, ay], [bx, by]) => {
    const side = ([x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    const keep = (sign) => piece.flatMap((p, i) => {
      const q = piece[(i + 1) % piece.length];
      const [s, t] = [side(p) * sign, side(q) * sign];
      const out = s >= 0 ? [p] : [];
      if (s * t < 0) out.push(p.map((v, n) => v + ((q[n] - v) * s) / (s - t)));
      return out;
    });
    return [keep(1), keep(-1)];
  };
  const [xs, ys] = [0, 1].map((n) => polygon.map((p) => p[n]));
  const far = (triangle) => triangle.every((p) => p[0] < Math.min(...xs)) || triangle.every((p) => p[0] > Math.max(...xs))
    || triangle.every((p) => p[1] < Math.min(...ys)) || triangle.every((p) => p[1] > Math.max(...ys));
  return triangles.flatMap((triangle) => {
    if (far(triangle)) return [triangle];
    const kept = [];
    let rest = triangle;
    for (let i = 0; i < polygon.length && rest.length > 2; i += 1) {
      const [inside, outside] = split(rest, polygon[i], polygon[(i + 1) % polygon.length]);
      if (outside.length > 2) kept.push(outside);
      rest = inside;
    }
    return kept.flatMap((piece) => piece.slice(2).map((p, i) => [piece[0], piece[i + 1], p]));
  });
}

/** 옆면에 움푹 들어간 자리 두 곳. 가운데 기둥이 나눈다 */
const POCKETS = [
  [[65, 95], [68.4, 92.6], [72.8, 91.8], [72.8, 101.6], [66.8, 102], [65, 100]],
  [[75, 91.4], [80.4, 91], [82.2, 93.4], [82.2, 98.6], [80.6, 100.6], [75, 101.4]],
];

/**
 * 개머리판 부품을 만든다. 테스테라, 사타라, 팔리카도 이 함수를 쓴다
 * @param {{ X: (px: number) => number, Y: (py: number) => number }} axes 그 총의 화소 좌표 함수
 * @param {{ dx?: number, dy?: number, end?: number }} [options] dx, dy 는 옮길 화소, end 는 목을 끊을 화소 x (120~159)
 * @returns {{ body: THREE.BufferGeometry[], cap: THREE.BufferGeometry[], band: THREE.BufferGeometry[], panel: THREE.BufferGeometry[], pocket: THREE.BufferGeometry[] }}
 *   body 몸통, cap 어깨판, band 뒤쪽 띠, panel 손잡이 판, pocket 옆면의 움푹한 바닥
 */
export function buildIglaStock({ X, Y }, { dx = 0, dy = 0, end = END } = {}) {
  /** 화소로 적은 세모 [화소 x, 화소 y, z] 를 좌우로 펼쳐 도형으로 바꾼다 */
  const toGeometry = (all) => {
    // 크기가 없는 면은 법선을 구할 수 없으니 뺀다
    const triangles = all.filter((points) => {
      const [a, b, c] = points.map(([px, py, z]) => new THREE.Vector3(px, py, z * 100));
      return new THREE.Triangle(a, b, c).getArea() > 1e-5;
    });
    const right = triangles.flat().map(([px, py, z]) => new THREE.Vector3(X(px + dx), Y(py + dy), z));
    const left = triangles.flatMap(([a, b, c]) => [a, c, b]).map(([px, py, z]) => new THREE.Vector3(X(px + dx), Y(py + dy), -z));
    return new THREE.BufferGeometry().setFromPoints([...right, ...left]);
  };
  /** 두 자리의 단면을 잇는 면 */
  const stitch = (rings) => rings.slice(1).flatMap((ring, k) => ring.slice(1).flatMap((point, i) => {
    const [a, b, c, d] = [rings[k][i], point, rings[k][i + 1], ring[i]];
    return [[a, c, d], [c, b, d]];
  }));
  const place = (px, points) => points.map(([z, py]) => [slide(px, py), py, z]);
  const stations = (from, to) => {
    const marks = [TOP, BOTTOM, CREASE, SLANT, BULGE].flat().map(([x]) => x).filter((x) => x > from && x < to);
    const even = Array.from({ length: Math.floor((to - from) / 2) }, (_, i) => from + (i + 1) * 2).filter((x) => x < to);
    const sorted = [from, ...[...marks, ...even].toSorted((a, b) => a - b), to];
    return sorted.filter((x, i) => i === 0 || i === sorted.length - 1 || (x - sorted[i - 1] > 0.05 && to - x > 0.05));
  };
  /** 끝을 막는 면. 단면의 가운데 줄과 잇는다 */
  const close = (ring, forward) => ring.slice(1).flatMap((point, i) => {
    const [p, q] = [ring[i], point];
    const [mp, mq] = [[p[0], p[1], 0], [q[0], q[1], 0]];
    return forward ? [[p, q, mq], [p, mq, mp]] : [[p, mq, q], [p, mp, mq]];
  });
  /** 몸통 위에 얇게 덧씌운 껍데기. 가장자리는 몸통까지 막고, closed 면 뒤쪽 면도 덮는다 */
  const shell = (from, to, { cut = (points) => points, closed = false } = {}) => {
    const list = stations(from, to);
    const flat = list.map((px) => cut(section(px), px));
    const outer = list.map((px, i) => place(px, inflate(flat[i], 0.004)));
    // 가장자리를 비스듬히 깎아 이음새가 검은 줄로 보이지 않게 한다
    const lean = (i) => (i === 0 ? -0.45 : 0) + (i === list.length - 1 ? 0.45 : 0);
    const inner = list.map((px, i) => place(px, inflate(flat[i], 0.0003)).map(([x, py, z]) => [x + lean(i), py, z]));
    const edge = stitch(outer.map((ring, i) => [inner[i][0], ring[0]]));
    return toGeometry([...stitch(outer), ...edge, ...stitch([inner[0], outer[0]]), ...stitch([outer.at(-1), inner.at(-1)]),
      ...(closed ? close(outer[0], false) : [])]);
  };

  const rings = stations(START, end).map((px) => place(px, section(px)));
  const whole = POCKETS.reduce(punch, [...stitch(rings), ...close(rings[0], false), ...close(rings.at(-1), true)]);
  // 움푹한 자리의 옆벽과 바닥
  const depthAt = ([px, py]) => {
    const points = section(px);
    const i = points.findIndex(([, y]) => y >= py);
    const [a, b] = [points[i - 1], points[i]];
    return a[0] + ((b[0] - a[0]) * (py - a[1])) / (b[1] - a[1]);
  };
  const FLOOR = 0.05;
  const walls = POCKETS.flatMap((polygon) => polygon.flatMap((from, i) => {
    const to = polygon[(i + 1) % polygon.length];
    const steps = Array.from({ length: 5 }, (_, k) => from.map((v, n) => v + ((to[n] - v) * k) / 4));
    return steps.slice(1).flatMap((q, k) => {
      const p = steps[k];
      const [a, b, c, d] = [[...p, depthAt(p)], [...q, depthAt(q)], [...p, FLOOR], [...q, FLOOR]];
      return [[a, c, b], [b, c, d]];
    });
  }));
  const floors = POCKETS.flatMap((polygon) => polygon.slice(2).map((p, i) => [polygon[0], p, polygon[i + 1]].map((v) => [...v, FLOOR])));

  return {
    body: [toGeometry(whole), toGeometry(walls)],
    cap: [shell(START - 0.6, 40, { closed: true })],
    band: [shell(48.4, 56.6)],
    panel: [shell(112.6, Math.min(end, 157.6), {
      cut: (points, px) => below(points, Math.min(along(PANEL, px), along(BOTTOM, px) - 0.5)),
    })],
    pocket: [toGeometry(floors)],
  };
}
