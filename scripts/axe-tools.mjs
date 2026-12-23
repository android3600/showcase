// 도끼류를 만드는 공용 도구: 옆모습 질감 펴 바르기, 깎은 날, 납작한 끈, 줄
import * as THREE from 'three';
import sharp from 'sharp';
import { refine } from './blade-tools.mjs';
import { finish } from './model-tools.mjs';
import { clamp, mix } from './texture-tools.mjs';

/**
 * @param {(px: number) => number} X 화소 x 를 모델 좌표로 바꾼다
 * @param {(py: number) => number} Y 화소 y 를 모델 좌표로 바꾼다
 */
export function createAxe(X, Y) {
  const unit = X(1) - X(0);
  const [invertX, invertY] = [(x) => (x - X(0)) / unit, (y) => (Y(0) - y) / unit];

  /**
   * 옆에서 본 그대로 질감을 펴 바른다. 옆벽은 바깥 면에서 접어 내려, 한 줄로 늘어지지 않게 한다
   * @param {{ left: number, right: number, top: number, bottom: number }} region 질감 한 장이 덮는 범위 (화소)
   */
  function coat(source, region) {
    const g = finish(refine(source), 1);
    const p = g.getAttribute('position');
    const uv = new Float32Array(p.count * 2);
    let depth = 0;
    for (let i = 0; i < p.count; i += 1) depth = Math.max(depth, Math.abs(p.getZ(i)));
    const [triangle, face] = [new THREE.Triangle(), new THREE.Vector3()];
    for (let i = 0; i < p.count; i += 3) {
      triangle.setFromAttributeAndIndices(p, i, i + 1, i + 2).getNormal(face);
      const wall = Math.abs(face.z) < 0.45;
      [triangle.a, triangle.b, triangle.c].forEach((v, k) => {
        const inward = wall ? depth - Math.abs(v.z) : 0;
        const [px, py] = [invertX(v.x - face.x * inward), invertY(v.y - face.y * inward)];
        uv.set([clamp((px - region.left) / (region.right - region.left)), clamp((py - region.top) / (region.bottom - region.top))], (i + k) * 2);
      });
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  }

  /** 두 선 사이를 양쪽 옆면에 비스듬히 잇는 깎은 면. 점은 [화소 x, 화소 y], half 는 두께의 절반(화소) */
  function bevel(crease, edge, creaseHalf, edgeHalf, count = 40) {
    const along = (list) => {
      const path = new THREE.CurvePath();
      const points = list.map(([px, py]) => new THREE.Vector3(px, py, 0));
      for (let i = 0; i < points.length - 1; i += 1) path.add(new THREE.LineCurve3(points[i], points[i + 1]));
      return Array.from({ length: count + 1 }, (_, i) => path.getPointAt(i / count));
    };
    const [inner, outer] = [along(crease), along(edge)];
    const at = (point, half, side) => new THREE.Vector3(X(point.x), Y(point.y), side * half * unit);
    const points = [];
    // 세모가 바깥(want 쪽)을 보게 감는다
    const face = (a, b, c, want) => {
      const normal = b.clone().sub(a).cross(c.clone().sub(a));
      if (normal.length() < 1e-9) return;
      points.push(...(normal.dot(want) > 0 ? [a, b, c] : [a, c, b]));
    };
    for (let i = 0; i < count; i += 1) {
      for (const side of [1, -1]) {
        const want = new THREE.Vector3(0, 0, side);
        const [a, b, c, d] = [at(inner[i], creaseHalf, side), at(inner[i + 1], creaseHalf, side), at(outer[i], edgeHalf, side), at(outer[i + 1], edgeHalf, side)];
        face(a, b, c, want);
        face(b, d, c, want);
      }
      // 날 끝을 막는다
      const want = at(outer[i], 0, 1).sub(at(inner[i], 0, 1));
      const [a, b, c, d] = [[outer[i], 1], [outer[i + 1], 1], [outer[i], -1], [outer[i + 1], -1]].map(([point, side]) => at(point, edgeHalf, side));
      face(a, b, c, want);
      face(b, d, c, want);
    }
    return new THREE.BufferGeometry().setFromPoints(points);
  }

  const curveOf = (points, closed) =>
    new THREE.CatmullRomCurve3(points.map(([px, py, z]) => new THREE.Vector3(X(px), Y(py), z * unit)), closed, 'centripetal');

  /** 둥근 줄이나 전선. 점은 [화소 x, 화소 y, 화소 z] */
  function cable(points, radius, tile = 0.12) {
    const curve = curveOf(points, false);
    const steps = Math.max(12, Math.ceil(curve.getLength() / 0.02));
    const g = new THREE.TubeGeometry(curve, steps, radius * unit, 10, false).toNonIndexed();
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, (uv.getX(i) * curve.getLength()) / tile);
    return g;
  }

  /** 납작한 끈. 너비는 되도록 X 축을 따라 눕는다. wide 와 thick 은 너비와 두께(화소) */
  function ribbon(points, wide, thick, closed = false) {
    const curve = curveOf(points, closed);
    const steps = Math.ceil(curve.getLength() / 0.02);
    const rings = Array.from({ length: steps + 1 }, (_, i) => {
      const [center, along] = [curve.getPointAt(i / steps), curve.getTangentAt(i / steps)];
      const across = new THREE.Vector3(1, 0, 0).addScaledVector(along, -along.x).normalize();
      const out = along.clone().cross(across);
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([w, t]) =>
        center.clone().addScaledVector(across, (w * wide * unit) / 2).addScaledVector(out, (t * thick * unit) / 2));
    });
    const triangles = [];
    for (let i = 0; i < steps; i += 1) {
      for (let k = 0; k < 4; k += 1) {
        const next = (k + 1) % 4;
        const [a, b, c, d] = [rings[i][k], rings[i][next], rings[i + 1][k], rings[i + 1][next]];
        triangles.push(a, b, c, b, d, c);
      }
    }
    if (!closed) for (const [r, turn] of [[rings[0], [0, 2, 1, 0, 3, 2]], [rings.at(-1), [0, 1, 2, 0, 2, 3]]]) triangles.push(...turn.map((k) => r[k]));
    return new THREE.BufferGeometry().setFromPoints(triangles);
  }

  /** 옆면에 박힌 둥근 부품. profile 은 [바깥으로 나온 높이, 반지름] (화소). side 는 1 이나 -1 */
  function stud(px, py, profile, side, sides = 32) {
    const g = new THREE.LatheGeometry(profile.map(([z, r]) => new THREE.Vector2(r * unit, z * unit)), sides);
    return g.rotateX((side * Math.PI) / 2).translate(X(px), Y(py), 0);
  }

  return { coat, bevel, cable, ribbon, stud };
}

/** 범위(화소)에 맞춰 그린 흑백 그림을 자리마다 0~1 로 읽는다. blur 는 번지는 정도(화소) */
export async function drawMask(region, width, body, blur = 0) {
  const [w, h] = [region.right - region.left, region.bottom - region.top];
  const height = Math.round((width * h) / w);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${region.left} ${region.top} ${w} ${h}"><rect x="${region.left}" y="${region.top}" width="${w}" height="${h}" fill="#000"/>${body}</svg>`;
  const image = sharp(Buffer.from(svg)).greyscale();
  const raw = await (blur ? image.blur((blur * width) / w) : image).raw().toBuffer();
  return (px, py) => {
    const x = clamp(Math.floor(((px - region.left) / w) * width), 0, width - 1);
    const y = clamp(Math.floor(((py - region.top) / h) * height), 0, height - 1);
    return raw[y * width + x] / 255;
  };
}

/** 점 목록을 SVG 다각형으로 적는다 */
export const polygon = (points, style) => `<polygon points="${points.map((p) => p.join(',')).join(' ')}" ${style}/>`;

/** 두 색을 섞는다 */
export const blend = (a, b, t) => a.map((c, i) => mix(c, b[i], t));
