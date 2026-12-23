// 총 모델을 만드는 공용 도구: 도형 조립, 질감 좌표, 틈새 그림자, GLB 저장
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP, KHRMaterialsUnlit, KHRMeshQuantization } from '@gltf-transform/extensions';
import { meshopt, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bakeOcclusion } from './occlusion.mjs';

/**
 * 그림의 화소 위치로 도형을 만드는 함수들
 * @param {(px: number) => number} X 화소 x 를 모델 좌표로 바꾼다
 * @param {(py: number) => number} Y 화소 y 를 모델 좌표로 바꾼다
 */
export function createShapes(X, Y) {
  /** [화소 x, 반지름] 목록을 총열 축으로 돌려 만든 통 */
  function tube(points, y, z = 0) {
    const g = new THREE.LatheGeometry(points.map(([px, r]) => new THREE.Vector2(r, X(px))), 56);
    // 세로축으로 돌린 것을 +X 방향으로 눕힌다
    g.rotateZ(-Math.PI / 2);
    g.translate(0, y, z);
    return g;
  }

  /** 모서리가 둥근 상자. 중심 위치와 크기로 만든다 */
  function block(cx, cy, cz, w, h, d, radius = 0.015) {
    const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2.1, h / 2.1, d / 2.1));
    g.translate(cx, cy, cz);
    return g;
  }

  /** 옆모습 윤곽(화소)을 좌우 두께로 부풀린 판. holes 는 뚫린 자리 */
  function slab(outline, halfDepth, bevel, holes = []) {
    const path = (list) => list.map(([px, py]) => new THREE.Vector2(X(px), Y(py)));
    const shape = new THREE.Shape(path(outline));
    shape.holes = holes.map((hole) => new THREE.Path(path(hole)));
    const depth = 2 * (halfDepth - bevel);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 4,
    });
    g.translate(0, 0, -depth / 2);
    return g;
  }

  /** 나사 머리: 납작한 원판 */
  function screw(px, py, z, radius = 0.028) {
    const g = new THREE.CylinderGeometry(radius, radius, 0.02, 20);
    g.rotateX(Math.PI / 2);
    g.translate(X(px), Y(py), z);
    return g;
  }

  /** 화소 범위로 만드는 상자 */
  function box(left, top, right, bottom, halfDepth, radius) {
    return block((X(left) + X(right)) / 2, (Y(top) + Y(bottom)) / 2, 0, X(right) - X(left), Y(top) - Y(bottom), 2 * halfDepth, radius);
  }

  /** 앞에서 본 단면 [z, 화소 y] 을 앞뒤로 길게 뽑는다. holes 는 앞뒤로 뚫을 구멍 [화소 y, 반지름] */
  function rail(section, left, right, bevel = 0.012, holes = []) {
    const shape = new THREE.Shape(section.map(([z, py]) => new THREE.Vector2(-z, Y(py))));
    shape.holes = holes.map(([py, radius]) => new THREE.Path().absarc(0, Y(py), radius, 0, 2 * Math.PI, true));
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: X(right) - X(left) - 2 * bevel,
      bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 40,
    });
    g.rotateY(Math.PI / 2);
    g.translate(X(left) + bevel, 0, 0);
    return g;
  }

  /** 옆면에 붙는 고리 */
  function ring(px, py, z, radius, thickness) {
    const g = new THREE.TorusGeometry(radius, thickness, 10, 36);
    g.translate(X(px), Y(py), z);
    return g;
  }

  /** 옆면 좌우에 각인을 붙인다. 반대쪽도 글자가 뒤집히지 않는다. lean 은 위쪽을 총구 쪽으로 기울이는 각도 */
  function place(sheet, name, width, height, px, py, z, lean = 0) {
    return both((side) => {
      const g = decalPlane(sheet, name, width, height);
      if (side < 0) g.rotateY(Math.PI);
      g.rotateZ(-lean);
      return g.translate(X(px), Y(py), side * z);
    });
  }

  /**
   * 손가락이 닿는 방아쇠: 휜 뼈대를 따라 둥근 단면을 이어 만든다
   * @param {[number, number, number][]} spine 위에서 아래로 적은 [화소 x, 화소 y, 앞뒤 두께(화소)]
   * @param {number} half 좌우 두께의 절반. 아래로 갈수록 조금 좁아진다
   * @param {[number, number]} [detail] 세로와 둘레를 나누는 수. 면 수가 빠듯한 모델은 줄인다
   */
  function trigger(spine, half, [steps, sides] = [36, 24]) {
    const unit = X(1) - X(0);
    const curve = new THREE.CatmullRomCurve3(spine.map(([px, py]) => new THREE.Vector3(X(px), Y(py), 0)), false, 'centripetal');
    const depth = new THREE.CatmullRomCurve3(spine.map(([, , d], i) => new THREE.Vector3(i, d * unit, 0)), false, 'centripetal');
    // 모서리가 둥근 네모에 가까운 단면
    const soften = (v) => Math.sign(v) * Math.abs(v) ** 0.62;
    const rings = Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const center = curve.getPoint(t);
      const along = curve.getTangent(t);
      const end = Math.sqrt(1 - Math.max(0, (t - 0.9) / 0.1) ** 2 * 0.96); // 끝을 둥글게 오므린다
      const thick = (depth.getPoint(t).y / 2) * end;
      const wide = half * (1 - 0.18 * t) * (0.45 + 0.55 * end);
      return Array.from({ length: sides }, (_unused, k) => {
        const angle = (k / sides) * 2 * Math.PI;
        const [front, side] = [soften(Math.cos(angle)) * thick, soften(Math.sin(angle)) * wide];
        return new THREE.Vector3(center.x - along.y * front, center.y + along.x * front, side);
      });
    });
    const triangles = [];
    for (let i = 0; i < steps; i += 1) {
      for (let k = 0; k < sides; k += 1) {
        const [a, b, c, d] = [rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][k], rings[i + 1][(k + 1) % sides]];
        triangles.push(a, b, c, b, d, c);
      }
    }
    const tip = curve.getPoint(1);
    rings[steps].forEach((point, k) => triangles.push(point, rings[steps][(k + 1) % sides], tip));
    return new THREE.BufferGeometry().setFromPoints(triangles);
  }

  /** 총구처럼 앞으로 열린 관. 구멍 안쪽 벽까지 있고, 입구 모서리를 깎았다 */
  function pipe(left, right, outer, inner, y) {
    const lip = Math.min(0.012, (outer - inner) / 3);
    const bevel = lip / (X(1) - X(0)); // 화소로 바꾼 길이
    return tube([[left, inner], [left, outer], [right - bevel, outer], [right, outer - lip], [right, inner + lip],
      [right - bevel, inner], [left, inner]], y);
  }

  /** 구멍 속 깊은 곳을 막는 원판. 빛이 닿지 않는 'void' 표면으로 쓴다 */
  const plug = (px, radius, y) => tube([[px, radius], [px, 0]], y);

  return { X, Y, tube, block, slab, screw, box, rail, ring, place, pipe, plug, trigger };
}

