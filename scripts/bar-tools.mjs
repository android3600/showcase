// 휘면서 두께와 단면이 바뀌는 막대를 만드는 공용 도구. 크로우바, 타이어 아이언처럼 쇠막대를 두드려 만든 무기에 쓴다
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mix } from './texture-tools.mjs';

/**
 * 길을 촘촘히 나눠 자리마다 위치, 방향, 두께, 처음부터 잰 길이를 적는다 (화소)
 * @param {[number, number, number, number, number][]} path [화소 x, 화소 y, 위아래 두께 절반, 좌우 너비 절반, 납작한 정도(0 육각 ~ 1 판)]
 */
export function stationsAlong(path) {
  const spine = new THREE.CatmullRomCurve3(path.map(([px, py]) => new THREE.Vector3(px, -py, 0)), false, 'centripetal');
  const size = new THREE.CatmullRomCurve3(path.map(([, , t, w, flat]) => new THREE.Vector3(t, w, flat)), false, 'centripetal');
  const last = path.length - 1;
  const marks = path.slice(1).flatMap(([px, py], i) => {
    const steps = Math.ceil(Math.hypot(px - path[i][0], py - path[i][1]) / 1.1);
    return Array.from({ length: steps }, (_, k) => i + k / steps);
  }).concat(last);
  let along = 0;
  let before;
  return marks.map((mark) => {
    const at = spine.getPoint(mark / last);
    along += before ? at.distanceTo(before) : 0;
    before = at;
    const { x: t, y: w, z: flat } = size.getPoint(mark / last);
    return { mark, at, along, tangent: spine.getTangent(mark / last), t, w, flat: THREE.MathUtils.clamp(flat, 0, 1) };
  });
}

/** 단면의 여섯 모서리 [좌우, 위아래] (화소). 위 가운데에서 앞쪽으로 내려가는 차례 */
function cornersOf({ t, w, flat }) {
  const inner = mix(t / Math.sqrt(3), w - 0.35, flat);
  const outer = mix((2 * t) / Math.sqrt(3), w, flat);
  return [[inner, t], [outer, 0], [inner, -t], [-inner, -t], [-outer, 0], [-inner, t]];
}

/** 막대의 전체 길이 (화소) */
export const lengthOf = (stations) => stations.at(-1).along;

/** 모서리를 둥글린 단면의 점들. v 는 둘레를 따라 잰 0~1 이고, edges 는 모서리마다의 v. cut 은 모서리를 깎는 길이, round 는 원에 가까운 정도(0~1) */
export function sectionOf(station) {
  const corners = cornersOf(station);
  const top = [0, station.t];
  const toward = (a, b, d) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const s = Math.min(d / length, 0.45);
    return [mix(a[0], b[0], s), mix(a[1], b[1], s)];
  };
  const points = [top];
  const middles = [];
  corners.forEach((corner, i) => {
    const from = toward(corner, corners[(i + 5) % 6], station.cut ?? 1);
    const to = toward(corner, corners[(i + 1) % 6], station.cut ?? 1);
    const start = points.at(-1);
    for (const s of [1 / 3, 2 / 3]) points.push([mix(start[0], from[0], s), mix(start[1], from[1], s)]);
    for (let k = 0; k <= 4; k += 1) {
      const s = k / 4;
      if (k === 2) middles.push(points.length);
      points.push([0, 1].map((c) => (1 - s) ** 2 * from[c] + 2 * s * (1 - s) * corner[c] + s * s * to[c]));
    }
  });
  points.push(top);
  if (station.round) {
    points.forEach(([side, up], i) => {
      const scale = mix(1, station.t / Math.hypot(side, up), station.round);
      points[i] = [side * scale, up * scale];
    });
  }
  let around = 0;
  const lengths = points.map((p, i) => (around += i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0));
  const v = lengths.map((length) => length / around);
  return { points, v, edges: middles.map((i) => v[i]) };
}

