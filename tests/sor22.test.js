import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildSor22Parts, facets, SCALE, slopeAt } from '../scripts/make-sor22.mjs';
import { buildSor22Textures } from '../scripts/sor22-textures.mjs';

const SLOW = 60000; // 모델 만들기가 느린 배포 서버에서도 제한 시간을 넘기지 않게 한다
const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe('SOR-22', () => {
  const parts = buildSor22Parts();
  const part = (name) => parts.find((item) => item.name === name);

  /** 그림의 화소 위치를 옆에서 곧게 꿰뚫었을 때 닿는 부품들. 가까운 것부터 적는다 */
  const pierce = (px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3((px - 200) / SCALE, (97 - py) / SCALE, 2), new THREE.Vector3(0, 0, -1));
    return parts.map(({ name, geometry }) => ({ name, hit: ray.intersectObject(new THREE.Mesh(geometry))[0] }))
      .filter(({ hit }) => hit).sort((a, b) => a.hit.distance - b.hit.distance).map(({ name }) => name);
  };

  it('어깨받침이 뒤, 총구가 앞에 있고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('pad').geometry).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(part('brake').geometry).max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('손잡이 앞뒤, 운반 손잡이 아래, 가스관 위는 옆으로 뚫려 있다', () => {
    for (const [px, py] of [[118, 105], [148, 114], [200, 68], [312, 78.8], [58, 97]]) expect(pierce(px, py)).toEqual([]);
  });

  it('창 안에 탄이 보이고, 앞은 덮개와 옆면이 바깥을 향한다', () => {
    expect(pierce(202, 87.5)[0]).toBe('round');
    expect(pierce(190, 75)[0]).toBe('cover');
    expect(pierce(240, 85)[0]).toBe('receiver');
  });

  it('부품마다 칠할 질감이 있다', async () => {
    const surfaces = new Set(parts.map((item) => item.material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    expect(Object.keys(await buildSor22Textures())).toEqual(expect.arrayContaining([...surfaces]));
  }, SLOW);

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});

describe('facets', () => {
  it('비탈은 아래로 갈수록 넓어지고, 앞뒤 면이 모두 바깥을 향한다', () => {
    expect(slopeAt(84)).toBeGreaterThan(slopeAt(77));
    const body = facets([[0, 70, 0.05, 80, 0.1, 90, 0.1], [100, 70, 0.05, 84, 0.14, 90, 0.13]]);
    const meshes = [body.upper, body.lower].map((g) => new THREE.Mesh(g));
    const center = new THREE.Vector3(-1.5, 0.13, 0.001);
    for (const direction of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const from = new THREE.Vector3(...direction).multiplyScalar(-3).add(center);
      const [hit] = new THREE.Raycaster(from, new THREE.Vector3(...direction)).intersectObjects(meshes);
      expect(hit?.distance).toBeLessThan(3); // 뒷면은 걸리지 않으므로 가까운 쪽 면에 닿아야 한다
    }
  });
});
