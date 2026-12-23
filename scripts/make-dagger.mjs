// 단검 모델 만들기: 도형을 조립해 models/dagger.glb 로 내보낸다
// 특정 작품의 복제가 아닌 독자 디자인이다. 수치를 바꾼 뒤 npm run make:dagger 로 다시 뽑는다.
import { mkdir, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTTextureWebP } from '@gltf-transform/extensions';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildDaggerTextures } from './dagger-textures.mjs';

// surface 는 입힐 질감의 이름이다 (dagger-textures.mjs)
const STEEL = { surface: 'steel' };
const IRON = { surface: 'iron' };
const WOOD = { surface: 'wood' };

// 길이 방향은 Y. 날 끝이 -Y, 폼멜이 +Y, 칼날과 가드가 만나는 곳이 y = 0
const BLADE = { length: 0.62, width: 0.085, thickness: 0.018, tip: 0.15 };
const GUARD = { height: 0.034, depth: 0.036 };
const GRIP = { length: 0.24, radius: 0.0165, bulge: 0.004 };
const POMMEL = { length: 0.1 };
const GROOVES = [0.28, 0.5, 0.72];

/** 손잡이 고리 홈의 깊이 (0~1). t 는 손잡이 아래에서 위까지 0~1 */
const grooveDepth = (t) => Math.max(...GROOVES.map((g) => Math.exp(-(((t - g) / 0.013) ** 2))));

const GRIP_Y = GUARD.height;
const POMMEL_Y = GRIP_Y + GRIP.length;

/** 면마다 법선이 따로 있는(각이 살아 있는) 지오메트리로 바꾼다 */
function flat(geometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.computeVertexNormals();
  return g;
}

/**
 * 철 부품들을 합친다. 면이 향한 축을 따라 질감을 펴 바르고,
 * shade(x, y, z) 로 틈새의 어두운 정도를 정점 색에 넣는다.
 */
function mergeIron(geometries, shade = () => 1) {
  const TILE = 0.12; // 질감 한 장이 덮는 길이
  return mergeGeometries(geometries.map((geometry) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const p = g.getAttribute('position');
    const uv = [];
    const colors = [];
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const face = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, i + k));
      new THREE.Triangle(a, b, c).getNormal(face);
      const [nx, ny, nz] = [Math.abs(face.x), Math.abs(face.y), Math.abs(face.z)];
      for (const v of [a, b, c]) {
        if (nx > ny && nx > nz) uv.push(v.z / TILE, v.y / TILE);
        else if (ny > nz) uv.push(v.x / TILE, v.z / TILE);
        else uv.push(v.x / TILE, v.y / TILE);
        const value = shade(v.x, v.y, v.z);
        colors.push(value, value, value);
      }
    }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g;
  }));
}

/** 표에서 값을 잇는다. table = [[위치, 폭 비율, 두께 비율], ...] */
function profileAt(table, d) {
  const next = Math.max(1, table.findIndex(([at]) => at >= d));
  const [d0, w0, t0] = table[next - 1];
  const [d1, w1, t1] = table[next];
  const k = (d - d0) / (d1 - d0);
  return [w0 + (w1 - w0) * k, t0 + (t1 - t0) * k];
}

/**
 * 단면이 납작한 마름모인 양날 칼날.
 * 네 면을 따로 만들어 능선과 날은 각지게 두고, 면 안에서는 법선을 조금씩 휘어
 * 빛이 한 덩어리로 번쩍이지 않고 면을 따라 흐르게 한다.
 */
