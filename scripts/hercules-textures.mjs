// 헤라클레스 3AX 의 표면 질감: 풀빛이 도는 잿빛 몸체, 보랏빛 윗덮개, 벗겨진 붉은 칠의 총열, 연둣빛 표시, 직접 그린 각인
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024, name: [0, 0, 1024, 180], maker: [0, 200, 640, 90], target: [0, 320, 200, 200], serial: [220, 320, 300, 80],
};

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';
const [INK, PALE] = ['#d9d4d6', '#9aa09c'];

/** 이름, 제조사, 네 쪽으로 나뉜 둥근 표적. 직접 그렸고 게임 이미지는 쓰지 않는다 */
function decals() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <g fill="${INK}" fill-opacity="0.92">
      <text ${FONT} font-size="118" transform="translate(12 98) scale(1.02 1)">HERCULES 3AX</text>
      <path d="M14 120H420V166H14ZM440 120H470V166H440ZM486 120H500V166H486ZM516 120H560V166H516Z" fill-opacity="0.6"/>
      <text ${FONT} font-size="50" transform="translate(580 162) scale(0.94 1)">PROTOTYPE M-03</text>
    </g>
    <text ${FONT} font-size="92" transform="translate(10 278) scale(1.2 1)" fill="${PALE}" fill-opacity="0.75">MILITECH</text>
    <text ${FONT} font-size="66" transform="translate(228 384) scale(1.2 1)" fill="${PALE}" fill-opacity="0.75">3AX-07</text>
    <g transform="translate(100 420)">
      <circle r="92" fill="#121314"/><path d="M0 0V-84A84 84 0 0 1 84 0ZM0 0V84A84 84 0 0 1 -84 0Z" fill="#e4e4e0"/>
    </g></svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

/**
 * 총열을 감는 칠. 가로는 뒤에서 앞으로, 세로는 등에서 배까지다.
 * 검은 옻칠 위에 붉은 띠를 두르고, 앞쪽과 등은 칠이 벗겨져 금빛 쇠가 드러난다
 */
async function lacquer() {
  const [width, height] = [1024, 512];
  const scratch = await scuffs(width, 60, 303);
  const [black, red, gold] = [[0.012, 0.011, 0.012], [0.26, 0.014, 0.026], [0.5, 0.33, 0.15]];
  return bake(width, height, 1, (x, y) => {
    const [u, v] = [x / width, y / height];
    const rough = layered(u * 26, v * 14, 4);
    const fade = 1 - smooth(u + 0.3 * (rough - 0.5), 0.12, 0.62); // 붉은 띠는 앞으로 갈수록 사라진다
    const band = Math.max(smooth(v, 0.27, 0.31) * (1 - smooth(v, 0.34, 0.45)), 0.7 * smooth(v, 0.8, 0.84) * (1 - smooth(v, 0.86, 0.92)));
    const top = 1 - smooth(v + 0.22 * (rough - 0.5), 0.14, 0.27);
    const worn = clamp(top * smooth(rough + 0.35 * u, 0.5, 0.62) + smooth(layered(u * 40, v * 20, 3), 0.76, 0.8) * band);
    const s = scratch(x, y);
    const paint = black.map((c, k) => mix(c, red[k], band * fade * (0.75 + 0.5 * rough)));
    return {
      color: paint.map((c, k) => mix(c, gold[k] * (0.7 + 0.6 * rough), worn) + 0.03 * s),
      ao: 1,
      roughness: clamp(mix(0.24, 0.34, worn) + 0.14 * (rough - 0.5) + 0.1 * s),
      metalness: mix(0.35, 0.95, worn),
      height: -0.35 * worn - 0.15 * s,
    };
  });
}

/** 켜진 표시: 어두운 곳에서도 연둣빛이 보인다 */
async function acid() {
  const flat = (scale) => bake(64, 64, 0, (x, y) => ({
    color: [0.5, 0.56, 0.03].map((c) => c * scale * (0.85 + 0.15 * noise(x / 8, y / 8, 8, 8))), ao: 1, roughness: 0.4, metalness: 0, height: 0,
  }));
  const [base, lit] = await Promise.all([flat(1), flat(0.3)]);
  return { ...base, glow: lit.color };
}

export async function buildHerculesTextures() {
  const [body, recess, cover, magazine, grip, polymer, dark, steel, bright, lens, sleeve, lime, crease, decal] = await Promise.all([
    matte([0.086, 0.095, 0.094], 0.45, 311), matte([0.036, 0.037, 0.041], 0.4, 312), satin([0.25, 0.205, 0.225], 0.8, 0.36, 313),
    matte([0.064, 0.083, 0.076], 0.4, 314), matte([0.046, 0.052, 0.049], 0.15, 315), matte([0.03, 0.031, 0.033], 0.35, 316),
    matte([0.011, 0.011, 0.012], 0.35, 317), satin([0.2, 0.215, 0.215], 0.9, 0.3, 318), satin([0.55, 0.57, 0.56], 0.95, 0.28, 319),
    plainMetal([0.09, 0.03, 0.06], 0.1, 320), lacquer(), acid(), matte([0.16, 0.185, 0.175], 0.4, 321), decals(),
  ]);
  return { body, recess, cover, magazine, grip, polymer, dark, steel, bright, lens, sleeve, lime, crease, decal };
}
