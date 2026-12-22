// GLB 불러오기와 메모리 해제
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/**
 * @param {string} url
 * @param {(ratio: number) => void} [onProgress] 0~1. 전체 크기를 모르면 불리지 않는다
 * @returns {Promise<import('three').Object3D>}
 */
export async function loadModel(url, onProgress) {
  const gltf = await loader.loadAsync(url, (event) => {
    if (event.lengthComputable && event.total > 0) onProgress?.(event.loaded / event.total);
  });
  return gltf.scene;
}

/** 지오메트리, 재질, 텍스처를 해제한다 */
export function disposeModel(object) {
  object.traverse((node) => {
    node.geometry?.dispose();
    node.skeleton?.dispose();
    for (const material of [node.material ?? []].flat()) {
      for (const [key, value] of Object.entries(material)) {
        // envMap 은 모든 모델이 함께 쓰는 환경맵이므로 남겨 둔다
        if (value?.isTexture && key !== 'envMap') {
          value.dispose();
          value.source?.data?.close?.();
        }
      }
      material.dispose();
    }
  });
}
