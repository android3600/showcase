import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { batAt, buildBatParts, STATIONS, X } from '../scripts/make-baseball-bat.mjs';
import { BOLTS as XMOD2_BOLTS } from '../scripts/make-baseball-bat-xmod2.mjs';
import { BOLTS as GOLD_BOLTS } from '../scripts/make-gold-plated-bat.mjs';
import { buildKanaboParts, FLAT, X as kanaboX } from '../scripts/make-kanabo.mjs';

const boxOf = ({ geometry }) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
const wholeOf = (parts) => parts.reduce((box, part) => box.union(boxOf(part)), new THREE.Box3());
const radiusAt = (px) => STATIONS.find((station) => station.px >= px).r;

/** from 에서 -from 쪽을 볼 때 처음 닿는 자리의 축까지 거리 (화소) */
function reach({ geometry }, x, direction) {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, 0, 0).addScaledVector(direction, 2), direction.clone().negate());
  return (2 - ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()))[0].distance) * 100;
}

const FRONT = new THREE.Vector3(0, 0, 1);
const builds = {
  '야구 방망이': buildBatParts(),
  XMOD2: buildBatParts({ bolts: XMOD2_BOLTS }),
  '금도금': buildBatParts({ bolts: GOLD_BOLTS }),
  '카나보': buildKanaboParts(),
};

describe('방망이', () => {
  it('그림에서 잰 길이와 굵기에 맞는다', () => {
    const box = wholeOf(builds['야구 방망이']);
    expect(box.min.x).toBeCloseTo(X(32), 1);
    expect(box.max.x).toBeCloseTo(X(351.8), 2);
    expect(radiusAt(100)).toBeCloseTo(5.6, 0);
    expect(radiusAt(320)).toBeCloseTo(11.3, 0);
    expect(box.max.y).toBeCloseTo(0.113, 2);
  });

  it('질감 자리와 몸통 자리가 같다', () => {
    for (const { px, r, u } of STATIONS.filter((_, i) => i % 10 === 5)) {
      expect(batAt(u).px).toBeCloseTo(px, 3);
      expect(batAt(u).r).toBeCloseTo(r, 3);
    }
  });

  it('볼트는 모두 굵은 쪽에 박혀 겉으로 나온다', () => {
    for (const [name, bolts] of [['XMOD2', XMOD2_BOLTS], ['금도금', GOLD_BOLTS]]) {
      const box = boxOf(builds[name].find((part) => part.name === 'bolts'));
      expect(box.min.x).toBeGreaterThan(X(265));
      expect(box.max.x).toBeLessThan(X(353));
      for (const { px } of bolts) expect(radiusAt(px)).toBeGreaterThan(11);
      for (const side of [box.max.y, -box.min.y, box.max.z, -box.min.z]) expect(side).toBeGreaterThan(0.15);
    }
  });

  it('카나보는 팔각이고 못이 면마다 여섯 개씩 나온다', () => {
    const [head, studs] = ['head', 'studs'].map((name) => builds['카나보'].find((part) => part.name === name));
    for (let face = 0; face < 8; face += 1) {
      const out = FRONT.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), (-face * Math.PI) / 4);
      expect(reach(head, kanaboX(300), out)).toBeCloseTo(FLAT, 1);
      for (let row = 0; row < 6; row += 1) expect(reach(studs, kanaboX((face % 2 ? 204.4 : 217) + 25.7 * row), out)).toBeCloseTo(FLAT + 3.1, 1);
    }
    expect(wholeOf(builds['카나보']).min.x).toBeCloseTo(kanaboX(40), 1);
  });

  it('값이 정상이고 면이 바깥을 향하며 면 수가 지나치게 많지 않다', () => {
    for (const parts of Object.values(builds)) {
      let triangles = 0;
      for (const { geometry } of parts) {
        for (const key of ['position', 'normal', 'uv']) expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
        triangles += geometry.getAttribute('position').count / 3;
      }
      expect(triangles).toBeLessThan(100000);
    }
    expect(reach(builds['야구 방망이'][0], X(300), FRONT)).toBeCloseTo(radiusAt(300), 0);
  });
});
