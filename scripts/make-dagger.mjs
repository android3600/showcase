// 단검 모델 만들기: 도형을 조립해 models/dagger.glb 로 내보낸다
// 특정 작품의 복제가 아닌 독자 디자인이다. 수치를 바꾼 뒤 npm run make:dagger 로 다시 뽑는다.
import { mkdir, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const STEEL = { color: [0.62, 0.63, 0.65], metalness: 1, roughness: 0.38 };
const IRON = { color: [0.32, 0.32, 0.34], metalness: 1, roughness: 0.5 };
const WOOD = { color: [0.16, 0.09, 0.06], metalness: 0, roughness: 0.7 };

// 길이 방향은 Y. 날 끝이 -Y, 폼멜이 +Y, 칼날과 가드가 만나는 곳이 y = 0
const BLADE = { length: 0.62, width: 0.085, thickness: 0.018, tip: 0.15 };
const GUARD = { width: 0.26, height: 0.034, depth: 0.036, block: 0.03 };
const GRIP = { length: 0.24, radius: 0.0165, bulge: 0.004 };
const POMMEL = { length: 0.1 };

const GRIP_Y = GUARD.height;
const POMMEL_Y = GRIP_Y + GRIP.length;

/** 면마다 법선이 따로 있는(각이 살아 있는) 지오메트리로 바꾼다 */
function flat(geometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.computeVertexNormals();
  return g;
}

/** 합칠 수 있도록 position, normal 만 남긴다 */
function merge(geometries) {
  const plain = geometries.map((geometry) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    }
    return g;
  });
  return mergeGeometries(plain);
}