function buildBlade() {
  const straight = BLADE.length - BLADE.tip;
  const table = [
    [0, 1, 1],
    [straight * 0.5, 0.93, 0.95],
    [straight, 0.84, 0.88],
    [straight + BLADE.tip * 0.4, 0.62, 0.74],
    [straight + BLADE.tip * 0.75, 0.31, 0.48],
    [BLADE.length, 0.004, 0.02],
  ];
  const across = 14;
  const along = 90;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (const sx of [1, -1]) {
    for (const sz of [1, -1]) {
      const base = positions.length / 3;
      for (let i = 0; i <= along; i += 1) {
        const d = (BLADE.length * i) / along;
        const [w, t] = profileAt(table, d);
        const halfWidth = (BLADE.width / 2) * w;
        const halfThickness = (BLADE.thickness / 2) * t;
        for (let j = 0; j <= across; j += 1) {
          const u = j / across; // 0 = 중앙 능선, 1 = 날
          positions.push(sx * halfWidth * u, -d, sz * halfThickness * (1 - u));

          uvs.push(0.5 + (sx * u) / 2, i / along);

          // 오목하게 갈아 낸 면처럼 법선을 휜다
          const lean = BLADE.thickness / BLADE.width + 0.2 * (0.5 - u);
          const n = new THREE.Vector3(sx * lean, -0.03, sz).normalize();
          normals.push(n.x, n.y, n.z);
        }
      }
      for (let i = 0; i < along; i += 1) {
        for (let j = 0; j < across; j += 1) {
          const a = base + i * (across + 1) + j;
          const b = a + 1;
          const c = a + across + 1;
          const e = c + 1;
          // 면이 바깥을 향하도록 좌우와 앞뒤에 따라 감는 방향을 바꾼다
          if (sx * sz > 0) indices.push(a, c, b, b, c, e);
          else indices.push(a, b, c, b, e, c);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

/** [반지름, 높이] 목록을 세로축으로 돌린 여덟모 부품. 목록은 아래에서 위로 적는다 */
function octagon(points) {
  const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 8, Math.PI / 8);
  return flat(g);
}

/** 가드의 한쪽 팔. 가운데에서 바깥으로 [굵기, 거리] 를 적는다. 끝에는 깎은 마디가 달려 있다 */
const ARM = [
  [0.0155, 0], [0.0155, 0.005], [0.0118, 0.01], [0.0098, 0.036], [0.0112, 0.06], [0.0155, 0.064], [0.0155, 0.069],
  [0.0118, 0.073], [0.0185, 0.081], [0.0185, 0.092], [0.0125, 0.1], [0.005, 0.103], [0, 0.103],
];
const ARM_START = 0.026;

/** 칼날 위로 뾰족하게 내려온 몸통과, 칼날 쪽으로 살짝 휜 두 팔 */
function buildGuard() {
  const y = GUARD.height / 2;
  const arms = [-1, 1].map((side) => {
    const arm = octagon(ARM);
    arm.rotateZ((-side * Math.PI) / 2);
    arm.translate(side * ARM_START, y, 0);
    const p = arm.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) p.setY(i, p.getY(i) - 0.9 * p.getX(i) ** 2);
    return flat(arm);
  });

  const top = GUARD.height;
  const outline = [[-0.026, top], [0.026, top], [0.031, top - 0.006], [0.031, 0.007], [0.022, -0.003], [0, -0.03],
    [-0.022, -0.003], [-0.031, 0.007], [-0.031, top - 0.006]];
  const bevel = 0.005;
  const center = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, v]) => new THREE.Vector2(x, v))), {
    depth: GUARD.depth - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 1,
  });
  center.translate(0, 0, bevel - GUARD.depth / 2);
  // 앞뒤 면에 박힌 마름모 장식
  const studs = [-1, 1].map((side) => {
    const stud = new THREE.CylinderGeometry(0.0045, 0.0095, 0.004, 4);
    stud.rotateX((side * Math.PI) / 2);
    return flat(stud.translate(0, y - 0.002, side * (GUARD.depth / 2 + 0.0015)));
  });

  // 몸통과 만나는 곳과 마디 사이의 골을 어둡게 한다
  const shadeArm = (x) => {
    const d = Math.abs(x) - ARM_START;
    return 1 - 0.55 * Math.exp(-Math.max(0, d - 0.005) / 0.007) - 0.45 * Math.exp(-(((d - 0.073) / 0.004) ** 2));
  };
  return mergeGeometries([
    mergeIron(arms, shadeArm),
    mergeIron([flat(center), ...studs]),
  ]);
}

/** 가운데가 볼록하고 고리 홈이 3줄 있는 손잡이 */
function buildGrip() {
  const steps = 96;
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const radius = GRIP.radius + GRIP.bulge * Math.sin(Math.PI * t) - 0.0028 * grooveDepth(t);
    points.push(new THREE.Vector2(radius, GRIP_Y + GRIP.length * t));
  }
  const geometry = new THREE.LatheGeometry(points, 48);
  // glTF 는 그림의 위쪽이 v = 0 이다
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) uv.setY(i, 1 - uv.getY(i));
  return geometry;
}

