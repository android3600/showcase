// 움브라 X-MOD2 의 표면 질감: 검푸른 합금 몸체, 푸른빛 도는 은색 덮개, 회갈색 손받침
import { matte } from './nue-textures.mjs';
import { alloy } from './umbra-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

export async function buildUmbraXmod2Textures() {
  const [frame, body, cover, front, magazine, khaki, pad, dark, bright, trim, barrel] = await Promise.all([
    alloy([0.032, 0.034, 0.038], { rough: 0.42, grime: 0.3, bare: 0.07, seed: 131 }),
    alloy([0.05, 0.06, 0.09], { rough: 0.36, grime: 0.25, bare: 0.09, seed: 132 }),
    alloy([0.5, 0.58, 0.76], { rough: 0.28, grime: 0.25, bare: 0.12, seed: 133 }),
    alloy([0.045, 0.04, 0.05], { rough: 0.46, grime: 0.4, bare: 0.06, seed: 134 }),
    alloy([0.035, 0.042, 0.066], { rough: 0.44, grime: 0.25, bare: 0.07, seed: 135 }),
    alloy([0.17, 0.17, 0.155], { rough: 0.5, grime: 0.45, bare: 0.1, seed: 136 }),
    matte([0.1, 0.135, 0.18], 0.3, 137),
    matte([0.014, 0.015, 0.018], 0.4, 138),
    plainMetal([0.64, 0.66, 0.7], 0.24, 139),
    plainMetal([0.52, 0.53, 0.55], 0.34, 140),
    plainMetal([0.17, 0.2, 0.28], 0.26, 141),
  ]);
  return { frame, body, cover, front, magazine, khaki, pad, dark, bright, trim, barrel };
}
