import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildBaldEagleParts } from '../scripts/make-bald-eagle.mjs';
import { buildMetelParts } from '../scripts/make-metel.mjs';
import { buildTaiganParts } from '../scripts/make-taigan.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe.each([['메텔', buildMetelParts], ['타이간', buildTaiganParts], ['대머리 독수리', buildBaldEagleParts]])('%s', (_, build) => {
  const parts = build();
  const part = (name) => parts.find((item) => item.name === name);

  it('총열이 앞으로, 손잡이가 아래로 향하고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 2);
    expect(boxOf(part('grip').geometry).max.x).toBeLessThan(whole.getCenter(new THREE.Vector3()).x);
    expect(boxOf(part('base').geometry).min.y).toBeCloseTo(whole.min.y, 3);
  });

  it('방아쇠울은 옆으로 뚫려 있다', () => {
    for (const [px, py] of [[890, 600], [1060, 600]]) {
      const ray = new THREE.Raycaster(new THREE.Vector3((px - 1200) / 540, (550 - py) / 540, 2), new THREE.Vector3(0, 0, -1));
      const hits = parts.flatMap(({ geometry }) =>
        ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))));
      expect(hits).toHaveLength(0);
    }
  });

  it('덮개와 앞머리의 면이 바깥을 향해 비어 보이지 않는다', () => {
    for (const px of [1200, 1400, 1950]) {
      const ray = new THREE.Raycaster(new THREE.Vector3((px - 1200) / 540, (550 - 250) / 540, 2), new THREE.Vector3(0, 0, -1));
      const [hit] = parts.flatMap(({ geometry }) => ray.intersectObject(new THREE.Mesh(geometry))).sort((a, b) => a.distance - b.distance);
      expect(hit.point.z).toBeGreaterThan(0.15); // 뒷면은 걸리지 않으므로 가까운 쪽 면에 닿아야 한다
    }
  });

  it('손잡이 고무에 벌어진 틈이 없다', () => {
    const p = part('grip').geometry.getAttribute('position');
    const at = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4)).join();
    const edges = new Map();
    for (let i = 0; i < p.count; i += 3) {
      for (const [a, b] of [[i, i + 1], [i + 1, i + 2], [i + 2, i]]) {
        const key = [at(a), at(b)].sort().join('|');
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    expect([...edges.values()].filter((count) => count % 2)).toHaveLength(0);
  });

  it('손잡이의 줄이 고무에서 뜨지 않는다', () => {
    const [ribs, grip] = [boxOf(part('ribs').geometry), boxOf(part('grip').geometry)];
    expect(ribs.max.z - grip.max.z).toBeLessThan(0.012);
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) {
        expect([...geometry.getAttribute(key).array].every(Number.isFinite)).toBe(true);
      }
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});

describe('메텔 변형', () => {
  it('표면 이름만 바꿔 만들 수 있다', () => {
    const variant = buildMetelParts({ frame: 'gold', dark: 'black' });
    const surfaceOf = (name) => variant.find((item) => item.name === name).material.surface;
    expect(['frame', 'guard', 'cap', 'base', 'lower'].map(surfaceOf)).toEqual(['gold', 'gold', 'gold', 'black', 'black']);
  });
});
