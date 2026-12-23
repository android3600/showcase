// 브레이크스루의 표면 질감: 네코마타를 온통 검게 칠하고 붉은 표시만 남긴다
import { buildNekomataTextures, decals } from './nekomata-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

export async function buildBreakthroughTextures() {
  const { cell, magazine, brass, ...base } = await buildNekomataTextures();
  const [body, shell, scope, eyepiece, canister, box, coil, red, maroon, decal] = await Promise.all([
    satin([0.048, 0.052, 0.052], 0.65, 0.4, 421), matte([0.05, 0.049, 0.047], 0.45, 422), matte([0.05, 0.051, 0.043], 0.3, 423),
    satin([0.36, 0.4, 0.39], 0.85, 0.3, 424), satin([0.42, 0.45, 0.44], 0.9, 0.28, 425), matte([0.062, 0.07, 0.067], 0.25, 426),
    satin([0.15, 0.13, 0.14], 0.9, 0.3, 427), satin([0.52, 0.03, 0.035], 0.4, 0.34, 428), matte([0.09, 0.005, 0.012], 0.3, 429),
    decals('BREAKTHROUGH', 0.92),
  ]);
  return { ...base, body, shell, scope, eyepiece, canister, box, coil, red, maroon, decal };
}
