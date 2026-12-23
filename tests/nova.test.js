import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildDoomDoomParts } from '../scripts/make-doom-doom.mjs';
import { buildNovaParts } from '../scripts/make-nova.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe.each([['DR5 노바', buildNovaParts], ['둠 둠', buildDoomDoomParts]])('%s', (_, build) => {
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

  it('실린더가 몸체보다 넓게 나와 있다', () => {
    expect(boxOf(part('drum').geometry).max.z).toBeGreaterThan(boxOf(part('frame').geometry).max.z * 0.95);
    expect(boxOf(part('drum').geometry).max.z).toBeGreaterThan(boxOf(part('panel').geometry).max.z * 2);
  });

  /** 옆에서 그림의 화소 자리를 곧게 꿰뚫어 봤을 때 닿는 면 */
  const hitsAt = (px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3((px - 1100) / 620, (550 - py) / 620, 2), new THREE.Vector3(0, 0, -1));
    return parts.flatMap(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))));
  };

  it.each([['방아쇠울', 840, 500], ['덮개의 첫째 틈', 1520, 221], ['둘째 틈', 1760, 221], ['셋째 틈', 2000, 221]])('%s은 옆으로 뚫려 있다', (_name, px, py) => {
    expect(hitsAt(px, py)).toHaveLength(0);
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

describe('노바 변형', () => {
  it('표면 이름만 바꿔 만들 수 있다', () => {
    const variant = buildNovaParts({ frame: 'gold', grip: 'wood' });
    const surfaceOf = (name) => variant.find((item) => item.name === name).material.surface;
    expect(['frame', 'panel', 'shroud', 'grip'].map(surfaceOf)).toEqual(['gold', 'gold', 'gold', 'wood']);
  });
});
