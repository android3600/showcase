// 코로네이션의 표면 질감: 손때 묻은 금, 비늘처럼 돋은 금 손잡이, 먹빛 쇠, 흰 표지판과 각인
import sharp from 'sharp';
import { common, wornMetal } from './burya-textures.mjs';
import { matte } from './nue-textures.mjs';
import { bake, clamp, layered, scuffs, smooth } from './texture-tools.mjs';

/** 군데군데 거뭇하게 바랜 금. relief 는 겉에 돋은 무늬의 높이(0~1) */
async function gold(seed, relief = () => 1) {
  const size = 1024;
  const scratch = await scuffs(size, 60, seed);
  return bake(size, size, 3, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 6, v * 6, 4, 6, 6);
    const stain = smooth(layered(u * 12 + 5, v * 12, 5, 12, 12), 0.45, 0.95);
    const lift = relief(u, v);
    const s = scratch(x, y);
    const tone = (0.86 + 0.28 * cloud) * (1 - 0.45 * stain) * (0.45 + 0.55 * lift);
    return {
      color: [0.6 * tone + 0.05 * s, 0.4 * tone + 0.05 * s, 0.1 * tone + 0.03 * s],
      ao: 0.6 + 0.4 * lift,
      roughness: clamp(0.3 + 0.2 * (cloud - 0.5) + 0.25 * stain),
      metalness: 0.95,
      height: 2.2 * lift - 0.2 * s - 0.1 * stain,
    };
  });
}

/** 엇갈려 놓인 마름모 돌기 */
function scales(u, v) {
  const [a, b] = [u * 14 + v * 16, u * 14 - v * 16];
  const edge = (t) => 0.5 - Math.abs((((t % 1) + 1) % 1) - 0.5);
  return smooth(Math.min(edge(a), edge(b)), 0.06, 0.3);
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const CORONATION_DECALS = {
  size: 1024, plate: [0, 0, 1024, 390], warning: [0, 400, 1024, 190], serial: [0, 600, 1024, 130], type: [0, 740, 700, 130], shadow: [720, 740, 256, 256],
  maker: [0, 880, 700, 130],
};

/** 화살표가 있는 표지판과 글자. 직접 그렸고 게임 이미지는 쓰지 않는다 */
function decals() {
  const { size } = CORONATION_DECALS;
  const font = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="700"';
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <defs><radialGradient id="s"><stop offset="0.45" stop-color="#050304" stop-opacity="0.8"/><stop offset="1" stop-color="#050304" stop-opacity="0"/></radialGradient></defs>
    <rect width="1024" height="252" fill="#d9d9d4"/><rect y="252" width="1024" height="138" fill="#77720c"/>
    <path d="M140 60H370L255 182ZM655 60H885L770 182Z" fill="#33363a"/>
    <text ${font} transform="translate(10 500) scale(1.12 1)" font-size="130" fill="#a8a63a">ОСТОРОЖНО</text>
    <path d="M14 552H1000" stroke="#b9bab4" stroke-width="16" stroke-dasharray="46 16 90 16" fill="none"/>
    <text ${font} transform="translate(10 710) scale(1.2 1)" font-size="130" fill="#d6d8d6">ТУ 46 ИНКП 7</text>
    <text ${font} transform="translate(10 846) scale(1.25 1)" font-size="125" fill="#efe9d2">ТИП 46</text>
    <text ${font} transform="translate(10 980) scale(1.1 1)" font-size="100" fill="#8b9094">[Титан-ЦИ |</text>
    <circle cx="848" cy="868" r="126" fill="url(#s)"/></svg>`)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildCoronationTextures() {
  const [grip, shell, body, drum, frame, rest] = await Promise.all([
    gold(151, scales), gold(152), wornMetal([0.1, 0.106, 0.112], 153), wornMetal([0.13, 0.136, 0.142], 154, 0.6), matte([0.052, 0.054, 0.057], 0.65, 155), common(decals()),
  ]);
  return { grip, shell, body, drum, frame, ...rest };
}
