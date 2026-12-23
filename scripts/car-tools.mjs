// 자동차 차체를 만드는 공용 도구: 휜 겉면에 판을 붙이고, 겉면 위에 부품을 세운다
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { finish } from './model-tools.mjs';
import { clamp, layered } from './texture-tools.mjs';

/** 0 보다 작으면 0, 크면 그대로인 꺾임. 꺾이는 자리를 round 만큼 둥글린다 */
export const hinge = (t, round = 0.03) => (t <= -round ? 0 : t >= round ? t : (t + round) ** 2 / (4 * round));

/** 꼭짓점을 둥글린 옆모습 선. vertices 는 [x, y, 둥글림 거리] */
function roundedPath(vertices) {
  const points = [];
  const marks = [];
  vertices.forEach(([x, y, cut = 0], i) => {
    const corner = new THREE.Vector2(x, y);
    if (!cut || i === 0 || i === vertices.length - 1) {
      marks.push(points.push(corner) - 1);
      return;
    }
    const [before, after] = [vertices[i - 1], vertices[i + 1]].map(([a, b]) =>
      corner.clone().add(new THREE.Vector2(a, b).sub(corner).setLength(cut)));
    const curve = new THREE.QuadraticBezierCurve(before, corner, after).getPoints(12);
    marks.push(points.length + 6);
    points.push(...curve);
  });
  const lengths = [0];
  for (let i = 1; i < points.length; i += 1) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  return { points, lengths, marks: marks.map((i) => lengths[i]) };
}

/**
 * 옆모습 선과 좌우 폭으로 정해지는 차체 한 덩어리.
 * 겉면은 (u, v) 를 받아 점을 돌려주는 함수이고, u 와 v 방향의 외적이 바깥을 향한다.
 * @param {[number, number, number?][]} vertices 옆모습. 앞쪽 아래에서 위를 지나 뒤쪽 아래로 적는다
 * @param {(x: number, y: number) => number} width 자리마다 가운데에서 옆면까지의 거리
 * @param {number} round 옆면과 윗면이 만나는 모서리의 반지름
 * @param {number | ((x: number, y: number) => number)} crown 윗면 가운데가 부푼 정도. 함수로 주면 자리마다 다르게 부푼다
 */
export function createHull(vertices, width, round, crown = 0) {
  const { points, lengths, marks } = roundedPath(vertices);
  const total = lengths.at(-1);

  /** 꼭짓점 번호로 길이를 찾는다. 2.5 는 2번과 3번의 한가운데 */
  const at = (index) => {
    const i = Math.min(Math.floor(index), marks.length - 2);
    return THREE.MathUtils.lerp(marks[i], marks[i + 1], index - i);
  };
  const point = (s) => {
    const want = clamp(s, 0, total);
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < want) i += 1;
    return points[i - 1].clone().lerp(points[i], (want - lengths[i - 1]) / (lengths[i] - lengths[i - 1]));
  };
  const normal = (s) => {
    const d = point(s + 0.004).sub(point(s - 0.004)).normalize();
    return new THREE.Vector2(-d.y, d.x);
  };
  /** 옆면이 끝나고 둥근 모서리가 시작되는 자리 */
  const rimPoint = (s) => point(s).addScaledVector(normal(s), -round);
  /** 윗면의 좌우 폭 절반 */
  const half = (s) => {
    const { x, y } = rimPoint(s);
    return width(x, y) - round;
  };

  return {
    at, point, half,
    side: (x, y) => new THREE.Vector3(x, y, width(x, y)),
    /** 오른쪽 옆면. 글자가 뒤집히지 않게 u 는 -x 이다 */
    right: (u, y) => new THREE.Vector3(-u, y, -width(-u, y)),
    top: (z, s) => {
      const p = point(s);
      p.addScaledVector(normal(s), (typeof crown === 'function' ? crown(p.x, p.y) : crown) * (1 - (z / half(s)) ** 2));
      return new THREE.Vector3(p.x, p.y, z);
    },
    /** 왼쪽 모서리. u 는 윗면(0)에서 옆면(edgeLength)까지 둥글게 잰 길이 */
    edge: (u, s) => {
      const angle = u / round;
      const p = rimPoint(s).addScaledVector(normal(s), round * Math.cos(angle));
      return new THREE.Vector3(p.x, p.y, half(s) + round * Math.sin(angle));
    },
    edgeLength: (round * Math.PI) / 2,
    /** 옆면 판의 윗선: [x, y] 목록 */
    rim: (from, to, count = 60) => Array.from({ length: count + 1 }, (_, i) => rimPoint(THREE.MathUtils.lerp(from, to, i / count)).toArray()),
  };
}

