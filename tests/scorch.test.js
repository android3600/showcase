import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildScorchParts } from '../scripts/make-scorch.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('연소', () => {
  const parts = buildScorchParts();
  const part = (name) => parts.find((item) => item.name === name);

  it('총열이 앞으로, 손잡이가 아래로 향하고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.4);
    expect(size.y).toBeGreaterThan(size.z * 2.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    // 손잡이가 탄창보다 뒤에 있다
    expect(boxOf(part('grip').geometry).max.x).toBeLessThan(boxOf(part('well').geometry).getCenter(new THREE.Vector3()).x);
  });

  it('방아쇠울과 손잡이 앞은 옆으로 뚫려 있다', () => {
    for (const [px, py] of [[172, 86], [148, 130]]) {
      const ray = new THREE.Raycaster(new THREE.Vector3((px - 200) / 80, (98 - py) / 80, 2), new THREE.Vector3(0, 0, -1));
      const hits = parts.flatMap(({ geometry }) =>
        ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))));
      expect(hits).toHaveLength(0);
    }
  });

  it('그림과 불꽃 장식의 면이 양쪽 모두 바깥을 향한다', () => {
    for (const [name, px, py] of [['decals', 300, 80], ['decals', 180, 120], ['brass', 250, 86]]) {
      const mesh = new THREE.Mesh(part(name).geometry); // 뒷면은 걸리지 않는다
      for (const side of [1, -1]) {
        const ray = new THREE.Raycaster(new THREE.Vector3((px - 200) / 80, (98 - py) / 80, 2 * side), new THREE.Vector3(0, 0, -side));
        expect(ray.intersectObject(mesh)[0]?.point.z * side).toBeGreaterThan(0.15);
      }
    }
  });

  it('변형 모델은 표면 이름만 바꿔 만들 수 있다', () => {
    const variant = buildScorchParts({ housing: 'silver', grip: 'wood' });
    const surfaceOf = (name) => variant.find((item) => item.name === name).material.surface;
    expect(['housing', 'grip', 'cover'].map(surfaceOf)).toEqual(['silver', 'wood', 'cover']);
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
