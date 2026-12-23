// 보르자야의 표면 질감: 구릿빛 붉은 칠과 잿빛 틀. 각인은 그라드와 같다
import { bakeDecals, commonTextures, DECALS, labels } from './grad-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

export async function buildBorzayaTextures() {
  const [common, body, frame, steel, decal] = await Promise.all([
    commonTextures(), satin([0.31, 0.078, 0.036], 0.55, 0.33, 82), matte([0.055, 0.06, 0.06], 0.5, 83), satin([0.16, 0.165, 0.17], 0.9, 0.3, 84),
    bakeDecals(labels, DECALS.size),
  ]);
  return { ...common, body, frame, steel, decal };
}
