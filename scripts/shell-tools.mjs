// 굽은 껍데기를 만드는 공용 도구: 펼친 그림에 구멍을 뚫은 뒤 총열 둘레로 감는다
import * as THREE from 'three';

const AXES = ['x', 'y', 'z'];

/** 다각형에서 한 축의 값이 value 보다 큰(keep=1) 또는 작은(keep=-1) 쪽만 남긴다 */
function clip(polygon, k, value, keep) {
  return polygon.flatMap((a, i) => {
    const b = polygon[(i + 1) % polygon.length];
    const [from, to] = [a, b].map((v) => (Math.abs(v[k] - value) < 1e-7 ? 0 : (v[k] - value) * keep));
    const points = from >= 0 ? [a] : [];
    if (from * to < 0) points.push(a.map((v, n) => (n === k ? value : v + ((b[n] - v) * from) / (from - to))));
    return points;
  });
}

/** 도형의 세모를 한 축의 값에서 잘라, 그 자리에서 접을 수 있게 점을 늘린다 */
export function sliceGeometry(geometry, axis, values) {
  const k = AXES.indexOf(axis);
  const p = (geometry.index ? geometry.toNonIndexed() : geometry).getAttribute('position').array;
  const cuts = values.toSorted((a, b) => a - b);
  const triangles = [];
  for (let i = 0; i < p.length; i += 9) {
    const triangle = [0, 3, 6].map((o) => [p[i + o], p[i + o + 1], p[i + o + 2]]);
    const [low, high] = [Math.min(...triangle.map((v) => v[k])), Math.max(...triangle.map((v) => v[k]))];
    // 이미 자른 조각을 거듭 자르면 면이 크게 늘어나므로, 원래 세모에서 띠를 하나씩 바로 오려 낸다
    const edges = [-Infinity, ...cuts.filter((v) => v > low + 1e-7 && v < high - 1e-7), Infinity];
    for (let n = 1; n < edges.length; n += 1) {
      let piece = triangle;
      if (n > 1) piece = clip(piece, k, edges[n - 1], 1);
      if (n < edges.length - 1) piece = clip(piece, k, edges[n], -1);
      for (let j = 2; j < piece.length; j += 1) triangles.push(piece[0], piece[j - 1], piece[j]);
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(), 3));
}

/**
 * 모서리가 둥근 네모 단면을 둘레 길이 s 로 읽는다. s 는 아래 가운데에서 시작해 +Z 쪽을 지나 위로 돈다
 * @param {{ halfWidth: number, halfHeight: number, radius: number, centerY: number }} options
 */
export function roundedSection({ halfWidth, halfHeight, radius, centerY }) {
  const flat = halfWidth - radius;
  const rise = halfHeight - radius;
  const arc = (radius * Math.PI) / 2;
  const half = 2 * flat + 2 * arc + 2 * rise;
  /** 둘레의 한 점과 바깥 방향 */
  function at(s) {
    if (s > half) {
      const mirror = at(2 * half - s);
      return { ...mirror, z: -mirror.z, nz: -mirror.nz };
    }
    if (s <= flat) return { z: s, y: centerY - halfHeight, nz: 0, ny: -1 };
    if (s <= flat + arc) {
      const angle = (s - flat) / radius;
      return { z: flat + radius * Math.sin(angle), y: centerY - rise - radius * Math.cos(angle), nz: Math.sin(angle), ny: -Math.cos(angle) };
    }
    if (s <= flat + arc + 2 * rise) return { z: halfWidth, y: centerY - rise + (s - flat - arc), nz: 1, ny: 0 };
    if (s <= half - flat) {
      const angle = (s - flat - arc - 2 * rise) / radius;
      return { z: flat + radius * Math.cos(angle), y: centerY + rise + radius * Math.sin(angle), nz: Math.cos(angle), ny: Math.sin(angle) };
    }
    return { z: half - s, y: centerY + halfHeight, nz: 0, ny: 1 };
  }
  /** +Z 쪽 옆면에서 높이가 y 인 자리의 둘레 길이 */
  function lengthAt(y) {
    const from = y - centerY;
    if (Math.abs(from) <= rise) return flat + arc + rise + from;
    const angle = Math.asin(Math.min(1, (Math.abs(from) - rise) / radius));
    return from < 0 ? flat + arc - radius * angle : flat + arc + 2 * rise + radius * angle;
  }
  // 곡면이 매끄럽도록 자를 자리
  const oneSide = [flat, half - flat - arc].flatMap((start) => Array.from({ length: 7 }, (_, i) => start + (arc * i) / 6));
  const folds = [...oneSide, half, ...oneSide.map((s) => 2 * half - s)];
  return { at, lengthAt, folds, half };
}

/**
 * 펼친 그림 [앞뒤 위치, 둘레 길이] 을 두께가 있는 껍데기로 감는다
 * @param {ReturnType<typeof roundedSection>} section
 * @param {number[][]} outline
 * @param {number[][][]} holes
 * @param {{ thickness: number, inset?: number, bevel?: number, taper?: (x: number) => number, slices?: number[] }} options
 *   inset 단면보다 안으로 들인 깊이, taper 자리마다 더 들일 깊이, slices taper 가 바뀌는 자리
 */
export function wrapShell(section, outline, holes, { thickness, inset = 0, bevel = 0.004, taper = () => 0, slices = [] }) {
  const path = (list) => list.map(([x, s]) => new THREE.Vector2(x, s));
  const shape = new THREE.Shape(path(outline));
  shape.holes = holes.map((hole) => new THREE.Path(path(hole)));
  const flat = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 2,
  }).translate(0, 0, bevel - thickness);
  // 앞뒤로도 고르게 잘라 둔다. 길고 가는 세모가 남으면 뒤에 나눌 때 면 수가 크게 는다
  const xs = outline.map(([x]) => x);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const count = Math.ceil((right - left) / 0.085);
  const even = Array.from({ length: count - 1 }, (_, i) => left + ((right - left) * (i + 1)) / count);
  const g = sliceGeometry(sliceGeometry(flat, 'x', [...even, ...slices]), 'y', section.folds);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const { y, z, ny, nz } = section.at(p.getY(i));
    const depth = p.getZ(i) - inset - taper(x);
    p.setXYZ(i, x, y + ny * depth, z + nz * depth);
  }
  return g;
}
