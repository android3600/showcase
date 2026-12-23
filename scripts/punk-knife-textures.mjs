// 펑크 나이프와 헤드헌터의 표면 질감: 칠한 칼날, 때 묻은 손잡이, 딱지가 붙은 약통
import sharp from 'sharp';
import { blood, cover, groundSteel } from './blade-tools.mjs';
import { coated } from './electric-baton-textures.mjs';
import { clamp, mix, smooth } from './texture-tools.mjs';

/** 날에 비스듬히 새긴 눈금 [위 x, 위 y, 아래 x, 아래 y] (화소) */
const NOTCHES = [[230.4, 104, 229.8, 117.4], [252, 102, 253, 114.6], [274.4, 99.8, 275.4, 113], [294, 96.6, 298, 109.6], [312.8, 88.4, 318.6, 101.6]];

/** 점에서 선분까지의 거리 */
function distanceTo([ax, ay, bx, by], px, py) {
  const [dx, dy] = [bx - ax, by - ay];
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/**
 * @param {object} layout 꺾인 선과 날 끝선 (화소)
 * @param {{ paint: object, honed: object, keen: number[], stain: number, seed: number }} look 칼 몸의 칠, 갈아 낸 면, 날 끝의 색, 피가 묻은 정도
 */
const buildBlade = ({ region, ridge, grind, edge }, { paint, honed, keen, stain, seed }) => groundSteel(region, { width: 3072, seed, tint: [0.3, 0.3, 0.29], rough: 0.36, scratches: 220 }, ({ px, py, cloud, scratch }, base) => {
  const fine = cloud(2, 3, 90);
  const far = edge(px) - py; // 날 끝에서 올라온 거리
  const ground = smooth(py - grind(px), -0.2, 0.2) * smooth(px, 214, 216);
  const chipped = smooth(cloud(9, 4, 30), 0.66, 0.74);
  let s = cover(base, clamp(0.94 * (1 - ground) - 0.35 * scratch - 0.15 * chipped), { ...paint, color: paint.color.map((c) => c * mix(0.8, 1.15, cloud(20, 4, 70))) });
  const pale = ground * mix(honed.from, honed.to, smooth(px, 285, 335));
  s = cover(s, pale, { color: honed.color.map((c) => c * mix(0.85, 1.12, fine)), roughness: honed.roughness, metalness: 0.92 });
  // 꺾인 선을 따라 벗겨진 모서리
  const line = Math.min(Math.abs(py - grind(px)) + (px < 214 ? 9 : 0), Math.abs(py - ridge(px)) + (px < 218 ? 9 : 0));
  s = cover(s, 0.4 * (1 - smooth(line + 0.5 * (fine - 0.5), 0.2, 0.6)), { color: keen, roughness: 0.3, metalness: 0.95 });
  const notch = Math.min(...NOTCHES.map((cut) => distanceTo(cut, px, py)));
  s = cover(s, 0.9 * (1 - smooth(notch, 0.6, 0.95)), { color: [0.02, 0.018, 0.018], roughness: 0.6, metalness: 0.4, height: -2.5 });
  s = cover(s, 0.7 * smooth(notch, 0.8, 1) * (1 - smooth(notch, 1.1, 1.5)), { color: keen, roughness: 0.3, metalness: 0.95 });
  const sharpened = 1 - smooth(far + 0.5 * (fine - 0.5), 0.7, 1.3);
  s = cover(s, 0.85 * sharpened * smooth(px, 217, 221), { color: keen, roughness: 0.25, metalness: 0.96 });
  const wet = stain * smooth(px, 222, 240) * (1 - smooth(px, 300, 330)) * (1 - smooth(far + 3 * (cloud(7, 3, 60) - 0.5), 0.8, 2.4));
  return cover(s, clamp(wet), blood(0.2 + 0.4 * fine));
});

/** 약통의 이름표와 칼에 찍힌 글씨. 글은 모두 지어낸 것이다 */
function drawDecals({ size }, { band, ink }) {
  const bars = Array.from({ length: 26 }, (_, i) => `<rect x="${40 + i * 11}" y="205" width="${3 + ((i * 7) % 5)}" height="120" fill="#16181a"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700">
    <rect x="6" y="6" width="1012" height="368" fill="#c9ccc8"/>
    <rect x="6" y="6" width="1012" height="26" fill="#8b8f8d"/>
    <text x="36" y="104" font-size="66" fill="#16181a">ADRENAL-9</text>
    <text x="38" y="160" font-size="34" fill="#3a3e40">SINGLE DOSE / 4 ML</text>
    ${bars}
    <rect x="370" y="196" width="190" height="136" fill="#16181a"/>
    <text x="465" y="298" font-size="96" text-anchor="middle" fill="#c9ccc8">T4</text>
    <rect x="630" y="60" width="150" height="260" fill="#aeb2af"/>
    <path d="M650 96h110M650 136h110M650 176h80M650 216h110M650 256h60" stroke="#3a3e40" stroke-width="12"/>
    <rect x="818" y="6" width="116" height="368" fill="${band}"/>
    <path d="M846 60h60M846 110h60M846 160h60M846 210h60M846 260h60M846 310h60" stroke="#fff" stroke-width="16"/>
    <g fill="${ink}">
      <circle cx="50" cy="550" r="40"/>
      <path d="M165 466h118v26h-118zM150 479l34-30v60zM165 608h118v26h-118z"/>
      <text x="326" y="452" font-size="54">STREETWARE</text><rect x="326" y="466" width="680" height="10"/>
      <text x="326" y="592" font-size="72" letter-spacing="4">NC 2077 / P-K1</text>
    </g></svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer();
}

async function build(layout, look) {
  const [blade, grip, core, steel, glass, decals] = await Promise.all([
    buildBlade(layout, look),
    coated({ rough: 0.46, metal: 0.25, grain: 0.12, wear: 0.3, seed: 13, ...look.grip }),
    coated({ rough: 0.44, metal: 0.5, grain: 0.1, wear: 0.2, seed: 23, ...look.core }),
    coated({ tint: [0.3, 0.3, 0.29], rough: 0.32, metal: 0.9, grain: 0.05, wear: 0.5, seed: 37 }),
    coated({ tint: [0.36, 0.38, 0.37], rough: 0.2, metal: 0.5, grain: 0.02, wear: 0.2, seed: 43 }),
    drawDecals(layout.sheet, look),
  ]);
  return { blade, grip, core, steel, glass, decals };
}

export const buildPunkKnifeTextures = (layout) => build(layout, {
  paint: { color: [0.05, 0.053, 0.052], roughness: 0.46, metalness: 0.7 },
  honed: { color: [0.36, 0.33, 0.32], roughness: 0.34, from: 0.15, to: 0.95 },
  keen: [0.55, 0.55, 0.53], stain: 0.85, seed: 5, band: '#b3202c', ink: '#d5d9d6',
  grip: { tint: [0.05, 0.068, 0.065] }, core: { tint: [0.022, 0.024, 0.025] },
});

export const buildHeadhunterTextures = (layout) => build(layout, {
  paint: { color: [0.42, 0.17, 0.035], roughness: 0.34, metalness: 0.75 },
  honed: { color: [0.62, 0.26, 0.07], roughness: 0.3, from: 0.7, to: 0.55 },
  keen: [0.7, 0.55, 0.3], stain: 0, seed: 29, band: '#d9b400', ink: '#f0e3c0',
  grip: { tint: [0.17, 0.022, 0.14], metal: 0.4, rough: 0.36 }, core: { tint: [0.11, 0.09, 0.03] },
});
