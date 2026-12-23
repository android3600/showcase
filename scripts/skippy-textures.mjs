// 스키피의 표면 질감: 군데군데 벗겨진 노란 칠과 흰 칠. 나머지는 유키무라와 같다
import { bake, clamp, layered, mix, noise, smooth } from './texture-tools.mjs';
import { satin } from './tamayura-textures.mjs';
import { buildYukimuraTextures, decals, PAINT_TILE } from './yukimura-textures.mjs';

// 칠이 많이 벗겨진 자리 [화소 x, 화소 y, 가로 반지름, 세로 반지름]. 원본 그림에서 읽었다
const YELLOW_CHIPS = [
  [311, 40, 8, 13], [303, 22, 11, 5], [178, 26, 7, 2.6], [172, 31, 4, 3], [221, 38, 9, 3.4], [255, 43, 16, 1.8], [276, 40, 6, 3.4], [176, 41, 6, 2.6],
  [312, 60, 6, 6], [310, 72, 6, 6], [283, 73, 7, 3.4], [284, 67, 3, 2.4], [296, 46, 8, 2],
];
const WHITE_CHIPS = [
  [86, 69, 9, 3.6], [106, 70, 14, 2.2], [142, 87, 8, 5], [147, 94, 8, 7], [138, 98, 4, 4], [160, 109, 12, 3], [178, 113, 8, 4.4], [204, 74, 14, 2.6],
  [308, 82, 7, 3], [311, 91, 4, 5], [240, 80.4, 9, 1.4], [252, 114.6, 11, 2.2], [297, 109, 10, 4.6], [304, 113, 8, 4.4],
  [96, 151, 8, 3], [84, 158, 6, 2.4], [110, 167, 9, 9], [84, 171, 14, 3], [118, 155, 6, 3],
];

/** 칠이 벗겨진 표면. 질감의 한 점이 원본 그림의 어느 화소인지 되짚어 벗겨진 자리를 맞춘다 */
function chipped(tint, under, chips) {
  const size = 1536;
  const span = PAINT_TILE * 80; // 질감 한 장이 덮는 원본 화소
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const [px, py] = [190 + (u < 0.5 ? u : u - 1) * span, 95 + (v < 0.5 ? v : v - 1) * span];
    let worn = 0;
    for (const [cx, cy, rx, ry] of chips) worn = Math.max(worn, 1 - Math.hypot((px - cx) / rx, (py - cy) / ry) * 0.62);
    // 앞뒤로 길게 찢어진 얼룩
    const tear = layered(u * 62 + v * 40, v * 150, 4);
    const bare = smooth(tear + 0.5 * clamp(worn), 0.82, 0.84);
    const cloud = layered(u * 12, v * 12, 4, 12, 12);
    const grain = noise(u * 700, v * 700, 700, 700);
    return {
      color: tint.map((c, i) => mix(c * (0.9 + 0.2 * cloud), under[i] * (0.7 + 0.6 * cloud), bare)),
      ao: 1,
      roughness: clamp(mix(0.46, 0.62, bare) + 0.12 * (cloud - 0.5) + 0.05 * grain),
      metalness: mix(0.1, 0.5, bare),
      height: 0.12 * grain - 1.6 * bare,
    };
  });
}

export async function buildSkippyTextures() {
  const [{ red, grip, neck, dark, lens, edge }, yellow, white, black, steel, decal] = await Promise.all([
    buildYukimuraTextures(), chipped([0.52, 0.53, 0.055], [0.05, 0.04, 0.04], YELLOW_CHIPS), chipped([0.46, 0.47, 0.48], [0.022, 0.026, 0.026], WHITE_CHIPS),
    satin([0.03, 0.031, 0.031], 0.7, 0.4, 101), satin([0.22, 0.225, 0.23], 0.8, 0.36, 102),
    decals({ line: '#9a9a2c', shine: '#eeee8c', letter: '#f4f6f6', shadow: '#6d7274' }),
  ]);
  return { yellow, white, black, steel, red, grip, neck, dark, lens, edge, decal };
}
