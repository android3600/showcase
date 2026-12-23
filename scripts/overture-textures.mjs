// 말로리안 오버추어의 표면 질감: 푸른빛 도는 회색 강철, 검은 아래 덮개, 은빛 부품, 고무 손잡이, 각인
import sharp from 'sharp';
import { polished, write } from './malorian-textures.mjs';
import { GRIP_SHEET, gripZone } from './overture-grip.mjs';
import { bake, clamp, layered, noise, scuffs } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 얇게 막을 입힌 매끈한 강철. 잔 긁힘만 조금 있다 */
export async function coated(tint, metalness, seed) {
  const size = 1024;
  const scratch = await scuffs(size, 50, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 5, 5, 5);
    const s = scratch(x, y);
    return {
      color: tint.map((c) => c * (0.86 + 0.28 * cloud) + 0.07 * s),
      ao: 1,
      roughness: clamp(0.42 + 0.16 * (cloud - 0.5) - 0.06 * s),
      metalness,
      height: 0.1 * noise(u * 256, v * 256, 256, 256) - 0.3 * s,
    };
  });
}

/** 매끈한 고무 */
export const rubber = (color) => ({ color, roughness: 0.52, metalness: 0.1 });

/**
 * 손가락 자리까지 나눠 칠한 손잡이. 옆모습 그대로 펴 바른다
 * @param {{ color: number[], roughness: number, metalness: number, relief?: (x: number, y: number) => number }} body 손바닥이 닿는 면
 * @param {typeof body} facet 비스듬한 세 면
 * @param {typeof body} groove 그 아래 파인 곳
 */
export function gripSkin(body, facet, groove) {
  const size = 1024;
  const { left, top, width, height } = GRIP_SHEET;
  const paints = { body, facet, groove };
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const paint = paints[gripZone(left + u * width, top + v * height).zone];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const grain = noise(u * 260, v * 260, 260, 260);
    const relief = paint.relief?.(u, v) ?? 0.5; // 0~1. 무늬가 돋은 정도
    return {
      color: paint.color.map((c) => c * (0.88 + 0.24 * cloud) * (0.5 + relief)),
      ao: 1,
      roughness: clamp(paint.roughness + 0.14 * (cloud - 0.5) + 0.08 * grain),
      metalness: paint.metalness,
      height: 0.15 * grain + (paint.relief ? 1.6 * relief : 0),
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 128], name: [220, 0, 804, 128], model: [0, 128, 1024, 96] };

/** 덮개의 제조사 이름과 몸체의 작은 글씨. shine 은 파인 모서리의 색. 모두 직접 그렸고 게임 이미지는 쓰지 않는다 */
export function decals(shine = '#868e92') {
  const dots = Array.from({ length: 12 }, (_, i) => {
    const [column, row] = [i % 4, Math.floor(i / 4)];
    return `<path d="M${18 + column * 44 + row * 8} ${32 + row * 30}h28"/>`;
  }).join('');
  const maker = `<g stroke-width="13">${dots}</g>${write('MALORIAN', 226, 22, 1.08, 14)}`;
  // 파낸 글자처럼 아래쪽 모서리에 밝은 획을 깐다
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <g fill="none" stroke-linejoin="miter" stroke-linecap="butt">
      <g stroke="${shine}" transform="translate(3 6)">${maker}</g><g stroke="#0c0d0f">${maker}</g>
      <g stroke="#8b9098">${write('MALORIAN ARMS', 14, 144, 0.62, 12)}</g>
    </g></svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildOvertureTextures() {
  const [frame, shroud, steel, cylinder, dark, grip, decal] = await Promise.all([
    coated([0.15, 0.16, 0.182], 0.72, 21), coated([0.062, 0.067, 0.07], 0.6, 12), polished(), coated([0.085, 0.09, 0.094], 0.8, 14),
    plainMetal([0.022, 0.022, 0.026], 0.42, 6), 
    gripSkin(rubber([0.056, 0.064, 0.074]), rubber([0.075, 0.084, 0.092]), rubber([0.036, 0.04, 0.048])), decals(),
  ]);
  return { frame, shroud, steel, cylinder, dark, grip, decal };
}
