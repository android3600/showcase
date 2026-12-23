// 리스크잇의 표면 질감: 초록 도금 슬라이드, 초록 고무 손잡이와 돌기, 흰 각인. 나머지는 누에와 같다
import sharp from 'sharp';
import { matte, silver } from './nue-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 색을 입혀 도금한 매끈한 금속. 앞뒤로 아주 옅은 결이 있다 */
async function anodized(tint, metalness, roughness, seed) {
  const size = 1024;
  const scratch = await scuffs(size, 50, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const brushed = layered(u * 4, v * 200, 3, 4, 200) - 0.5;
    const cloud = layered(u * 5, v * 5, 4, 5, 5) - 0.5;
    const s = scratch(x, y);
    return {
      color: tint.map((c) => c * (1 + 0.14 * cloud + 0.1 * brushed) + 0.05 * s),
      ao: 1,
      roughness: clamp(roughness + 0.1 * cloud + 0.08 * brushed),
      metalness,
      height: 0.1 * brushed - 0.3 * s,
    };
  });
}

/** 손잡이 판: 엇갈려 늘어선 둥근 돌기. 돌기 끝은 닳아서 조금 밝다 */
function studs(low, high) {
  const size = 512;
  const cells = 12; // 줄이 엇갈려 이어지도록 짝수로 둔다
  return bake(size, size, 3, (x, y) => {
    const b = (y / size) * cells;
    const row = Math.floor(b);
    const a = (x / size) * cells + (row % 2) / 2;
    const d = Math.hypot((a - Math.floor(a) - 0.5) * 0.9, b - row - 0.5);
    const bump = smooth(0.46 - d, 0, 0.36);
    const cloud = layered((x / size) * 6, (y / size) * 6, 4, 6, 6);
    const grain = noise((x / size) * 180, (y / size) * 180, 180, 180);
    return {
      color: low.map((c, i) => mix(c, high[i], bump) * (0.8 + 0.4 * cloud)),
      ao: mix(0.65, 1, bump),
      roughness: clamp(0.56 + 0.16 * (cloud - 0.5) - 0.14 * bump),
      metalness: 0,
      height: 5 * bump + 0.2 * grain,
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, maker: [0, 0, 1024, 134], serial: [0, 150, 1024, 120] };

/** 흰 칠로 찍은 제조사 이름과 몸체의 잔글씨. 직접 그렸고 게임 이미지는 쓰지 않는다 */
async function decals() {
  const { size, maker, serial } = DECALS;
  const latin = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="700"';
  const kanji = 'font-family="WenQuanYi Zen Hei, Noto Sans CJK JP, IPAGothic, sans-serif"';
  const { data } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <g transform="translate(${maker[0]} ${maker[1]})" fill="#dcebe2">
      <g opacity="0.6"><path d="M8 14 H224 V122 H8 z M116 14 V122" fill="none" stroke="#dcebe2" stroke-width="5"/>
        <text x="62" y="102" text-anchor="middle" font-size="92" ${kanji}>津</text>
        <text x="170" y="102" text-anchor="middle" font-size="92" ${kanji}>波</text></g>
      <text transform="translate(240 122) skewX(-9) scale(1.13 1)" font-size="152" font-style="italic" stroke="#dcebe2" stroke-width="5" ${latin}>TSUN</text>
      <path d="M724 122 L786 58 L826 122" fill="none" stroke="#dcebe2" stroke-width="17"/>
      <path d="M850 122 V22 L905 96 L960 22 V122" fill="none" stroke="#dcebe2" stroke-width="19"/>
      <path d="M1004 14 V122" stroke="#dcebe2" stroke-width="19"/>
    </g>
    <g transform="translate(${serial[0]} ${serial[1]})" fill="#a9a4ae" ${latin}>
      <text x="8" y="82" font-size="76">45</text>
      <text x="190" y="50" font-size="50">TSUNAMI DEFENSE SYSTEMS</text>
      <text x="190" y="102" font-size="50">NUE - 2077 - 0451</text>
    </g></svg>`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // 칠이 군데군데 닳아 옅어진다
  for (let i = 3; i < data.length; i += 4) {
    const p = (i - 3) / 4;
    data[i] = Math.round(data[i] * (0.9 - 0.45 * smooth(layered((p % size) / 40, Math.floor(p / size) / 40, 4), 0.58, 0.74)));
  }
  return sharp(data, { raw: { width: size, height: size, channels: 4 } }).webp({ quality: 90 }).toBuffer();
}

export async function buildRiskitTextures() {
  const [green, sheen, rubber, studded, frame, bright, dark, rail, decal] = await Promise.all([
    anodized([0.012, 0.27, 0.095], 0.4, 0.42, 12), anodized([0.16, 0.8, 0.45], 0.6, 0.32, 31), matte([0.01, 0.235, 0.075], 0, 18),
    studs([0.006, 0.13, 0.04], [0.03, 0.36, 0.14]), matte([0.07, 0.066, 0.084], 0.6, 21), silver(),
    plainMetal([0.05, 0.05, 0.055], 0.42, 6), plainMetal([0.075, 0.065, 0.1], 0.4, 9), decals(),
  ]);
  return { green, sheen, rubber, studs: studded, frame, silver: bright, dark, rail, decal };
}
