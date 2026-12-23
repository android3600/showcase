// 머신건들이 함께 쓰는 도구: 한쪽 면에만 붙는 부품, 전선, 비스듬한 막대, 조립
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loft as plainLoft } from './make-shigure.mjs';
import { both, createShapes, decalPlane, finish, roll, shade } from './model-tools.mjs';

/** 넓이의 부호로 도는 방향을 안다 */
const turn = (points) => points.reduce((sum, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length];
  return sum + x * ny - nx * y;
}, 0) > 0;

/**
 * 화소 자리로 부품을 만드는 함수 모음. z 는 총의 오른쪽(총구가 오른쪽으로 보이는 면)이 양수다
 * @param {(px: number) => number} X 화소 x 를 모델 좌표로 바꾼다
 * @param {(py: number) => number} Y 화소 y 를 모델 좌표로 바꾼다
 */
export function createKit(X, Y) {
  const shapes = createShapes(X, Y);
  const sides = (make) => both((side) => make(side)).flat();
  /** 구멍의 모서리가 바르게 깎이도록 구멍을 윤곽과 반대로 돌린다 */
  const slab = (outline, half, bevel = 0.006, holes = []) =>
    shapes.slab(outline, half, bevel, holes.map((hole) => (turn(hole) === turn(outline) ? [...hole].reverse() : hole)));
  /** z 가 from 에서 to 까지인 판. 한쪽 면에만 있는 부품에 쓴다 */
  const layer = (outline, from, to, bevel = 0.006, holes = []) =>
    slab(outline, (to - from) / 2, Math.min(bevel, (to - from) / 2.2), holes).translate(0, 0, (from + to) / 2);
  /** 양쪽 옆면에 얇게 덧댄 판. z 는 바깥 면의 위치 */
  const plate = (outline, z, thickness = 0.014, bevel = 0.002, holes = []) =>
    sides((side) => [slab(outline, thickness / 2, bevel, holes).translate(0, 0, side * (z - thickness / 2))]);
  /** 돌려 만든 통. 긴 옆선을 잘게 나눠야 표면에 가는 줄이 보이지 않는다 */
  const tube = (points, y, z) => shapes.tube(points.flatMap(([px, r], i) => {
    const [qx, q] = points[i + 1] ?? [px, r];
    const count = Math.max(1, Math.ceil(Math.abs(qx - px) / 7));
    return Array.from({ length: i + 1 < points.length ? count : 1 }, (_, k) => [px + ((qx - px) * k) / count, r + ((q - r) * k) / count]);
  }), y, z);
  const loft = (stations) => plainLoft(stations, [X, Y]);
  /** 점들을 부드럽게 잇는 둥근 줄 */
  const wire = (points, radius, steps = 60) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([px, py, z = 0]) => new THREE.Vector3(X(px), Y(py), z)), false, 'centripetal'), steps, radius, 12);
  /** 두 점을 잇는 곧은 막대. 두 반지름이 다르면 끝으로 갈수록 가늘어진다 */
  const bar = ([ax, ay, az = 0], [bx, by, bz = 0], radius, endRadius = radius, segments = 24) => {
    const [from, to] = [new THREE.Vector3(X(ax), Y(ay), az), new THREE.Vector3(X(bx), Y(by), bz)];
    const along = to.clone().sub(from);
    return new THREE.CylinderGeometry(endRadius, radius, along.length(), segments)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()))
      .translate(...from.add(to).multiplyScalar(0.5).toArray());
  };
  /** 꺾인 관. 꺾이는 자리마다 둥근 마디를 넣는다 */
  const bentTube = (points, radius) => points.flatMap((point, i) => [
    ...(i ? [bar(points[i - 1], point, radius)] : []),
    new THREE.SphereGeometry(radius, 20, 14).translate(X(point[0]), Y(point[1]), point[2] ?? 0),
  ]);
  /** 모서리를 조금 깎은 곧은 통 */
  const drum = (left, right, radius, py, z = 0) =>
    tube([[left, 0], [left, radius - 0.008], [left + 0.8, radius], [right - 0.8, radius], [right, radius - 0.008], [right, 0]], Y(py), z);
  /** 각인. side 는 붙일 면 (1 오른쪽, -1 왼쪽, 0 양쪽) */
  const stick = (sheet, [name, width, height, px, py, z, side = 0]) => [1, -1].filter((s) => !side || s === side).map((s) => {
    const g = decalPlane(sheet, name, width, height);
    if (s < 0) g.rotateY(Math.PI);
    return g.translate(X(px), Y(py), s * z);
  });

  /**
   * 부품 목록을 모델로 엮는다
   * @param {[string, string, THREE.BufferGeometry[], number, number?][]} list [이름, 표면, 도형들, 질감 크기, 둥글게 감을 통 축의 화소 y]
   * @param {{ surfaces?: Record<string, string>, plugs: THREE.BufferGeometry[], decals?: any[], sheet?: object }} options
   */
  function assemble(list, { surfaces = {}, plugs, decals = [], sheet }) {
    const parts = list.map(([name, surface, pieces, tile, axis]) => {
      const done = pieces.map((g) => finish(g, tile));
      if (axis !== undefined) done.forEach((g) => roll(g, tile, Y(axis)));
      return { name, geometry: mergeGeometries(done), material: { surface: surfaces[name] ?? surface } };
    });
    shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.16, strength: 1.5 });
    parts.push({ name: 'void', geometry: mergeGeometries(plugs.map((g) => finish(g, 1))), material: { surface: 'void' } });
    if (decals.length) parts.push({ name: 'decals', geometry: mergeGeometries(decals.flatMap((item) => stick(sheet, item))).toNonIndexed(), material: { surface: 'decal' } });
    return parts;
  }

  return { ...shapes, tube, sides, slab, layer, plate, loft, wire, bar, bentTube, drum, assemble };
}
