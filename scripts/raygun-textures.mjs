// AR 레이건 슈프림 9000의 표면 질감: 장난감처럼 색을 나눠 칠한 플라스틱 세 가지
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

/** 칠한 플라스틱. 모서리와 긁힌 자리에 밝은 바탕이 비치고, 군데군데 손때가 묻어 있다. grain 은 우툴두툴한 정도 */
async function toyPlastic(color, seed, { grain = 0.08, roughness = 0.4 } = {}) {
  const size = 512;
  const scratch = await scuffs(size, 14, seed);
  return bake(size, size, 1.1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const fine = noise(u * 256, v * 256, 256, 256);
    const grime = smooth(layered(u * 7 + 3, v * 7 + 1, 4, 7, 7), 0.6, 0.95);
    const s = scratch(x, y);
    const tone = (1 + 0.14 * (cloud - 0.5)) * (1 - 0.15 * grime);
    return {
      color: color.map((c) => mix(c * tone, mix(c, 0.75, 0.4), s * 0.4)),
      ao: 1,
      roughness: clamp(roughness + 0.14 * (cloud - 0.5) + 0.18 * grime + 0.15 * s),
      metalness: 0,
      height: grain * fine - 0.6 * s,
    };
  });
}

export async function buildRaygunTextures() {
  const [body, orange, pink] = await Promise.all([
    toyPlastic([0.055, 0.26, 0.285], 41), toyPlastic([0.66, 0.22, 0.025], 42),
    toyPlastic([0.58, 0.1, 0.11], 43, { grain: 0.25, roughness: 0.5 }),
  ]);
  return { body, orange, pink };
}
