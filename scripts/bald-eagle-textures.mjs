// 대머리 독수리의 표면 질감: 모래색 손잡이와 올리브빛이 도는 강철. 나머지는 메텔과 같은 질감을 쓴다
import { chippedRod, decals, sandRubber, satinSteel } from './metel-textures.mjs';
import { matte } from './nue-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

export async function buildBaldEagleTextures() {
  const [rubber, frame, cover, shroud, steel, dark, rod, decal] = await Promise.all([
    sandRubber([0.15, 0.163, 0.108]), matte([0.07, 0.075, 0.058], 0.7, 141), satinSteel([0.15, 0.157, 0.125]), satinSteel([0.42, 0.43, 0.41]),
    plainMetal([0.5, 0.51, 0.48], 0.26, 142), plainMetal([0.04, 0.042, 0.038], 0.36, 143), chippedRod(), decals('#a3a894'),
  ]);
  return { rubber, frame, cover, shroud, steel, dark, rod, decal };
}
