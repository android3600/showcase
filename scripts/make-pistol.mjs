// 일회용 권총 모델 만들기: 도형을 조립해 models/slaught-o-matic.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:pistol 로 다시 뽑는다.
import { mkdir, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { meshopt, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bakeOcclusion } from './occlusion.mjs';
import { buildPistolTextures, DECALS } from './pistol-textures.mjs';

// 그림에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 총구가 +X, 위가 +Y
const X = (px) => (px - 157) / 100;
const Y = (py) => (130 - py) / 100;
const AXIS_Y = Y(62); // 총열 가운데 높이
const GRIP_ANGLE = -0.258; // 손잡이가 뒤로 기운 각도
const GRIP_HALF = 0.19; // 손잡이 두께의 절반

/** 앞쪽 덮개의 반지름. 총구로 갈수록 굵어진다 */
const shroudRadius = (x) => 0.285 + 0.05 * ((x - X(145)) / 1.1);

/** [화소 x, 반지름] 목록을 총열 축으로 돌려 만든 통 */
function tube(points, y = AXIS_Y, z = 0) {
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

/** 손잡이를 따라 기운 자리에 놓는다. down = 위에서 내려온 길이, front = 앞쪽으로 나온 길이 */
function onGrip(geometry, down, front, z = 0) {
  geometry.translate(front, -down, z);
  geometry.rotateZ(GRIP_ANGLE);
  geometry.translate(X(126), Y(88), 0);
  return geometry;
}

/** 붙임 딱지: 딱지 모음에서 name 자리를 펴 바른 판 */
function decal(name, width, height, segments = 1) {
  const g = new THREE.PlaneGeometry(width, height, segments, segments);
  const [left, top, w, h] = DECALS[name];
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, (left + uv.getX(i) * w) / DECALS.size, (top + (1 - uv.getY(i)) * h) / DECALS.size);
  }
  return g;
}

/** 평평한 판을 총열 둘레에 감는다. 판의 y 는 둘레를 따라간 길이가 된다 */
function wrap(geometry, cx, cy, radiusAt) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const x = cx + p.getX(i);
    const r = radiusAt(x) + p.getZ(i);
    const angle = Math.asin((cy - AXIS_Y) / radiusAt(cx)) + p.getY(i) / radiusAt(x);
    p.setXYZ(i, x, AXIS_Y + r * Math.sin(angle), r * Math.cos(angle));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** z 를 뒤집은 짝을 함께 돌려준다 */
function both(make) {
  return [make(1), make(-1)];
}

