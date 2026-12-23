import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildRaijuParts } from '../scripts/make-raiju.mjs';
import { buildSenkoParts, SCALE } from '../scripts/make-senko.mjs';
import { buildRaijuTextures } from '../scripts/raiju-textures.mjs';
import { buildSenkoTextures } from '../scripts/senko-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe.each([
  ['센코 LX', buildSenkoParts, buildSenkoTextures, 'fore'],
  ['라이쥬', buildRaijuParts, buildRaijuTextures, 'raiju-fore'],
])('%s', (_, build, buildTextures, fore) => {
  const parts = build();
  const part = (name) => parts.find((item) => item.name === name);

  /** 그림의 화소 위치를 옆에서 곧게 꿰뚫었을 때 닿는 부품들 */
  const pierce = (px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3((px - 192) / SCALE, (100 - py) / SCALE, 2), new THREE.Vector3(0, 0, -1));
    return parts.filter(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).length > 0).map(({ name }) => name);
  };

  it('손잡이가 뒤, 앞손잡이가 앞에 있고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.4);
    expect(size.y).toBeGreaterThan(size.z * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('rear').geometry).max.x).toBeLessThan(boxOf(part(fore).geometry).min.x);
    expect(boxOf(part('head').geometry).max.x).toBeCloseTo(whole.max.x, 2);
  });

  it('방아쇠 틀, 앞손잡이의 구멍, 두 손잡이 사이가 옆으로 뚫려 있다', () => {
    expect(pierce(200, 75)).toEqual([]);
    expect(pierce(280, 94)).toEqual([]);
    expect(pierce(190, 125)).toEqual([]);
    expect(pierce(240, 140)).toContain(fore);
    expect(pierce(184, 75)).toContain('trigger');
  });

  it('부품마다 칠할 질감이 있다', async () => {
    const surfaces = new Set(parts.map((item) => item.material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    expect(Object.keys(await buildTextures())).toEqual(expect.arrayContaining([...surfaces]));
  }, 60000);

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

describe('센코 LX 변형', () => {
  it('표면을 바꾸고 부품을 빼거나 덧붙일 수 있다', () => {
    const variant = buildSenkoParts({ rear: 'wood', body: 'gold', omit: ['cap'], extra: [['charm', 'gold', [new THREE.BoxGeometry(0.1, 0.1, 0.1)], 1]] });
    const surfaceOf = (name) => variant.find((item) => item.name === name)?.material.surface;
    expect(['rear', 'fore', 'body', 'rod', 'cap', 'charm'].map(surfaceOf)).toEqual(['wood', 'wood', 'gold', 'gold', undefined, 'gold']);
  });
});
