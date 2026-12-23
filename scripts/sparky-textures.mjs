// 스파키의 표면 질감: 때 묻은 허연 칠, 잿빛 틀, 청록색 조준경. 각인은 없다
import { commonTextures } from './grad-textures.mjs';
import { paint } from './grit-textures.mjs';

export async function buildSparkyTextures() {
  const [common, body, frame, collar, scope] = await Promise.all([
    commonTextures(), paint([0.42, 0.44, 0.44], 71, { tint: [0.2, 0.21, 0.205], amount: 0.12 }), paint([0.2, 0.215, 0.21], 72), paint([0.13, 0.14, 0.145], 73),
    paint([0.015, 0.36, 0.4], 74),
  ]);
  return { ...common, body, frame, collar, scope };
}
