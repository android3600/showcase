import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildCrimeStopperTextures } from '../scripts/crime-stopper-textures.mjs';
import { buildKappaTextures } from '../scripts/kappa-textures.mjs';
import { buildKappaXmod2Textures } from '../scripts/kappa-xmod2-textures.mjs';
import { buildCrimeStopperParts } from '../scripts/make-crime-stopper.mjs';
import { buildKappaParts } from '../scripts/make-kappa.mjs';
import { buildKappaXmod2Parts } from '../scripts/make-kappa-xmod2.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const MODELS = [
  ['쓰나미 카파', buildKappaParts, buildKappaTextures],
  ['카파 X-MOD2', buildKappaXmod2Parts, buildKappaXmod2Textures],
  ['크라임 스토퍼', buildCrimeStopperParts, buildCrimeStopperTextures],
];

describe.each(MODELS)('%s', (_, build, buildTextures) => {
  const parts = build();
  const part = (name) => parts.find((item) => item.name === name);

  it('총열이 앞으로, 손잡이가 아래로 향하고 좌우가 대칭이다', () => {
    const whole = new THREE.Box3();
    for (const { geometry } of parts) whole.union(boxOf(geometry));
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y);
    expect(size.y).toBeGreaterThan(size.z * 2.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('grip').geometry).max.x).toBeLessThan(whole.getCenter(new THREE.Vector3()).x);
  });

  it('방아쇠울은 손가락이 들어가게 옆으로 뚫려 있다', () => {
    const ray = new THREE.Raycaster(new THREE.Vector3((1850 - 1950) / 900, (850 - 1000) / 900, 2), new THREE.Vector3(0, 0, -1));
    const hits = parts.flatMap(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))));
    expect(hits).toHaveLength(0);
  });

  it('부품마다 칠할 질감이 있고, 등판은 스스로 빛난다', async () => {
    const surfaces = new Set(parts.map((item) => item.material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    const textures = await buildTextures();
    expect(Object.keys(textures)).toEqual(expect.arrayContaining([...surfaces]));
    expect(textures.light.glow).toBeInstanceOf(Buffer);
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

it('변형 모델은 표면 이름만 바꿔 만들 수 있다', () => {
  const variant = buildKappaParts({ body: 'gold', grip: 'wood', badge: 'red' });
  const surfaceOf = (name) => variant.find((item) => item.name === name).material.surface;
  expect(['frame', 'housing', 'grip', 'cap', 'badge'].map(surfaceOf)).toEqual(['gold', 'gold', 'wood', 'wood', 'red']);
});
