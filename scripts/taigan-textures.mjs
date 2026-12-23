// 타이간의 표면 질감: 주황 칠, 모서리가 벗겨진 바닥판. 나머지는 메텔과 같은 질감을 쓴다
import { chippedRod, decals, sandRubber, satinSteel } from './metel-textures.mjs';
import { matte } from './nue-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 매끈하게 뿌린 주황 칠. wear 가 클수록 검은 바탕이 많이 드러난다 */
export async function orangePaint(wear) {
  const size = 1024;
  const scratch = await scuffs(size, 50, 131);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 4, v * 4, 4, 4, 4);
    const orange = noise(u * 160, v * 160, 160, 160); // 칠 표면의 잔 요철
    const chip = smooth(layered(u * 18 + 5, v * 18, 5, 18, 18), 0.83 - wear, 0.86 - wear);
    const s = scratch(x, y);
    const paint = [0.34, 0.084, 0.032].map((c) => c * (0.84 + 0.32 * cloud) + 0.1 * s);
    return {
      color: paint.map((c, i) => mix(c, [0.035, 0.03, 0.03][i], chip)),
      ao: 1,
      roughness: clamp(mix(0.36 + 0.14 * (cloud - 0.5), 0.55, chip)),
      metalness: mix(0.25, 0.6, chip),
      height: 0.1 * orange - 0.3 * s - 0.8 * chip,
    };
  });
}

export async function buildTaiganTextures() {
  const [rubber, paint, worn, top, steel, dark, rod, bezel, decal] = await Promise.all([
    sandRubber([0.038, 0.046, 0.045]), orangePaint(0), orangePaint(0.2), matte([0.13, 0.14, 0.145], 0.7, 132),
    plainMetal([0.42, 0.44, 0.44], 0.3, 123), plainMetal([0.036, 0.038, 0.042], 0.4, 124), chippedRod(), satinSteel([0.24, 0.25, 0.26]), decals('#e0a88c'),
  ]);
  return { rubber, paint, worn, top, steel, dark, rod, bezel, decal };
}
