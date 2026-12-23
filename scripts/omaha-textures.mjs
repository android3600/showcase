// 오마하의 표면 질감: 손때 묻은 총철색 몸체, 푸른빛 도는 슬라이드, 은빛 윗면, 고운 고무 손잡이, 노란 표식
import sharp from 'sharp';
import { matte, pebbles, silver } from './nue-textures.mjs';
import { bake, clamp, layered, mix, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 모래로 다듬은 회색 강철. 군데군데 기름때로 어둡고 잔 긁힘이 밝다 */
async function gunmetal(tone = 0.15, seed = 76) {
  const size = 1024;
  const scratch = await scuffs(size, 110, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const stain = smooth(layered(u * 6 + 3, v * 6, 6, 6, 6), 0.4, 0.85);
    const grain = layered(u * 180, v * 180, 2, 180, 180);
    const s = scratch(x, y);
    const base = tone * (0.84 + 0.32 * cloud) * mix(1, 0.7, stain) + 0.1 * s;
    return {
      color: [base * 0.985, base, base * 1.02],
      ao: 1,
      roughness: clamp(0.4 + 0.16 * (cloud - 0.5) + 0.2 * stain + 0.05 * grain),
      metalness: 0.82,
      height: 0.22 * grain - 0.4 * s,
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 512, label: [0, 0, 512, 128], arrow: [0, 140, 200, 200] };

/** 덮개의 노란 표식과 레일 옆 세모 표식. 직접 그렸고 게임 이미지는 쓰지 않는다 */
function decals() {
  const { size } = DECALS;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" fill="none">
    <path d="M8 8H470L504 42V120H8Z" fill="#b59a16"/>
    <path d="M36 42H250M36 84H180M290 42H330M350 42H440M220 84H300" stroke="#2a2408" stroke-width="16"/>
    <path d="M390 70H440V104H390Z" fill="#2a2408"/>
    <g transform="translate(0 140)"><path d="M14 14H186V186H14Z" stroke="#17181a" stroke-width="16"/>
      <path d="M52 66H148L100 142Z" fill="#17181a"/></g>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer();
}

export async function buildOmahaTextures() {
  const [metal, slide, bright, dark, steel, grip, decal] = await Promise.all([
    gunmetal(), matte([0.062, 0.074, 0.092], 0.75, 41), silver(), matte([0.026, 0.027, 0.032], 0.6, 23),
    plainMetal([0.42, 0.43, 0.44], 0.3, 9), pebbles(1.25), decals(),
  ]);
  return { metal, slide, bright, dark, steel, grip, decal };
}
