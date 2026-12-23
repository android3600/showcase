// 나이프를 만드는 공용 도구: 판, 납작한 통, 비스듬히 자른 손잡이, 휜 면에 붙는 딱지, 저장
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clearShade, createBlade, refine } from './blade-tools.mjs';
import { both, createShapes, decalPlane, finish, roll, shade } from './model-tools.mjs';
import { mix } from './texture-tools.mjs';

const SCALE = 100; // 그림의 100화소를 길이 1 로 본다
const TILE = 0.5; // 손잡이 질감 한 장이 덮는 길이

/** 원 둘레의 점들 (화소) */
export const circle = (cx, cy, radius, count = 28) => arc(cx, cy, radius, 0, 360 * (1 - 1 / count), count - 1);

/** 원호 위의 점들. 각도는 도 단위이고 화면에서 시계 방향으로 커진다 */
export const arc = (cx, cy, radius, from, to, steps = 14) => Array.from({ length: steps + 1 }, (_, i) => {
  const angle = (mix(from, to, i / steps) * Math.PI) / 180;
  return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
});

/** 다각형을 by 화소만큼 키운다. slab 은 모서리를 둥글린 만큼 구멍이 좁아지므로 구멍을 미리 넓힐 때 쓴다 */
export function grow(outline, by) {
  const area = outline.reduce((sum, [x, y], i) => {
    const [nx, ny] = outline[(i + 1) % outline.length];
    return sum + x * ny - nx * y;
  }, 0);
  const normal = ([ax, ay], [bx, by_]) => {
    const length = Math.hypot(bx - ax, by_ - ay) * Math.sign(area);
    return [(by_ - ay) / length, (ax - bx) / length];
  };
  return outline.map((point, i) => {
    const [a, b] = [normal(outline.at(i - 1), point), normal(point, outline[(i + 1) % outline.length])];
    const [mx, my] = [a[0] + b[0], a[1] + b[1]];
    const k = (2 * by) / Math.max(0.6, mx * mx + my * my);
    return [point[0] + mx * k, point[1] + my * k];
  });
}

