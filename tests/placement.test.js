import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { placeModel, TARGET_SIZE } from '../src/placement.js';

const entry = (over = {}) => ({ rotation: [0, 0, 0], float: 0, ...over });
const box = (w, h, d, offset = [0, 0, 0]) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial());
  mesh.position.set(...offset);
  return mesh;
};
const bounds = (obj) => {
  obj.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj);
  return { b, size: b.getSize(new THREE.Vector3()), center: b.getCenter(new THREE.Vector3()) };
};

describe('placeModel', () => {
  it('가장 긴 변을 TARGET_SIZE 로 맞추고 바닥에 세우며 중심을 맞춘다', () => {
    const group = placeModel(box(1, 4, 1, [5, 7, -3]), entry());
    const { b, size, center } = bounds(group);
    expect(TARGET_SIZE).toBe(2);
    expect(size.y).toBeCloseTo(2);
    expect(size.x).toBeCloseTo(0.5);
    expect(b.min.y).toBeCloseTo(0);
    expect(center.x).toBeCloseTo(0);
    expect(center.z).toBeCloseTo(0);
  });

  it('float 만큼 바닥에서 띄운다', () => {
    const { b } = bounds(placeModel(box(1, 4, 1), entry({ float: 0.25 })));
    expect(b.min.y).toBeCloseTo(0.25);
  });

  it('rotation 은 도 단위로 적용된다', () => {
    const { size } = bounds(placeModel(box(1, 4, 1), entry({ rotation: [0, 0, 90] })));
    expect(size.x).toBeCloseTo(2);
    expect(size.y).toBeCloseTo(0.5);
  });

  it('빈 모델은 예외', () => {
    expect(() => placeModel(new THREE.Group(), entry())).toThrow('빈 모델');
  });

  it('크기가 0 인 모델은 예외', () => {
    expect(() => placeModel(box(0, 0, 0), entry())).toThrow('빈 모델');
  });
});
