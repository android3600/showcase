import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildCarmenParts } from '../scripts/make-carmen.mjs';
import { buildUmbraXmod2Parts } from '../scripts/make-umbra-xmod2.mjs';
import { buildUmbraParts, SCALE } from '../scripts/make-umbra.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));

describe.each([
  ['다라 폴리테크닉 DA8 움브라', buildUmbraParts(), 'umbra', 269],
  ['움브라 X-MOD2', buildUmbraXmod2Parts(), 'umbra-xmod2', 282.6],
  ['카르멘', buildCarmenParts(), 'carmen', 282.6],
])('%s', (_, parts, id, guardEnd) => {
  const part = (name) => parts.find((item) => item.name === name);

  /** 그림의 화소 위치를 옆에서 곧게 꿰뚫었을 때 닿는 부품들 */
  const pierce = (px, py) => {
    const ray = new THREE.Raycaster(new THREE.Vector3((px - 192) / SCALE, (96 - py) / SCALE, 2), new THREE.Vector3(0, 0, -1));
    return parts.filter(({ geometry }) =>
      ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).length > 0).map(({ name }) => name);
  };

  it('개머리판이 뒤, 총구가 앞에 있고 좌우가 대칭이다', () => {
    const whole = parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 3);
    expect(size.y).toBeGreaterThan(size.z * 3);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
    expect(boxOf(part('stock').geometry).min.x).toBeCloseTo(whole.min.x, 3);
    expect(boxOf(part('barrel').geometry).max.x).toBeCloseTo(whole.max.x, 3);
    expect(boxOf(part('guard').geometry).max.x).toBeCloseTo((guardEnd - 192) / SCALE, 3);
  });

  it('개머리판 안쪽, 개머리판의 홈, 틀 앞쪽 구멍은 옆으로 뚫려 있다', () => {
    expect(pierce(95, 95)).toEqual([]);
    expect(pierce(39.6, 104)).toEqual([]);
    expect(pierce(300.8, 58.5)).toEqual([]);
    expect(pierce(173.2, 52)).toEqual([]);
    expect(pierce(156, 93)).toEqual(['trigger']);
  });

  it('올린 모델 파일에 부품마다 칠할 재질이 들어 있다', () => {
    const surfaces = [...new Set(parts.map((item) => item.material.surface))];
    // GLB 는 머리 12바이트, 첫 덩어리의 길이와 종류 8바이트, 그다음이 JSON 이다
    const file = readFileSync(new URL(`../models/${id}.glb`, import.meta.url));
    const { materials, nodes } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    expect(materials.map(({ name }) => name).sort()).toEqual(surfaces.sort());
    expect(nodes.map(({ name }) => name)).toEqual(expect.arrayContaining(parts.map(({ name }) => name)));
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) {
        expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      }
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});
