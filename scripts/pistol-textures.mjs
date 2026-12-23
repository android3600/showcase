// 일회용 권총의 표면 질감: 붉은 플라스틱, 어두운 금속, 붙임 딱지
import sharp from 'sharp';
import { bake, clamp, drawScratches, layered, mix, noise, smooth } from './texture-tools.mjs';

/** 사방으로 반복되는 잔 긁힘 */
const scuffs = (size, count, seed) => drawScratches(size, size, count, seed, (random) => {
  const angle = random() * Math.PI;
  const length = 12 + random() * 90;
  return {
    x: random() * size, y: random() * size,
    dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
    thickness: 0.6 + random() * 1.1, opacity: 0.15 + random() * 0.6,
  };
});

/** 싸구려 붉은 플라스틱: 미세한 우툴두툴함, 손때, 긁힌 자국 */
async function plastic() {
  const size = 1024;
  const scratch = await scuffs(size, 120, 11);
  return bake(size, size, 1.1, (x, y) => {
    const u = x / size;
    const v = y / size;
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const grain = noise(u * 256, v * 256, 256, 256);
    const grime = smooth(layered(u * 7 + 3, v * 7 + 1, 4, 7, 7), 0.55, 0.8);
    const s = scratch(x, y);
    const tone = 1 + 0.16 * (cloud - 0.5);
    return {
      color: [0.4, 0.011, 0.015].map((c, k) => mix(mix(c * tone, [0.62, 0.12, 0.11][k], s * 0.45), [0.13, 0.012, 0.012][k], grime * 0.4)),
      ao: 1,
      roughness: 0.4 + 0.16 * (cloud - 0.5) + 0.22 * grime + 0.18 * s,
      metalness: 0,
      height: 0.35 * grain - 0.7 * s,
    };
  });
}

/** 방아쇠, 나사, 총구 안쪽의 어두운 금속 */
async function metal() {
  const size = 256;
  const scratch = await scuffs(size, 40, 5);
  return bake(size, size, 1, (x, y) => {
    const cloud = layered((x / size) * 5, (y / size) * 5, 3, 5, 5);
    const s = scratch(x, y);
    const base = 0.055 + 0.05 * (cloud - 0.5) + 0.2 * s;
    return {
      color: [base, base, base * 1.08],
      ao: 1,
      roughness: clamp(0.42 + 0.2 * (cloud - 0.5)),
      metalness: 0.85,
      height: -0.4 * s,
    };
  });
}

/** 딱지 모음 한 장에서 각 딱지의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024,
  warning: [0, 0, 1024, 224],
  brand: [0, 240, 1024, 300],
  sticker: [0, 560, 560, 280],
  small: [580, 560, 420, 150],
};

/** 글자와 무늬를 직접 그린 딱지 모음. 게임 이미지는 쓰지 않는다 */
async function decals() {
  const { size, warning, brand, sticker, small } = DECALS;
  const font = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="700"';
  const at = ([x, y]) => `transform="translate(${x} ${y})"`;
  const bars = Array.from({ length: 26 }, (_, i) =>
    `<rect x="${40 + i * 9}" y="88" width="${2 + ((i * 7) % 5)}" height="38" fill="#2b2526"/>`).join('');
  // 왼쪽 줄무늬: 세 줄짜리 벽돌 모양
  const bricks = [0, 1, 2].flatMap((r) => [0, 1, 2].slice(r === 2 ? 1 : 0).map((c) =>
    `<rect x="${40 + c * 92 + r * 14}" y="${50 + r * 68}" width="80" height="52" rx="5"/>`)).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <g ${at(warning)}>
      <rect x="6" y="6" width="1012" height="212" rx="26" fill="#cfc4bd"/>
      <rect x="20" y="20" width="984" height="184" rx="18" fill="none" stroke="#3a3032" stroke-width="5"/>
      <text x="512" y="150" text-anchor="middle" font-size="112" textLength="900" lengthAdjust="spacingAndGlyphs" ${font} fill="#2b2426">DO NOT RELOAD</text>
    </g>
    <g ${at(brand)} fill="#6d1216">
      ${bricks}
      <text x="360" y="146" font-size="124" textLength="620" lengthAdjust="spacingAndGlyphs" font-style="italic" ${font}>BUDGET</text>
      <text x="360" y="250" font-size="96" textLength="430" lengthAdjust="spacingAndGlyphs" font-style="italic" ${font}>ARMS</text>
    </g>
    <g ${at(sticker)}>
      <rect x="4" y="4" width="552" height="272" rx="14" fill="#2a1520"/>
      <rect x="20" y="20" width="520" height="62" fill="#b0306a"/>
      <text x="280" y="68" text-anchor="middle" font-size="46" ${font} fill="#2a1520">SINGLE USE ONLY</text>
      <g fill="#c94a72">
        <path d="M70 250 L130 112 L190 250 Z M124 158 h12 v46 h-12 z M124 214 h12 v14 h-12 z" fill-rule="evenodd"/>
        <path d="M430 104 a72 72 0 1 0 0.1 0 z M430 122 a54 54 0 1 1 -0.1 0 z" fill-rule="evenodd"/>
        <rect x="372" y="168" width="116" height="16" transform="rotate(45 430 176)"/>
      </g>
      <g fill="#c94a72" ${font} font-size="26"><text x="222" y="150">USE</text><text x="222" y="184">DROP</text><text x="222" y="218">FORGET</text></g>
    </g>
    <g ${at(small)}>
      <rect x="4" y="4" width="412" height="142" rx="12" fill="#d3c9c3"/>
      <text x="210" y="66" text-anchor="middle" font-size="46" ${font} fill="#2b2526">DISPOSABLE</text>${bars}
      <text x="292" y="120" font-size="34" ${font} fill="#8f1a20">No.20</text>
    </g>
  </svg>`;

  // 긁히고 닳은 느낌을 투명도와 밝기에 섞는다
  const { data } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const scratch = await scuffs(size, 90, 33);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 4;
      const wear = smooth(layered(x / 60, y / 60, 4), 0.68, 0.76);
      const dirt = 1 - 0.3 * layered(x / 120 + 9, y / 120, 3);
      for (let c = 0; c < 3; c += 1) data[i + c] = Math.round(data[i + c] * dirt);
      data[i + 3] = Math.round(data[i + 3] * (1 - 0.55 * wear) * (1 - 0.7 * scratch(x, y)));
    }
  }
  return sharp(data, { raw: { width: size, height: size, channels: 4 } }).webp({ quality: 90 }).toBuffer();
}

export async function buildPistolTextures() {
  const [plasticMaps, metalMaps, decalImage] = await Promise.all([plastic(), metal(), decals()]);
  return { plastic: plasticMaps, metal: metalMaps, decal: decalImage };
}
