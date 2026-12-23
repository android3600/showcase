import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildAlabaiParts } from '../scripts/make-alabai.mjs';
import { buildPozharParts, X, Y } from '../scripts/make-pozhar.mjs';
import { buildPozharXmod2Parts } from '../scripts/make-pozhar-xmod2.mjs';
import { DECALS } from '../scripts/pozhar-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const pozhar = buildPozharParts();
const alabai = buildAlabaiParts();
const xmod2 = buildPozharXmod2Parts();
const names = (parts) => parts.map(({ name }) => name);
const surfaceOf = (parts, name) => parts.find((part) => part.name === name).material.surface;

/** 옆에서 곧게 들여다봤을 때 닿는 부품 이름 */
function lookThrough(parts, px, py) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
  return parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
}

describe.each([['포자르', pozhar], ['알라바이', alabai], ['포자르 X-MOD2', xmod2]])('%s', (_, parts) => {
  it('손잡이가 뒤로, 총구가 앞으로 뻗고 좌우가 대칭이다', () => {
    const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(parts.find(({ name }) => name === 'grip').geometry).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(parts.find(({ name }) => name === 'magazine').geometry).min.y).toBeLessThan(Y(174));
  });

  it('방아쇠 앞뒤가 옆으로 뚫려 있다', () => {
    expect(lookThrough(parts, 118, 95)).toEqual([]);
    expect(lookThrough(parts, 102, 94)).toEqual([]);
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});

describe('포자르 계열', () => {
  it('포자르의 운반 손잡이 아래로 손이 들어간다', () => {
    expect(lookThrough(pozhar, 262, 36)).toEqual([]);
  });

  it('알라바이는 운반 손잡이와 짧은 앞손잡이 대신 조준 장치와 긴 앞덮개를 단다', () => {
    for (const name of ['carry', 'pump']) expect(names(alabai)).not.toContain(name);
    for (const name of ['sight', 'fore', 'coils']) expect(names(alabai)).toContain(name);
    for (const name of ['body', 'collar', 'shroud', 'muzzle']) expect(surfaceOf(alabai, name), name).toBe('orange');
  });

  it('X-MOD2 는 포자르와 모양이 같고 핀 색만 다르다', () => {
    expect(names(xmod2)).toEqual(names(pozhar));
    const changed = names(xmod2).filter((name) => surfaceOf(xmod2, name) !== surfaceOf(pozhar, name));
    expect(changed).toEqual(['handle', 'pins', 'carry-screws']);
  });

  it('각인이 그림 안의 자리를 쓴다', () => {
    for (const [name, [left, top, width, height]] of Object.entries(DECALS).filter(([key]) => key !== 'size')) {
      expect(left + width, name).toBeLessThanOrEqual(DECALS.size);
      expect(top + height, name).toBeLessThanOrEqual(DECALS.size);
    }
  });
});
