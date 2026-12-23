// 로스코의 표면 질감: 검게 칠한 몸체, 은빛 실린더, 국방색 손잡이
import { polished } from './malorian-textures.mjs';
import { coated, decals, gripSkin, rubber } from './overture-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

export async function buildRoscoTextures() {
  const [frame, upper, shroud, steel, chrome, dark, grip, decal] = await Promise.all([
    coated([0.034, 0.037, 0.039], 0.65, 21), coated([0.052, 0.052, 0.05], 0.6, 23), coated([0.024, 0.025, 0.024], 0.6, 12), polished(),
    plainMetal([0.7, 0.71, 0.72], 0.24, 14), plainMetal([0.018, 0.018, 0.02], 0.42, 6),
    gripSkin(rubber([0.115, 0.125, 0.082]), rubber([0.14, 0.15, 0.102]), rubber([0.022, 0.023, 0.02])), decals('#5d5d58'),
  ]);
  return { frame, upper, shroud, steel, chrome, dark, grip, decal };
}