/** 겉면의 한 자리에서 u, v, 바깥 방향 */
function frameAt(surface, u, v) {
  const e = 0.002;
  const du = surface(u + e, v).sub(surface(u - e, v)).normalize();
  const dv = surface(u, v + e).sub(surface(u, v - e)).normalize();
  const out = du.clone().cross(dv).normalize();
  return { origin: surface(u, v), du, dv, out };
}

/** 면이 향한 축을 따라 질감 좌표를 넣는다 */
function project(g, tile) {
  const p = g.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  const [triangle, face] = [new THREE.Triangle(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    triangle.setFromAttributeAndIndices(p, i, i + 1, i + 2).getNormal(face);
    const [nx, ny, nz] = face.toArray().map(Math.abs);
    [triangle.a, triangle.b, triangle.c].forEach((v, k) => {
      const [s, t] = nz >= nx && nz >= ny ? [v.x, v.y] : ny > nx ? [v.x, v.z] : [v.z, v.y];
      uv.set([s / tile, -t / tile], (i + k) * 2);
    });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** 다각형을 axis 방향의 at 자리에서 둘로 자른다. 점은 [u, v, w, 법선 셋] */
function cutPolygon(polygon, axis, at) {
  const [low, high] = [[], []];
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length];
    if (a[axis] <= at) low.push(a);
    if (a[axis] >= at) high.push(a);
    if ((a[axis] - at) * (b[axis] - at) < 0) {
      const t = (at - a[axis]) / (b[axis] - a[axis]);
      const middle = a.map((v, k) => THREE.MathUtils.lerp(v, b[k], t));
      low.push(middle);
      high.push(middle);
    }
  });
  return [low, high];
}

/** 바둑판 선을 따라 자른다. 점이 가지런해야 정점 색으로 넣는 그림자가 톱니처럼 보이지 않는다 */
function dice(polygon, step) {
  let pieces = [polygon];
  for (const axis of [0, 1]) {
    pieces = pieces.flatMap((piece) => {
      const values = piece.map((p) => p[axis]);
      const [first, last] = [Math.floor(Math.min(...values) / step + 1e-6) + 1, Math.ceil(Math.max(...values) / step - 1e-6) - 1];
      const done = [];
      let rest = piece;
      for (let k = first; k <= last; k += 1) {
        const [low, high] = cutPolygon(rest, axis, k * step);
        done.push(low);
        rest = high;
      }
      return [...done, rest];
    });
  }
  return pieces.filter((piece) => piece.length > 2);
}

/** 판을 잘게 나눈 세모들. back 이 아니면 안쪽을 보는 면은 뺀다 */
function slice(flat, step, back) {
  const g = toCreasedNormals(flat, 0.6);
  const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
  g.computeBoundingBox();
  const { max, min } = g.boundingBox;
  const [face, triangle] = [new THREE.Vector3(), new THREE.Triangle()];
  const points = [];
  for (let i = 0; i < p.count; i += 3) {
    triangle.setFromAttributeAndIndices(p, i, i + 1, i + 2).getNormal(face);
    if (!back && face.z < -0.1) continue;
    const corners = [i, i + 1, i + 2].map((k) => {
      const at = [p.getX(k), p.getY(k), p.getZ(k)];
      // 깎은 모서리는 넓은 면 쪽 끝의 법선을 넓은 면에 맞춰, 면이 하나여도 둥글어 보이게 한다
      if (Math.abs(face.z) > 0.1 && (at[2] > max.z - 1e-5 || at[2] < min.z + 1e-5)) return [...at, 0, 0, Math.sign(face.z)];
      return [...at, n.getX(k), n.getY(k), n.getZ(k)];
    });
    for (const piece of dice(corners, step)) {
      for (let k = 1; k < piece.length - 1; k += 1) points.push(piece[0], piece[k], piece[k + 1]);
    }
  }
  return points;
}

/**
 * 펴 놓은 윤곽을 겉면에 휘어 붙인 판
 * @param {(u: number, v: number) => THREE.Vector3} surface
 * @param {[number, number][]} outline 겉면 좌표 [u, v]
 * @param {{ holes?: [number, number][][], depth?: number, bevel?: number, lift?: number, detail?: number, tile?: number, back?: boolean }} [options]
 *   depth 는 안쪽으로의 두께, lift 는 겉면에서 띄우는 높이, detail 은 잘게 나누는 간격,
 *   back 은 안쪽 면도 만들지. 유리 너머로 안쪽이 보이는 판에만 쓴다
 */
