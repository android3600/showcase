import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildBuryaParts } from '../scripts/make-burya.mjs';
import { buildHammerParts } from '../scripts/make-comrades-hammer.mjs';
import { buildCoronationParts } from '../scripts/make-coronation.mjs';
import { buildLaikaParts } from '../scripts/make-laika.mjs';

const boxOf = (geometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const wholeOf = (parts) => parts.reduce((whole, { geometry }) => whole.union(boxOf(geometry)), new THREE.Box3());

// 모델 만들기가 느린 컴퓨터에서는 테스트 제한 시간을 넘기므로 미리 한 번씩만 만든다
const burya = buildBuryaParts();
const coronation = buildCoronationParts();
const variant = buildBuryaParts({ cover: null, frame: 'gold' });

describe.each([
  ['RT-46 부르야', burya], ['동무의 망치', buildHammerParts()], ['라이카', buildLaikaParts()], ['코로네이션', coronation],
])('%s', (_, parts) => {
  const part = (name) => parts.find((item) => item.name === name);

  it('총열이 앞으로, 손잡이가 아래로 향하고 좌우가 대칭이다', () => {
    const whole = wholeOf(parts);
    const size = whole.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(size.y * 1.5);
    expect(whole.max.z).toBeCloseTo(-whole.min.z, 2);
    expect(boxOf(part('grip').geometry).max.x).toBeLessThan(whole.getCenter(new THREE.Vector3()).x);
    expect(boxOf(part('muzzle').geometry).max.x).toBeCloseTo(whole.max.x, 3);
  });

  it('실린더가 뒤판과 덮개보다 넓다', () => {
    expect(boxOf(part('drum').geometry).max.z).toBeGreaterThan(boxOf(part('shell').geometry).max.z);
    expect(boxOf(part('drum').geometry).max.z).toBeGreaterThan(boxOf(part('frame').geometry).max.z);
  });

  it('방아쇠울은 옆으로 뚫려 있다', () => {
    const ray = new THREE.Raycaster(new THREE.Vector3((1250 - 1950) / 900, (950 - 1300) / 900, 2), new THREE.Vector3(0, 0, -1));
    const hits = parts.flatMap(({ geometry }) => ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))));
    expect(hits).toHaveLength(0);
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

describe('부르야 변형', () => {
  it('코로네이션은 부르야보다 총열만 앞으로 길고 뒤쪽은 같다', () => {
    const [short, long] = [wholeOf(burya), wholeOf(coronation)];
    expect(long.max.x - short.max.x).toBeCloseTo(1008 / 900, 3);
    expect(long.min.x).toBeCloseTo(short.min.x, 3);
  });

  it('윗판을 뺄 수 있고 표면 이름만 바꿔 만들 수 있다', () => {
    expect(variant.some(({ name }) => name === 'cover')).toBe(false);
    expect(variant.find(({ name }) => name === 'guard').material.surface).toBe('gold');
  });
});
