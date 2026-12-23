// 그리스-그리스의 표면 질감: 퀘이사와 같은 금속에 매끈한 고무 손잡이, 어두운 전지, 다라 각인
import { makerArt } from './nova-textures.mjs';
import { matte } from './nue-textures.mjs';
import { buildQuasarTextures, DECALS as QUASAR_DECALS, decals } from './quasar-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 각인 모음: 퀘이사 것에 전지 옆면의 제조사 표식을 더했다 */
export const DECALS = { ...QUASAR_DECALS, darra: [0, 700, 1024, 240] };

export async function buildGrisGrisTextures() {
  const { mark, line } = makerArt();
  const maker = `<g transform="translate(0 700)"><g fill="none" stroke="#d3d7d5">${mark}</g><g fill="#a9aeac">${line}</g></g>`;
  const [base, rubber, battery, red, decal] = await Promise.all([
    buildQuasarTextures(), matte([0.05, 0.055, 0.055], 0.05, 131), matte([0.05, 0.053, 0.054], 0.3, 132),
    plainMetal([0.27, 0.025, 0.05], 0.4, 133), decals(DECALS.size, maker),
  ]);
  const { brass, ...rest } = base; // 황동은 쓰지 않는다
  return { ...rest, rubber, battery, red, decal };
}