function buildShell() {
  const barrel = [
    // 뒤쪽 뭉치: 끝이 깎이고 띠가 둘러진 통
    tube([[14, 0], [14, 0.13], [17, 0.17], [28, 0.225], [44, 0.235], [45, 0.25], [49, 0.25], [50, 0.24],
      [84, 0.24], [85, 0.255], [92, 0.255], [94, 0.24], [95, 0.2], [95, 0]]),
    // 가운데 드러난 총열
    tube([[90, 0], [90, 0.195], [150, 0.195], [150, 0]]),
    // 앞쪽 덮개
    tube([[145, 0], [145, 0.255], [149, 0.287], [200, 0.311], [252, 0.334], [253, 0.36], [257, 0.372],
      [262, 0.372], [263, 0.352], [266, 0.352], [267, 0.378], [272, 0.378], [273, 0.355], [276, 0.355],
      [277, 0.36], [281, 0.33], [282, 0.24], [282, 0]]),
    // 총구 뭉치: 가운데가 뚫린 고리
    tube([[280, 0.1], [280, 0.2], [292, 0.2], [294, 0.185], [303, 0.175], [306, 0.15], [306, 0.1], [285, 0.085]]),
  ];
  // 총구를 둘러싼 기둥 네 개와 앞 테
  const prongs = [0.25, 0.75, 1.25, 1.75].map((turn) => {
    const angle = turn * Math.PI;
    const g = block(X(291), 0.225, 0, 0.2, 0.05, 0.085, 0.012);
    g.rotateX(angle);
    g.translate(0, AXIS_Y, 0);
    return g;
  });
  prongs.push(tube([[296, 0.195], [296, 0.25], [301, 0.25], [301, 0.195], [296, 0.195]]));

  // 덮개 옆면의 도드라진 판. 상표가 붙는 자리
  const pads = both((side) => {
    const shape = new THREE.Shape();
    const [w, h, r] = [0.38, 0.145, 0.1];
    shape.moveTo(-w + r, -h).lineTo(w, -h).lineTo(w, h).lineTo(-w + r, h);
    shape.quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
    const flat = new THREE.ExtrudeGeometry(shape, {
      depth: 0.012, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 10,
    });
    const g = wrap(new TessellateModifier(0.05, 5).modify(flat), X(211), Y(60), shroudRadius);
    return side > 0 ? g : g.rotateY(Math.PI).translate(2 * X(211), 0, 0);
  });

  const top = [
    block(X(92), Y(37), 0, 0.2, 0.1, 0.13), // 뒤 가늠자 받침
    block(X(92), Y(29), -0.05, 0.14, 0.13, 0.045), // 뒤 가늠자 좌우 날개
    block(X(92), Y(29), 0.05, 0.14, 0.13, 0.045),
    slab([[214, 34], [222, 22], [232, 14], [250, 14], [262, 22], [262, 34]], 0.075, 0.018), // 앞 가늠자
    block(X(180), Y(35), 0, 0.66, 0.05, 0.1), // 덮개 위 등줄
  ];

  const frame = [
    // 총열과 손잡이를 잇는 몸통
    slab([[84, 76], [208, 76], [208, 98], [160, 98], [150, 104], [92, 104], [84, 92]], 0.17, 0.03),
    // 방아쇠울
    slab(
      [[146, 88], [212, 88], [212, 118], [204, 126], [160, 126], [144, 116]], 0.085, 0.02,
      [[[153, 95], [203, 95], [203, 112], [198, 118], [164, 118], [153, 111]]],
    ),
    // 총열 아래 앞쪽 뭉치
    slab([[204, 84], [278, 84], [278, 124], [268, 124], [264, 119], [214, 119], [204, 108]], 0.2, 0.03),
    block(X(271), Y(104), 0, 0.12, 0.3, 0.43, 0.025),
    // 뒤쪽 끈 고리
    slab([[15, 78], [48, 78], [46, 92], [17, 92]], 0.06, 0.012, [[[21, 82], [42, 82], [41, 88], [22, 88]]]),
  ];

  // 손잡이: 뒤쪽 미끄럼 방지 골과 아래쪽 장치
  const grip = [
    slab([[96, 80], [158, 80], [157, 104], [119, 246], [114, 251], [58, 238], [53, 232], [56, 214], [64, 200],
      [84, 118], [96, 104]], GRIP_HALF, 0.055),
    ...Array.from({ length: 11 }, (_, i) =>
      onGrip(block(0, 0, 0, 0.23, 0.042, 2 * GRIP_HALF + 0.035, 0.018), 0.2 + i * 0.078, -0.2)),
    onGrip(block(0, 0, 0, 0.56, 0.05, 2 * GRIP_HALF + 0.05, 0.02), 1.49, -0.01),
    ...both((side) => onGrip(block(0, 0, 0, 0.36, 1.0, 0.03, 0.014), 0.6, 0.105, side * GRIP_HALF)),
    ...both((side) => onGrip(block(0, 0, 0, 0.2, 0.17, 0.05, 0.016), 1.21, 0.03, side * GRIP_HALF)),
    ...both((side) => onGrip(block(0, 0, 0, 0.13, 0.12, 0.05, 0.016), 1.4, 0.16, side * GRIP_HALF)),
  ];
  return [...barrel, ...prongs, ...pads, ...top, ...frame, ...grip];
}

function buildMetal() {
  const gripSide = GRIP_HALF + 0.012;
  return [
    // 방아쇠: 앞으로 굽은 얇은 판
    slab([[155, 90], [171, 90], [168, 98], [168, 106], [172, 115], [166, 116], [160, 108], [157, 99]], 0.04, 0.012),
    // 총구 안쪽 통
    tube([[279, 0], [279, 0.099], [304, 0.099], [304, 0.066], [283, 0.06], [283, 0]]),
    ...both((side) => screw(138, 64, side * 0.194)),
    ...both((side) => screw(134, 95, side * 0.17)),
    ...both((side) => screw(110, 95, side * 0.17)),
    ...both((side) => screw(215, 98, side * 0.2, 0.024)),
    ...both((side) => screw(268, 96, side * 0.215, 0.022)),
    ...both((side) => screw(268, 114, side * 0.215, 0.022)),
    ...both((side) => onGrip(screw(157, 130, 0, 0.03), 1.42, -0.06, side * gripSide)),
    ...both((side) => onGrip(screw(157, 130, 0, 0.024), 1.42, -0.2, side * (gripSide - 0.012))),
    // 손잡이 아래의 검은 틈
    ...both((side) => onGrip(block(0, 0, 0, 0.1, 0.085, 0.02, 0.006), 1.21, 0.03, side * (GRIP_HALF + 0.022))),
    ...both((side) => onGrip(block(0, 0, 0, 0.2, 0.05, 0.02, 0.006), 1.335, 0.03, side * GRIP_HALF)),
  ];
}