/** 평평한 옆면이 둥근 모서리의 법선에 물들어 얼룩지지 않게 한다 */
function level(g) {
  const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
  const [triangle, face] = [new THREE.Triangle(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    triangle.setFromAttributeAndIndices(p, i, i + 1, i + 2);
    triangle.getNormal(face);
    if (Math.abs(face.z) > 0.9999) for (let k = i; k < i + 3; k += 1) n.setXYZ(k, 0, 0, Math.sign(face.z));
  }
  return g;
}

/**
 * @param {[number, number]} center 그림의 가운데 (화소)
 * @param {{ left: number, right: number, top: number, bottom: number }} region 칼날 질감 한 장이 덮는 범위 (화소)
 */
export function createKnife([centerX, centerY], region) {
  const X = (px) => (px - centerX) / SCALE;
  const Y = (py) => (centerY - py) / SCALE;
  const { slab, tube } = createShapes(X, Y);
  const blade = createBlade(X, Y, region);
  const raw = (outline, half, bevel, holes = []) => slab(outline, half / SCALE, bevel / SCALE, holes.map((hole) => grow(hole, bevel)));

  /** 옆모습 윤곽으로 만든 판. half 는 두께의 절반, bevel 은 모서리를 깎는 폭 (화소) */
  const plate = (outline, half, bevel, holes) => level(finish(raw(outline, half, bevel, holes), TILE));
  /** 칼날 질감을 펴 바르는 판 */
  const steelPlate = (outline, half, bevel, holes) => blade.sheet(level(finish(refine(raw(outline, half, bevel, holes)), TILE)));
  /** 좌우 옆면에 붙는 판. from 은 안쪽 면, to 는 바깥 면까지의 거리 (화소) */
  const sidePlates = (outline, from, to, bevel, holes) => mergeGeometries(both((side) => {
    const g = plate(outline, (to - from) / 2, bevel, holes);
    return g.translate(0, 0, (side * (from + to)) / 2 / SCALE);
  }));

  /** [화소 x, 반지름(화소)] 목록을 돌려 만든 통. squash 는 좌우로 눌린 정도 */
  const barrel = (points, py, squash = 1, tile = TILE) => {
    const g = roll(finish(tube(points.map(([px, r]) => [px, r / SCALE]), 0), tile), tile, 0);
    return g.scale(1, 1, squash).translate(0, Y(py), 0);
  };

  /** 좌우를 가로지르는 둥근 못. 양 끝이 옆면에서 튀어나온다 */
  const pin = (px, py, radius, half, sides = 24) => finish(
    new THREE.CylinderGeometry(radius / SCALE, radius / SCALE, (2 * half) / SCALE, sides).rotateX(Math.PI / 2).translate(X(px), Y(py), 0), TILE,
  );
  /** 옆면 좌우에 누운 고리 */
  const rings = (px, py, radius, thickness, half) => mergeGeometries(both((side) => finish(
    new THREE.TorusGeometry(radius / SCALE, thickness / SCALE, 10, 40).translate(X(px), Y(py), (side * half) / SCALE), TILE,
  )));

  /**
   * 앞뒤가 비스듬히 잘린 납작한 손잡이 토막
   * @param {{ x: [number, number], high: number, wide: number }[]} stations 자리마다 [위쪽 x, 아래쪽 x], 높이와 두께의 절반 (화소)
   */
  function loft(stations, py, { sides = 56, power = 0.8, dent = () => 0 } = {}) {
    const rows = stations.map(({ x, high, wide }) => Array.from({ length: sides + 1 }, (_, k) => {
      const angle = (k / sides) * 2 * Math.PI;
      const [up, out] = [Math.sin(angle), Math.cos(angle)].map((v) => Math.sign(v) * Math.abs(v) ** power);
      const px = mix(x[1], x[0], (up + 1) / 2);
      const pull = 1 - dent(px, up * high, out) / Math.max(high, 1);
      return { p: [X(px), Y(py - up * high * pull), (out * wide * pull) / SCALE], uv: [X(px) / TILE, (-k / sides) * Math.max(1, Math.round((high + wide) * 0.0628 / TILE))] };
    }));
    const [position, uv] = [[], []];
    const push = (...corners) => corners.forEach((corner) => {
      position.push(...corner.p);
      uv.push(...corner.uv);
    });
    for (let i = 0; i < rows.length - 1; i += 1) {
      for (let k = 0; k < sides; k += 1) {
        const [a, b, c, d] = [rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]];
        push(a, b, c);
        push(a, c, d);
      }
    }
    for (const [ring, front] of [[rows[0], false], [rows.at(-1), true]]) {
      const middle = [0, 1, 2].map((n) => (ring[0].p[n] + ring[sides / 2].p[n]) / 2);
      const center = { p: middle, uv: [middle[0] / TILE, 0] };
      const flat = ({ p }) => ({ p, uv: [p[2] / TILE, -p[1] / TILE] });
      for (let k = 0; k < sides; k += 1) push(...(front ? [center, ring[k + 1], ring[k]] : [center, ring[k], ring[k + 1]]).map(flat));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return toCreasedNormals(g, 0.7);
  }

  /** 휜 줄. points 는 [화소 x, 화소 y, z(화소)] */
  const cord = (points, radius, steps = 40) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([px, py, z = 0]) => new THREE.Vector3(X(px), Y(py), z / SCALE)), false, 'centripetal');
    const g = new THREE.TubeGeometry(curve, steps, radius / SCALE, 10, false).toNonIndexed();
    const uv = g.getAttribute('uv');
    const length = curve.getLength() / TILE;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * length, uv.getY(i) * 0.12);
    return g;
  };

  /**
   * 딱지를 옆면 좌우에 붙인다. 반대쪽도 글자가 뒤집히지 않는다
   * @param {[number, number, number, number]} area [왼쪽, 위, 오른쪽, 아래] (화소)
   * @param {number | { py: number, high: number, wide: number }} surface 평평한 면의 높이, 또는 붙을 통의 축과 세로·좌우 반지름 (화소)
   */
  const label = (sheet, name, [left, top, right, bottom], surface) => both((side) => {
    const round = typeof surface === 'object';
    const g = decalPlane(sheet, name, (right - left) / SCALE, (bottom - top) / SCALE, round ? 16 : 1);
    if (side < 0) g.rotateY(Math.PI);
    g.translate(X((left + right) / 2), Y((top + bottom) / 2), 0);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) {
      const reach = round ? surface.wide * Math.sqrt(Math.max(0, 1 - ((p.getY(i) - Y(surface.py)) * SCALE / surface.high) ** 2)) : surface;
      p.setZ(i, (side * (reach + 0.12)) / SCALE);
    }
    g.computeVertexNormals();
    return g.toNonIndexed();
  });

  return { X, Y, plate, steelPlate, sidePlates, barrel, pin, rings, loft, cord, label, facets: blade.facets, sheet: blade.sheet };
}

/**
 * 부품 목록에 틈새 그림자를 넣는다. 이름이 blade 로 시작하는 부품은 칼날 쪽 그림자를 지운다
 * @param {[string, string, THREE.BufferGeometry][]} list [이름, 표면, 도형]
 * @param {[number, number]} clear 그림자가 옅어지기 시작하는 x 와 사라지는 x (모델 좌표)
 */
export function assemble(list, clear) {
  const parts = list.map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  const solid = parts.filter(({ material }) => material.surface !== 'decal');
  shade(solid.map(({ geometry }) => geometry), { cell: 0.012, distance: 0.12, strength: 1.4 });
  for (const { name, geometry } of solid) if (name.startsWith('blade')) clearShade(geometry, ...clear);
  return parts;
}

/** 직접 실행했을 때만 models/<id>.glb 를 쓴다 */
export async function runDirectly(moduleUrl, id, write) {
  if (!process.argv[1] || moduleUrl !== pathToFileURL(process.argv[1]).href) return;
  const output = resolve(dirname(fileURLToPath(moduleUrl)), `../models/${id}.glb`);
  await write(output);
  const { size } = await stat(output);
  console.log(`models/${id}.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
