// 틈새 그림자(AO) 굽기: 모델을 작은 칸으로 채운 뒤 점마다 주변이 얼마나 막혔는지 센다
import * as THREE from 'three';

const RAYS = 40;

/** 반구에 고르게 퍼진 방향. 법선 쪽이 더 촘촘하다 */
const DIRECTIONS = Array.from({ length: RAYS }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / RAYS);
  const angle = i * Math.PI * (3 - Math.sqrt(5));
  return new THREE.Vector3(r * Math.cos(angle), r * Math.sin(angle), Math.sqrt(1 - r * r));
});

/**
 * @param {THREE.BufferGeometry[]} geometries 삼각형이 풀려 있는(index 없는) 지오메트리들
 * @param {{ cell: number, distance: number, strength: number }} options
 * @returns {Float32Array[]} 지오메트리마다 정점의 밝기 (0~1)
 */
export function bakeOcclusion(geometries, { cell, distance, strength }) {
  const filled = new Set();
  const key = (x, y, z) =>
    (Math.floor(x / cell) + 512) * 1048576 + (Math.floor(y / cell) + 512) * 1024 + Math.floor(z / cell) + 512;

  const [a, b, c, p] = Array.from({ length: 4 }, () => new THREE.Vector3());
  for (const geometry of geometries) {
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i += 3) {
      a.fromBufferAttribute(position, i);
      b.fromBufferAttribute(position, i + 1);
      c.fromBufferAttribute(position, i + 2);
      const longest = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
      const steps = Math.max(1, Math.ceil((longest / cell) * 1.5));
      for (let u = 0; u <= steps; u += 1) {
        for (let v = 0; v <= steps - u; v += 1) {
          const w = steps - u - v;
          p.set(0, 0, 0).addScaledVector(a, u / steps).addScaledVector(b, v / steps).addScaledVector(c, w / steps);
          filled.add(key(p.x, p.y, p.z));
        }
      }
    }
  }

  const normal = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 0, 1);
  return geometries.map((geometry) => {
    const position = geometry.getAttribute('position');
    const normals = geometry.getAttribute('normal');
    const seen = new Map();
    return Float32Array.from({ length: position.count }, (_, i) => {
      p.fromBufferAttribute(position, i);
      normal.fromBufferAttribute(normals, i).normalize();
      const id = [...p.toArray(), ...normal.toArray()].map((v) => v.toFixed(3)).join();
      if (seen.has(id)) return seen.get(id);
      turn.setFromUnitVectors(up, normal);
      let blocked = 0;
      for (const ray of DIRECTIONS) {
        direction.copy(ray).applyQuaternion(turn);
        // 자기 면에 걸리지 않게 조금 띄워서 출발한다
        for (let d = cell * 1.2; d < distance; d += cell * 0.8) {
          const lift = cell * 1.6;
          if (filled.has(key(
            p.x + normal.x * lift + direction.x * d,
            p.y + normal.y * lift + direction.y * d,
            p.z + normal.z * lift + direction.z * d,
          ))) {
            blocked += 1 - d / distance;
            break;
          }
        }
      }
      const value = Math.max(0.15, 1 - (strength * blocked) / RAYS);
      seen.set(id, value);
      return value;
    });
  });
}
