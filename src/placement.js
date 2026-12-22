// 모델 배치: 크기와 원점이 제각각인 모델을 같은 구도로 보이게 맞춘다
import * as THREE from 'three';

/** 배치 후 모델의 가장 긴 변 길이 */
export const TARGET_SIZE = 2;

const DEG = Math.PI / 180;

/**
 * @param {THREE.Object3D} object 불러온 모델
 * @param {{ rotation: [number, number, number], float: number }} entry
 * @returns {THREE.Group} 원점 기준으로 정렬된 모델을 담은 그룹
 */
export function placeModel(object, entry) {
  // 1) 정면 보정 회전 (도 단위)
  const pivot = new THREE.Group();
  pivot.rotation.set(entry.rotation[0] * DEG, entry.rotation[1] * DEG, entry.rotation[2] * DEG);
  pivot.add(object);

  const group = new THREE.Group();
  group.add(pivot);
  group.updateMatrixWorld(true);

  // 2) 회전이 반영된 상태에서 크기를 잰다
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const longest = Math.max(size.x, size.y, size.z);
  if (box.isEmpty() || !Number.isFinite(longest) || longest <= 0) {
    throw new Error('빈 모델');
  }

  // 3) 크기 정규화, 좌우/앞뒤 중심 맞춤, 바닥(또는 띄운 높이)에 올리기
  const scale = TARGET_SIZE / longest;
  const center = box.getCenter(new THREE.Vector3());
  pivot.scale.setScalar(scale);
  pivot.position.set(-center.x * scale, -box.min.y * scale + entry.float, -center.z * scale);
  group.updateMatrixWorld(true);

  return group;
}