/** 손잡이 양 끝을 감싸는 얇은 금속 고리 */
function buildFerrules() {
  const height = 0.013;
  return mergeIron(
    [GRIP_Y + height / 2, POMMEL_Y - height / 2].map((y) => {
      const ring = new THREE.CylinderGeometry(0.0205, 0.0205, height, 40);
      ring.translate(0, y, 0);
      return ring;
    }),
  );
}

/** 목에 테를 두르고 위로 퍼지다가 깎인 머리로 끝나는 여덟모 폼멜. 꼭대기에 슴베를 두드려 고정한 단추가 있다 */
function buildPommel() {
  const profile = [
    [0.0165, 0], [0.0215, 0.003], [0.0215, 0.009], [0.0172, 0.013], [0.0205, 0.028], [0.0275, 0.05], [0.0345, 0.066],
    [0.0385, 0.071], [0.0385, 0.079], [0.031, 0.088], [0.0165, 0.093], [0.0105, 0.0935], [0.0105, 0.098], [0.0075, 0.1], [0, 0.1],
  ];
  const body = octagon(profile.map(([r, y]) => [r, POMMEL_Y + (y * POMMEL.length) / 0.1]));
  // 테와 몸통 사이, 단추 둘레의 골을 어둡게 한다
  const dip = (y, at, width) => Math.exp(-(((y - POMMEL_Y - at) / width) ** 2));
  return mergeIron([body], (x, y) => 1 - 0.55 * dip(y, 0.013, 0.005) - 0.5 * dip(y, 0.0933, 0.002));
}

/**
 * @returns {{ name: string, geometry: THREE.BufferGeometry,
 *   material: { surface: string } }[]}
 */
export function buildDaggerParts() {
  return [
    { name: 'blade', geometry: buildBlade(), material: STEEL },
    { name: 'guard', geometry: buildGuard(), material: IRON },
    { name: 'grip', geometry: buildGrip(), material: WOOD },
    { name: 'ferrules', geometry: buildFerrules(), material: IRON },
    { name: 'pommel', geometry: buildPommel(), material: IRON },
  ];
}

/** three 지오메트리를 GLB 로 쓴다 (GLTFExporter 는 Node 에 없는 FileReader 를 요구한다) */
export async function writeDagger(outputPath) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('dagger');
  const root = doc.createNode('dagger');
  scene.addChild(root);

  doc.createExtension(EXTTextureWebP).setRequired(true);
  const images = await buildDaggerTextures(grooveDepth);
  const materials = Object.fromEntries(Object.entries(images).map(([name, maps]) => {
    const texture = (kind) =>
      doc.createTexture(`${name}-${kind}`).setImage(maps[kind]).setMimeType('image/webp');
    const orm = texture('orm');
    return [name, doc.createMaterial(name)
      .setBaseColorTexture(texture('color'))
      .setMetallicRoughnessTexture(orm)
      .setOcclusionTexture(orm)
      .setNormalTexture(texture('normal'))];
  }));

  for (const { name, geometry, material } of buildDaggerParts()) {
    const attribute = (key, type = 'VEC3') =>
      doc.createAccessor(`${name}-${key}`).setType(type).setBuffer(buffer)
        .setArray(new Float32Array(geometry.getAttribute(key).array));

    const primitive = doc.createPrimitive()
      .setAttribute('POSITION', attribute('position'))
      .setAttribute('NORMAL', attribute('normal'))
      .setAttribute('TEXCOORD_0', attribute('uv', 'VEC2'))
      .setAttribute('COLOR_0', geometry.hasAttribute('color') ? attribute('color') : null)
      .setMaterial(materials[material.surface]);
    if (geometry.index) {
      primitive.setIndices(
        doc.createAccessor(`${name}-index`).setType('SCALAR').setBuffer(buffer)
          .setArray(new Uint32Array(geometry.index.array)),
      );
    }
    root.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)));
  }

  await mkdir(dirname(outputPath), { recursive: true });
  await new NodeIO().registerExtensions([EXTTextureWebP]).write(outputPath, doc);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/dagger.glb');
  await writeDagger(output);
  const { size } = await stat(output);
  console.log(`models/dagger.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
