import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildDyingNightParts } from '../scripts/make-dying-night.mjs';

const parts = buildDyingNightParts();
const find = (name) => parts.find((p) => p.name === name);

describe('buildDyingNightParts', () => {
  it('렉싱턴 몸체에 칼과 경고 띠가 붙고 값이 정상이다', () => {
    const names = parts.map((p) => p.name);
    expect(names).toEqual(expect.arrayContaining(['frame', 'slide', 'grip', 'barrel', 'blade', 'edge', 'wrap']));
    expect(names).not.toContain('nose');
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) {
        expect([...geometry.getAttribute(key).array].every(Number.isFinite)).toBe(true);
      }
    }
  });

  it('방아쇠와 탄창 받침이 형광 연두색이다', () => {
    expect(find('trigger').material.surface).toBe('lime');
    expect(find('magazine').material.surface).toBe('lime');
  });

  it('칼이 총구보다 앞으로 나와 있다', () => {
    const front = (name) => new THREE.Box3().setFromBufferAttribute(find(name).geometry.getAttribute('position')).max.x;
    expect(front('edge')).toBeGreaterThan(front('barrel') + 0.3);
  });

  it('칼날의 비스듬한 면이 양쪽 모두 바깥을 본다', () => {
    const { position } = find('edge').geometry.attributes;
    const face = new THREE.Triangle();
    for (let i = 0; i < position.count; i += 3) {
      face.setFromAttributeAndIndices(position, i, i + 1, i + 2);
      expect(face.getNormal(new THREE.Vector3()).z * position.getZ(i)).toBeGreaterThan(0);
    }
  });

  it('웹에서 쓰기에 면 수가 지나치게 많지 않다', () => {
    const triangles = parts.reduce((sum, p) => sum + p.geometry.getAttribute('position').count / 3, 0);
    expect(triangles).toBeLessThan(100000);
  });
});
