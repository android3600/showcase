import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildCylinder, buildOvertureParts } from '../scripts/make-overture.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('말로리안 오버추어', () => {
  const parts = buildOvertureParts();
  const find = (name) => parts.find((part) => part.name === name).geometry;

  it('총열이 앞으로, 손잡이가 아래로 향하고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.8);
    expect(size.y).toBeGreaterThan(size.z * 2.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 2);
    expect(boxOf(find('grip')).max.x).toBeLessThan(whole.getCenter(new THREE.Vector3()).x);
  });

  it('실린더가 몸체 옆으로 튀어나와 창으로 보인다', () => {
    expect(boxOf(find('cylinder')).max.z).toBeGreaterThan(boxOf(parts.find((part) => part.name === 'lower').geometry).max.z);
    const center = boxOf(find('cylinder')).getCenter(new THREE.Vector3());
    const ray = new THREE.Raycaster(new THREE.Vector3(center.x, center.y + 0.1, 2), new THREE.Vector3(0, 0, -1));
    const hits = parts.flatMap(({ name, geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry)).map(({ distance }) => ({ name, distance })));
    expect(hits.sort((a, b) => a.distance - b.distance)[0].name).toBe('cylinder');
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

describe('buildCylinder', () => {
  it('약실 수만큼 옆면에 홈이 파인다', () => {
    const mesh = new THREE.Mesh(buildCylinder({ left: 800, right: 1010, y: 560, radius: 0.2, chambers: 6 }));
    const depthAt = (angle) => {
      const out = new THREE.Vector3(0, Math.sin(angle), Math.cos(angle));
      const from = out.clone().multiplyScalar(1).setX((960 - 1150) / 542);
      return 1 - new THREE.Raycaster(from, out.negate()).intersectObject(mesh)[0].distance;
    };
    for (let i = 0; i < 6; i += 1) {
      const angle = (i * Math.PI) / 3 + 0.001;
      expect(depthAt(angle)).toBeLessThan(0.17);
      expect(depthAt(angle + Math.PI / 6)).toBeGreaterThan(0.195);
    }
  });
});