export function wrap(surface, outline, { holes = [], depth = 0.03, bevel = 0.005, lift = 0, detail = 0.06, tile = 1, back = false } = {}) {
  const path = (list) => list.map(([u, v]) => new THREE.Vector2(u, v));
  const shape = new THREE.Shape(path(outline));
  shape.holes = holes.map((hole) => new THREE.Path(path(hole)));
  const flat = new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 1,
  });
  const points = slice(flat, detail, back);
  const [p, n] = [new Float32Array(points.length * 3), new Float32Array(points.length * 3)];
  points.forEach(([u, v, w, nu, nv, nw], i) => {
    const { origin, du, dv, out } = frameAt(surface, u, v);
    origin.addScaledVector(out, w + bevel - depth + lift).toArray(p, i * 3);
    du.multiplyScalar(nu).addScaledVector(dv, nv).addScaledVector(out, nw).normalize().toArray(n, i * 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return project(g, tile);
}

/** 원점에서 +Z 를 바깥으로 두고 만든 도형을 겉면 (u, v) 자리에 세운다 */
export function attach(surface, u, v, geometry, turn = 0) {
  const { origin, dv, out } = frameAt(surface, u, v);
  const across = dv.clone().cross(out).normalize();
  const matrix = new THREE.Matrix4().makeBasis(across, out.clone().cross(across), out).setPosition(origin);
  return geometry.clone().applyMatrix4(matrix.multiply(new THREE.Matrix4().makeRotationZ(turn)));
}

/** 반대쪽 짝. 뒤집힌 면을 다시 바깥으로 감는다 */
export function mirror(geometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  g.scale(1, 1, -1);
  // scale 은 법선을 이미 뒤집었으므로 감는 순서만 바꾼다
  for (const { array, itemSize } of Object.values(g.attributes)) {
    for (let i = 0; i < array.length; i += itemSize * 3) {
      for (let k = 0; k < itemSize; k += 1) {
        const swap = array[i + itemSize + k];
        array[i + itemSize + k] = array[i + 2 * itemSize + k];
        array[i + 2 * itemSize + k] = swap;
      }
    }
  }
  return g;
}

/** 왼쪽 도형마다 반대쪽 짝을 곁들인다 */
export const withTwin = (geometries) => geometries.flatMap((g) => [g, mirror(g)]);

/** 점을 잇는 관이나 전선. bend 가 0 이면 매끄러운 곡선, 크면 그 길이만큼만 둥글린 꺾은선 */
export function hose(points, radius, { bend = 0, sides = 14, tile = 0.5 } = {}) {
  const list = points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)));
  let path = list;
  if (bend) {
    path = list.flatMap((p, i) => {
      if (i === 0 || i === list.length - 1) return [p];
      const [a, b] = [list[i - 1], list[i + 1]].map((q) => p.clone().add(q.clone().sub(p).setLength(bend)));
      return new THREE.QuadraticBezierCurve3(a, p, b).getPoints(6);
    });
  }
  const curve = new THREE.CatmullRomCurve3(path, false, 'centripetal');
  const steps = Math.max(12, Math.ceil(curve.getLength() / (bend ? 0.025 : 0.02)));
  const caps = [0, 1].map((t) => new THREE.SphereGeometry(radius, sides, 8).translate(...curve.getPointAt(t).toArray()));
  return mergeGeometries([new THREE.TubeGeometry(curve, steps, radius, sides), ...caps].map((g) => finish(g, tile)));
}

/** 앞에서 본 [반지름, 바깥 높이] 를 돌려 만든 둥근 부품. 바깥이 +Z. 점은 바깥 테두리에서 가운데 순서로 적는다 */
export const disc = (profile, sides = 48) =>
  new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), sides).rotateX(Math.PI / 2);

/** 아래쪽과 틈에 낀 흙먼지를 정점 색으로 덧입힌다. shade 다음에 부른다 */
export function soil(geometry, { from, to, strength, tint = [0.42, 0.3, 0.2] }) {
  const [p, c] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const cloud = layered(x * 5 + 40, y * 6 + z * 5 + 40, 3);
    const amount = strength * clamp((from - y) / (from - to)) * clamp(cloud * 2.4 - 0.55);
    c.setXYZ(i, ...tint.map((t, k) => c.getComponent(i, k) * (1 - amount * (1 - t))));
  }
  return geometry;
}