/**
 * 단면을 길을 따라 이어 양 끝이 막힌 막대를 만드는 함수를 돌려준다. X, Y 는 화소를 모델 좌표로 바꾼다
 * 함수의 length 는 질감 한 장이 덮는 길이, 자리의 center 는 단면을 좌우로 옮긴 거리
 */
export function createSweep(X, Y) {
  const unit = X(1) - X(0);
  return function sweep(stations, length) {
    const position = [];
    const uv = [];
    const rings = stations.map((station) => {
      const { points, v } = sectionOf(station);
      const { at, tangent, along, center = 0 } = station;
      return points.map(([side, up], k) => ({
        p: [X(at.x - tangent.y * up), Y(-at.y - tangent.x * up), (side + center) * unit],
        uv: [THREE.MathUtils.clamp(along / length, 0.002, 0.998), v[k]], // 끝까지 가면 질감 반대쪽 색이 번진다
      }));
    });
    const face = (...corners) => corners.forEach((corner) => {
      position.push(...corner.p);
      uv.push(...corner.uv);
    });
    for (let i = 0; i < rings.length - 1; i += 1) {
      for (let k = 0; k < rings[i].length - 1; k += 1) {
        const [a, b, c, d] = [rings[i][k], rings[i + 1][k], rings[i][k + 1], rings[i + 1][k + 1]];
        face(a, c, b);
        face(b, c, d);
      }
    }
    // 양 끝을 막는다
    for (const [ring, front] of [[rings[0], false], [rings.at(-1), true]]) {
      const middle = { p: [0, 1, 2].map((c) => ring.slice(1).reduce((sum, { p }) => sum + p[c], 0) / (ring.length - 1)), uv: [ring[0].uv[0], 0.5] };
      for (let k = 0; k < ring.length - 1; k += 1) face(middle, ...(front ? [ring[k], ring[k + 1]] : [ring[k + 1], ring[k]]));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return toCreasedNormals(g, 0.6);
  };
}

/**
 * 고리를 차례로 이어 껍질을 만든다. 고리마다 점의 수가 같아야 한다
 * @param {{ p: [number, number, number], uv: [number, number] }[][]} rings 처음 점과 끝 점이 같은 자리인 고리
 */
export function skin(rings) {
  const position = [];
  const uv = [];
  const [a, b, c, normal] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const face = (...corners) => {
    [a, b, c].forEach((v, i) => v.set(...corners[i].p));
    if (normal.crossVectors(b.sub(a), c.sub(a)).length() < 1e-9) return; // 넓이가 없는 면은 뺀다
    corners.forEach((corner) => {
      position.push(...corner.p);
      uv.push(...corner.uv);
    });
  };
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let k = 0; k < rings[i].length - 1; k += 1) {
      const [p, q, r, s] = [rings[i][k], rings[i + 1][k], rings[i][k + 1], rings[i + 1][k + 1]];
      face(p, q, r);
      face(q, s, r);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return toCreasedNormals(g, 0.6);
}

/**
 * 못을 뽑도록 끝이 두 갈래로 갈라진 막대
 * @param {ReturnType<typeof createSweep>} sweep
 * @param {ReturnType<typeof stationsAlong>} stations
 * @param {number} split 갈라지기 시작하는 점의 번호
 * @param {number} gap 끝에서 갈라진 틈의 너비 절반 (화소)
 */
export function forked(sweep, stations, split, gap) {
  const [neck, claw] = [stations.filter(({ mark }) => mark <= split), stations.filter(({ mark }) => mark >= split)];
  const [start, end] = [claw[0].along, lengthOf(stations)];
  const tine = (side) => sweep(claw.map((station) => {
    const open = gap * ((station.along - start) / (end - start)) ** 0.8;
    return { ...station, w: (station.w - open) / 2, center: (side * (station.w + open)) / 2, cut: 0.7 };
  }), end);
  return mergeGeometries([sweep(neck, end), tine(1), tine(-1)]);
}
