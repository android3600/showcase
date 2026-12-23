import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { DECALS as MARIA_DECALS } from '../scripts/bloody-maria-textures.mjs';
import { buildBloodyMariaParts } from '../scripts/make-bloody-maria.mjs';
import { buildTacticianParts, X, Y } from '../scripts/make-tactician.mjs';
import { DECALS } from '../scripts/tactician-textures.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const wholeOf = (parts) => parts.reduce((box, { geometry }) => box.union(boxOf(geometry)), new THREE.Box3());
const tactician = buildTacticianParts();
const maria = buildBloodyMariaParts();

/** 옆에서 곧게 들여다봤을 때 닿는 부품 이름 */
function lookThrough(parts, px, py) {
  const ray = new THREE.Raycaster(new THREE.Vector3(X(px), Y(py), 2), new THREE.Vector3(0, 0, -1));
  return parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).map(() => name));
}

describe.each([['M2038 택티션', tactician, DECALS], ['블러디 마리아', maria, MARIA_DECALS]])('%s', (_, parts, sheet) => {
  it('좌우가 대칭이고 옆으로 길다', () => {
    const whole = wholeOf(parts);
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 3.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 3);
  });

  it.each([['방아쇠 앞', 83, 98], ['총열과 앞마개 사이', 338, 75]])('%s: 옆으로 뚫려 있다', (_name, px, py) => {
    expect(lookThrough(parts, px, py)).toEqual([]);
  });

  it('그림이 모음 안의 자리를 쓴다', () => {
    for (const [name, [left, top, width, height]] of Object.entries(sheet).filter(([key]) => key !== 'size')) {
      expect(left + width, name).toBeLessThanOrEqual(sheet.size);
      expect(top + height, name).toBeLessThanOrEqual(sheet.size);
    }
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

describe('택티션의 윗면', () => {
  it('면이 바깥을 향한다', () => {
    const vault = tactician.find(({ name }) => name === 'vault').geometry;
    const [p, n] = [vault.getAttribute('position'), vault.getAttribute('normal')];
    for (let i = 0; i < p.count; i += 1) if (p.getY(i) > Y(64)) expect(n.getY(i)).toBeGreaterThan(-0.01);
  });
});

describe('블러디 마리아', () => {
  it('택티션 뒤에 개머리가 붙고 총구 자리는 같다', () => {
    expect(wholeOf(maria).min.x).toBeLessThan(wholeOf(tactician).min.x - 1);
    expect(wholeOf(maria).max.x).toBeCloseTo(wholeOf(tactician).max.x, 3);
  });
});
