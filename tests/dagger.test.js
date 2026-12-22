import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildDaggerParts } from '../scripts/make-dagger.mjs';

const parts = buildDaggerParts();
const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const partBox = (name) => boxOf(parts.find((p) => p.name === name).geometry);
const total = parts.reduce((box, p) => box.union(boxOf(p.geometry)), new THREE.Box3());

describe('buildDaggerParts', () => {
  it('필요한 부품이 모두 있다', () => {
    expect(parts.map((p) => p.name)).toEqual(
      expect.arrayContaining(['blade', 'guard', 'grip', 'pommel']),
    );
  });

  it('날 끝이 가장 아래, 폼멜이 가장 위에 있다', () => {
    expect(partBox('blade').min.y).toBeCloseTo(total.min.y);
    expect(partBox('pommel').max.y).toBeCloseTo(total.max.y);
  });

  it('길이와 폭의 비율이 단검답다', () => {
    const size = total.getSize(new THREE.Vector3());
    expect(size.y / size.x).toBeGreaterThan(3);
    expect(size.y / size.x).toBeLessThan(5);
  });

  it('모든 부품에 법선이 있고 좌표가 정상이다', () => {
    for (const { geometry } of parts) {
      expect(geometry.getAttribute('normal')).toBeDefined();
      expect([...geometry.getAttribute('position').array].every(Number.isFinite)).toBe(true);
      expect([...geometry.getAttribute('normal').array].every(Number.isFinite)).toBe(true);
    }
  });

  it('칼날의 앞면과 법선이 모두 바깥을 향한다', () => {
    const { geometry } = parts.find((p) => p.name === 'blade');
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const index = geometry.index.array;
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const triangle = new THREE.Triangle(a, b, c);
    const face = new THREE.Vector3();
    const center = new THREE.Vector3();
    let wrong = 0;
    for (let i = 0; i < index.length; i += 3) {
      a.fromBufferAttribute(position, index[i]);
      b.fromBufferAttribute(position, index[i + 1]);
      c.fromBufferAttribute(position, index[i + 2]);
      triangle.getNormal(face);
      triangle.getMidpoint(center);
      const outward = center.x * face.x + center.z * face.z;
      const shading = face.dot(new THREE.Vector3().fromBufferAttribute(normal, index[i]));
      if (outward <= 0 || shading <= 0) wrong += 1;
    }
    expect(wrong).toBe(0);
  });
});