/** 듬성듬성 찍은 윤곽을 매끄러운 곡선으로 잇는다 */
export function smoothOutline(outline, count = 72) {
  const curve = new THREE.CatmullRomCurve3(outline.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal');
  return curve.getSpacedPoints(count).slice(0, -1).map(({ x, y }) => [x, y]);
}

/** 붙임 딱지: 딱지 모음(sheet)에서 name 자리를 펴 바른 판 */
export function decalPlane(sheet, name, width, height, segments = 1) {
  const g = new THREE.PlaneGeometry(width, height, segments, segments);
  const [left, top, w, h] = sheet[name];
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, (left + uv.getX(i) * w) / sheet.size, (top + (1 - uv.getY(i)) * h) / sheet.size);
  }
  return g;
}

/** z 를 뒤집은 짝을 함께 돌려준다 */
export function both(make) {
  return [make(1), make(-1)];
}

/** 총열을 가로지르지 않게 옆면에만 붙이는 얇은 판. make 는 두께 절반을 받고, reach 는 바깥 면까지의 거리 */
export const onSides = (make, reach) => both((side) => make(0.012).translate(0, 0, side * (reach - 0.012)));

/** 잘게 나누고, 완만한 곳만 매끄러운 법선을 주고, 면이 향한 축을 따라 질감 좌표를 넣는다 */
export function finish(geometry, tile) {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  for (const name of Object.keys(plain.attributes)) if (name !== 'position') plain.deleteAttribute(name);
  plain.computeVertexNormals();
  const g = toCreasedNormals(new TessellateModifier(0.1, 5).modify(plain), 0.6);

  const p = g.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  const triangle = new THREE.Triangle();
  const face = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    triangle.setFromAttributeAndIndices(p, i, i + 1, i + 2);
    triangle.getNormal(face);
    const [nx, ny, nz] = [Math.abs(face.x), Math.abs(face.y), Math.abs(face.z)];
    [triangle.a, triangle.b, triangle.c].forEach((v, k) => {
      const [s, t] = nx > ny && nx > nz ? [v.z, v.y] : ny > nz ? [v.x, v.z] : [v.x, v.y];
      uv.set([s / tile, -t / tile], (i + k) * 2);
    });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** X 축과 나란한 둥근 통에 질감을 돌려 감는다. 옆에서 펴 바르면 위아래 끝에서 무늬가 길게 늘어진다. axisY 는 통 축의 높이 */
export function roll(g, tile, axisY) {
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  const angle = (i) => Math.atan2(p.getY(i) - axisY, p.getZ(i));
  for (let i = 0; i < p.count; i += 1) {
    const radius = Math.hypot(p.getY(i) - axisY, p.getZ(i));
    if (Math.abs(g.getAttribute('normal').getX(i)) > 0.7 || radius < 0.01) continue; // 앞뒤를 막은 면은 그대로 둔다
    const first = angle(i - (i % 3));
    // 한 바퀴를 넘는 자리에서 무늬가 뒤집히지 않게 세모의 첫 점에 맞춘다
    const turn = angle(i) - 2 * Math.PI * Math.round((angle(i) - first) / (2 * Math.PI));
    uv.setXY(i, p.getX(i) / tile, (-turn * radius) / tile);
  }
  return g;
}

/** 틈새 그림자를 정점 색으로 넣는다 */
export function shade(geometries, options = { cell: 0.018, distance: 0.26, strength: 1.9 }) {
  const shades = bakeOcclusion(geometries, options);
  geometries.forEach((g, k) => {
    g.setAttribute('color', new THREE.Float32BufferAttribute([...shades[k]].flatMap((v) => [v, v, v]), 3));
  });
}

/**
 * 부품과 질감을 묶어 GLB 로 저장한다
 * @param {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]} parts
 * @param {Record<string, { color: Buffer, orm: Buffer, normal: Buffer, glow?: Buffer, opacity?: number }>} surfaces 표면 이름마다 질감 세 장. glow 는 스스로 빛나는 색, opacity 는 유리처럼 비치는 정도
 * @param {Buffer} [decalImage] 'decal' 표면에 쓰는 투명 딱지 모음. 각인이 없는 모델은 생략한다
 */
export async function writeModel(outputPath, modelName, parts, surfaces, decalImage) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const root = doc.createNode(modelName);
  doc.createScene(modelName).addChild(root);
  doc.createExtension(EXTTextureWebP).setRequired(true);

  const texture = (name, image) => doc.createTexture(name).setImage(image).setMimeType('image/webp');
  const materials = {};
  for (const [name, images] of Object.entries(surfaces)) {
    const orm = texture(`${name}-orm`, images.orm);
    materials[name] = doc.createMaterial(name)
      .setBaseColorTexture(texture(`${name}-color`, images.color))
      .setMetallicRoughnessTexture(orm)
      .setNormalTexture(texture(`${name}-normal`, images.normal));
    if (images.glow) materials[name].setEmissiveTexture(texture(`${name}-glow`, images.glow)).setEmissiveFactor([1, 1, 1]);
    if (images.opacity) materials[name].setAlphaMode('BLEND').setBaseColorFactor([1, 1, 1, images.opacity]);
  }
  if (decalImage) {
    materials.decal = doc.createMaterial('decal')
      .setBaseColorTexture(texture('decal-color', decalImage))
      .setAlphaMode('BLEND').setMetallicFactor(0).setRoughnessFactor(0.55);
  }

  // 빛이 닿지 않는 구멍 속: 조명을 받지 않는 검정
  materials.void = doc.createMaterial('void')
    .setBaseColorFactor([0.002, 0.002, 0.002, 1]).setMetallicFactor(0).setRoughnessFactor(1)
    .setExtension('KHR_materials_unlit', doc.createExtension(KHRMaterialsUnlit).createUnlit());

  for (const { name, geometry, material } of parts) {
    const accessor = (key, type) => doc.createAccessor(`${name}-${key}`).setType(type).setBuffer(buffer)
      .setArray(new Float32Array(geometry.getAttribute(key).array));
    const primitive = doc.createPrimitive()
      .setAttribute('POSITION', accessor('position', 'VEC3'))
      .setAttribute('NORMAL', accessor('normal', 'VEC3'))
      .setAttribute('TEXCOORD_0', accessor('uv', 'VEC2'))
      .setMaterial(materials[material.surface]);
    if (geometry.hasAttribute('color')) primitive.setAttribute('COLOR_0', accessor('color', 'VEC3'));
    root.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)));
  }

  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  doc.setLogger(new Logger(Logger.Verbosity.ERROR));
  await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder }));
  await mkdir(dirname(outputPath), { recursive: true });
  await new NodeIO()
    .registerExtensions([EXTTextureWebP, EXTMeshoptCompression, KHRMaterialsUnlit, KHRMeshQuantization])
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
    .write(outputPath, doc);
}
