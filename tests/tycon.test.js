import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildTyconParts } from '../scripts/make-tycon.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('타이콘', () => {
  const parts = buildTyconParts();
  const part = (name) => parts.find((item) => item.name === name);

  it('총열이 앞으로, 손잡이가 아래로 향하고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.5);
    expect(size.y).toBeGreaterThan(size.z * 2.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('grip').geometry).max.x).toBeLessThan(whole.getCenter(new THREE.Vector3()).x);
    expect(boxOf(part('bases').geometry).min.y).toBeCloseTo(whole.min.y, 3);
  });

  /** 옆에서 그림의 화소 자리를 곧게 꿰뚫어 봤을 때 닿는 면 */
  const hitsAt = (px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3((px - 755) / 276, (390 - py) / 276, 2), new THREE.Vector3(0, 0, -1));
    return parts.flatMap(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))));
  };

  it('방아쇠울은 손가락이 들어가게 옆으로 뚫려 있다', () => {
    expect(hitsAt(655, 330)).toHaveLength(0);
  });

  it('뒷손잡이와 앞손잡이 사이가 뚫려 있다', () => {
    expect(hitsAt(560, 480)).toHaveLength(0);
  });

  it('변형 모델은 표면 이름만 바꿔 만들 수 있다', () => {
    const variant = buildTyconParts({ frame: 'gold', cover: 'wood' });
    const surfaceOf = (name) => variant.find((item) => item.name === name).material.surface;
    expect(['frame', 'grip', 'cover'].map(surfaceOf)).toEqual(['gold', 'gold', 'wood']);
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
