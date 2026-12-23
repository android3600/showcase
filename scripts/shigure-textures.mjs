// 시구레의 표면 질감: 무광 개머리판, 회색 몸체, 푸른빛이 도는 앞덮개, 윤이 나는 강철 통
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

export async function buildShigureTextures() {
  const [stock, frame, shroud, steel, grip, magazine, edge, bright, dark] = await Promise.all([
    matte([0.052, 0.056, 0.056], 0.3, 71),
    satin([0.085, 0.087, 0.088], 0.6, 0.42, 72),
    satin([0.05, 0.054, 0.066], 0.65, 0.38, 73),
    satin([0.6, 0.6, 0.58], 1, 0.24, 74),
    matte([0.066, 0.073, 0.08], 0.25, 75),
    satin([0.055, 0.062, 0.068], 0.6, 0.36, 76),
    plainMetal([0.2, 0.205, 0.21], 0.38, 77),
    plainMetal([0.55, 0.55, 0.54], 0.28, 78),
    plainMetal([0.022, 0.022, 0.024], 0.45, 79),
  ]);
  return { stock, frame, shroud, steel, grip, magazine, edge, bright, dark };
}