function buildDecals() {
  const rear = () => 0.2425;
  return both((side) => {
    const warning = decal('warning', 0.8, 0.175).rotateZ(-Math.PI / 2);
    const items = [
      onGrip(warning, 0.6, 0.12, GRIP_HALF + 0.0165),
      wrap(decal('brand', 0.6, 0.176, 12), X(214), Y(60), (x) => shroudRadius(x) + 0.0255),
      wrap(decal('sticker', 0.32, 0.16, 12), X(67), Y(64), rear),
      decal('small', 0.26, 0.093).translate(X(236), Y(106), 0.2015),
    ];
    const g = mergeGeometries(items);
    if (side < 0) {
      // 반대쪽은 글자가 뒤집히지 않게 딱지마다 제자리에서 돌려 붙인다
      const p = g.getAttribute('position');
      const n = g.getAttribute('normal');
      let start = 0;
      for (const item of items) {
        const count = item.getAttribute('position').count;
        item.computeBoundingBox();
        const middle = (item.boundingBox.min.x + item.boundingBox.max.x) / 2;
        for (let i = start; i < start + count; i += 1) {
          p.setXYZ(i, 2 * middle - p.getX(i), p.getY(i), -p.getZ(i));
          n.setXYZ(i, -n.getX(i), n.getY(i), -n.getZ(i));
        }
        start += count;
      }
    }
    return g;
  });
}

/** 잘게 나누고, 완만한 곳만 매끄러운 법선을 주고, 면이 향한 축을 따라 질감 좌표를 넣는다 */
function finish(geometry, tile) {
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

/**
 * @returns {{ name: string, geometry: THREE.BufferGeometry, material: { surface: string } }[]}
 */
export function buildPistolParts() {
  const shell = mergeGeometries(buildShell().map((g) => finish(g, 0.9)));
  const metal = mergeGeometries(buildMetal().map((g) => finish(g, 0.4)));
  const decals = mergeGeometries(buildDecals()).toNonIndexed();

  const options = { cell: 0.018, distance: 0.26, strength: 1.9 };
  const shades = bakeOcclusion([shell, metal], options);
  [shell, metal].forEach((g, k) => {
    g.setAttribute('color', new THREE.Float32BufferAttribute([...shades[k]].flatMap((v) => [v, v, v]), 3));
  });

  return [
    { name: 'shell', geometry: shell, material: { surface: 'plastic' } },
    { name: 'metal', geometry: metal, material: { surface: 'metal' } },
    { name: 'decals', geometry: decals, material: { surface: 'decal' } },
  ];
}

export async function writePistol(outputPath) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const root = doc.createNode('pistol');
  doc.createScene('pistol').addChild(root);
  doc.createExtension(EXTTextureWebP).setRequired(true);

  const images = await buildPistolTextures();
  const texture = (name, image) => doc.createTexture(name).setImage(image).setMimeType('image/webp');
  const materials = {};
  for (const name of ['plastic', 'metal']) {
    const orm = texture(`${name}-orm`, images[name].orm);
    materials[name] = doc.createMaterial(name)
      .setBaseColorTexture(texture(`${name}-color`, images[name].color))
      .setMetallicRoughnessTexture(orm)
      .setNormalTexture(texture(`${name}-normal`, images[name].normal));
  }
  materials.decal = doc.createMaterial('decal')
    .setBaseColorTexture(texture('decal-color', images.decal))
    .setAlphaMode('BLEND').setMetallicFactor(0).setRoughnessFactor(0.55);

  for (const { name, geometry, material } of buildPistolParts()) {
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
    .registerExtensions([EXTTextureWebP, EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
    .write(outputPath, doc);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/slaught-o-matic.glb');
  await writePistol(output);
  const { size } = await stat(output);
  console.log(`models/slaught-o-matic.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
