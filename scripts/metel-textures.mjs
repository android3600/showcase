// 테크트로니카 메텔의 표면 질감: 녹색이 도는 고무 손잡이, 어두운 몸체, 매끈한 덮개, 오톨도톨한 막대, 직접 그린 각인
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { bake, clamp, layered, noise, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 고운 모래 같은 고무. 녹색이 도는 잿빛에 밝은 알갱이가 드문드문 섞였다 */
export function sandRubber(tint = [0.04, 0.052, 0.047]) {
  const size = 512;
  return bake(size, size, 1.6, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const grain = noise(u * 170, v * 170, 170, 170);
    const fleck = smooth(noise(u * 128 + 9, v * 128, 128, 128), 0.86, 0.97);
    return {
      color: tint.map((c) => c * (0.82 + 0.3 * cloud + 0.18 * (grain - 0.5)) + 0.035 * fleck),
      ao: 1,
      roughness: clamp(0.62 + 0.14 * (cloud - 0.5) + 0.1 * grain),
      metalness: 0,
      height: 0.55 * grain + 0.3 * fleck,
    };
  });
}

/** 앞뒤로 결을 낸 어두운 강철. 반사가 길게 흐른다 */
export async function satinSteel(tint = [0.12, 0.129, 0.132]) {
  const size = 1024;
  const scratch = await scuffs(size, 60, 121);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const brushed = layered(u * 4, v * 190, 3, 4, 190);
    const cloud = layered(u * 5, v * 5 + 3, 4, 5, 5);
    const s = scratch(x, y);
    return {
      color: tint.map((c) => c * (0.88 + 0.24 * cloud) + 0.03 * (brushed - 0.5) + 0.07 * s),
      ao: 1,
      roughness: clamp(0.34 + 0.12 * (brushed - 0.5) + 0.14 * (cloud - 0.5)),
      metalness: 0.9,
      height: 0.13 * brushed - 0.4 * s,
    };
  });
}

/** 칠이 벗겨져 밝은 쇠가 점점이 드러난 막대 */
export function chippedRod() {
  const size = 256;
  return bake(size, size, 2, (x, y) => {
    const [u, v] = [x / size, y / size];
    const chip = smooth(layered(u * 26, v * 26, 2, 26, 26), 0.5, 0.62);
    const base = 0.05 + 0.5 * chip;
    return {
      color: [base, base * 1.01, base * 1.02], ao: 1, roughness: 0.52 - 0.2 * chip, metalness: 0.9, height: 1.4 * chip,
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 170] };

/** 총열 아래 통의 글자. 그림에서 읽히지 않는 글자라 새로 적었다 */
export function decals(ink = '#8d9795') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <g fill="${ink}" font-family="Liberation Sans, Arial, sans-serif" font-weight="700">
      <path d="M20 40H112V62H78V130H54V62H20zM126 40H150V130H126z"/>
      <text transform="translate(180 126) scale(0.98 1)" font-size="104" letter-spacing="5">TECHTRONIKA</text></g></svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildMetelTextures() {
  const [rubber, frame, cover, shroud, steel, dark, rod, decal] = await Promise.all([
    sandRubber(), matte([0.066, 0.073, 0.075], 0.6, 122), satinSteel(), satinSteel([0.42, 0.43, 0.44]),
    plainMetal([0.42, 0.44, 0.44], 0.3, 123), plainMetal([0.036, 0.038, 0.042], 0.4, 124), chippedRod(), decals(),
  ]);
  return { rubber, frame, cover, shroud, steel, dark, rod, decal };
}