/** 값이 부드럽게 이어지는 잡음 (-1~1). 닳은 자국처럼 불규칙한 변화를 만든다 */
function noise(x, y) {
  const hash = (i, j) => {
    const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return (v - Math.floor(v)) * 2 - 1;
  };
  const ease = (t) => t * t * (3 - 2 * t);
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = ease(x - i);
  const v = ease(y - j);
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
  const bottom = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
  return top * (1 - v) + bottom * v;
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
  const colors = [];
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

          // 오목하게 갈아 낸 면처럼 법선을 휘고, 숫돌 자국 같은 잡음을 더한다
          const wear = noise(d * 38 + sx * 9, u * 2.2 + sz * 5);
          const scratch = noise(d * 9, u * 26 + sx * 31 + sz * 17);
          const lean = BLADE.thickness / BLADE.width + 0.2 * (0.5 - u) + 0.028 * wear + 0.03 * scratch;
          const n = new THREE.Vector3(sx * lean, -0.03 + 0.03 * wear, sz).normalize();
          normals.push(n.x, n.y, n.z);

          // 날은 갈려서 밝고, 가드 쪽은 때가 타서 어둡다
          const edge = THREE.MathUtils.smoothstep(u, 0.8, 0.9) * 0.3;
          const grime = 0.3 * Math.exp(-d / 0.05);
          const shade = Math.min(1, 0.72 + edge - grime + 0.07 * wear + 0.05 * scratch);
          colors.push(shade, shade, shade);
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
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** 가운데가 살짝 두껍고 양 끝이 육면체 블록인 십자 막대 */
function buildGuard() {
  const y = GUARD.height / 2;
  const half = GUARD.width / 2 - GUARD.block;

  // 가운데에서 양 끝으로 가늘어지는 팔각 막대
  const arms = [-1, 1].map((side) => {
    const arm = new THREE.CylinderGeometry(0.0105, 0.0165, half, 8);
    arm.translate(0, half / 2, 0);
    arm.rotateZ((-side * Math.PI) / 2);
    arm.translate(0, y, 0);
    return flat(arm);
  });
  const ends = [-1, 1].map((side) => {
    const block = new THREE.BoxGeometry(GUARD.block, GUARD.block, GUARD.block);
    block.translate(side * (half + GUARD.block / 2), y, 0);
    return flat(block);
  });
  const center = new THREE.BoxGeometry(0.056, GUARD.height, GUARD.depth);
  center.translate(0, y, 0);

  return merge([...arms, ...ends, flat(center)]);
}

/** 가운데가 볼록하고 고리 홈이 3줄 있는 손잡이 */
function buildGrip() {
  const steps = 96;
  const grooves = [0.28, 0.5, 0.72];
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const groove = grooves.reduce((sum, g) => sum + Math.exp(-(((t - g) / 0.013) ** 2)), 0);
    const radius = GRIP.radius + GRIP.bulge * Math.sin(Math.PI * t) - 0.0028 * groove;
    points.push(new THREE.Vector2(radius, GRIP_Y + GRIP.length * t));
  }
  const geometry = new THREE.LatheGeometry(points, 48);

  // 길이 방향으로 흐르는 나뭇결. 홈 안쪽은 어둡게 한다
  const p = geometry.getAttribute('position');
  const colors = [];
  for (let i = 0; i < p.count; i += 1) {
    const t = (p.getY(i) - GRIP_Y) / GRIP.length;
    const around = Math.atan2(p.getX(i), p.getZ(i));
    const grain = noise(Math.cos(around) * 9 + 20, Math.sin(around) * 9 + t * 3);
    const groove = Math.max(...grooves.map((g) => Math.exp(-(((t - g) / 0.016) ** 2))));
    const shade = (0.6 + 0.3 * grain) * (1 - 0.65 * groove);
    colors.push(shade, shade, shade);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/** 손잡이 양 끝을 감싸는 얇은 금속 고리 */
function buildFerrules() {
  const height = 0.013;
  return merge(
    [GRIP_Y + height / 2, POMMEL_Y - height / 2].map((y) => {
      const ring = new THREE.CylinderGeometry(0.0205, 0.0205, height, 40);
      ring.translate(0, y, 0);
      return ring;
    }),
  );
}

/** 위로 가며 퍼지는 원뿔대와 얇은 뚜껑 */
function buildPommel() {
  const cap = 0.016;
  const bodyHeight = POMMEL.length - cap;
  const body = new THREE.CylinderGeometry(0.037, 0.019, bodyHeight, 8);
  body.translate(0, POMMEL_Y + bodyHeight / 2, 0);
  const lid = new THREE.CylinderGeometry(0.03, 0.041, cap, 8);
  lid.translate(0, POMMEL_Y + bodyHeight + cap / 2, 0);
  return merge([flat(body), flat(lid)]);
}

/**
 * @returns {{ name: string, geometry: THREE.BufferGeometry,
 *   material: { color: number[], metalness: number, roughness: number } }[]}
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

  for (const { name, geometry, material } of buildDaggerParts()) {
    const attribute = (key) =>
      doc.createAccessor(`${name}-${key}`).setType('VEC3').setBuffer(buffer)
        .setArray(new Float32Array(geometry.getAttribute(key).array));

    const primitive = doc.createPrimitive()
      .setAttribute('POSITION', attribute('position'))
      .setAttribute('NORMAL', attribute('normal'))
      .setAttribute('COLOR_0', geometry.hasAttribute('color') ? attribute('color') : null)
      .setMaterial(
        doc.createMaterial(name)
          .setBaseColorFactor([...material.color, 1])
          .setMetallicFactor(material.metalness)
          .setRoughnessFactor(material.roughness),
      );
    if (geometry.index) {
      primitive.setIndices(
        doc.createAccessor(`${name}-index`).setType('SCALAR').setBuffer(buffer)
          .setArray(new Uint32Array(geometry.index.array)),
      );
    }
    root.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)));
  }

  await mkdir(dirname(outputPath), { recursive: true });
  await new NodeIO().write(outputPath, doc);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/dagger.glb');
  await writeDagger(output);
  const { size } = await stat(output);
  console.log(`models/dagger.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
