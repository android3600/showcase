// 뉴로톡신 나이프와 블루 팽의 표면 질감: 독이 흐르는 홈을 새긴 양날, 쇠 뼈대, 경고문이 붙은 약통
import sharp from 'sharp';
import { blood, cover, groundSteel } from './blade-tools.mjs';
import { coated } from './electric-baton-textures.mjs';
import { clamp, mix, smooth } from './texture-tools.mjs';

/** 독이 스며 나오는 갈매기 모양 홈 (화소) */
const VENTS = [[209, 70.6], [218, 78.6], [226, 70.8], [234.6, 79], [243, 72.6], [251, 80.4], [261, 74.4], [269, 82], [279, 76.8], [285.6, 84], [294, 80.4], [302.6, 88], [311, 84], [319, 89],
  [192, 114], [200, 107.6], [209, 113.8], [217, 107], [225.4, 113.6], [234, 107], [242.6, 113], [251, 106.4], [261, 111.4], [269, 104.6], [279, 109], [286, 102.4], [295, 106.4], [303, 98.4], [311, 102.6], [319.4, 97]];

/** 갈매기 모양 하나까지의 거리 */
const ventAt = (px, py) => Math.min(...VENTS.map(([x, y]) => (Math.abs(px - x) > 3 ? 9 : Math.max(Math.abs(Math.abs(px - x) * 0.9 - (y + 0.9 - py)) * 0.74, Math.abs(px - x) - 1.5))));

/**
 * @param {object} layout 날 끝선과 갈기 시작한 선 (화소)
 * @param {{ upper: number[], lower: number[], keen: number[], pale: number, sheen: number[] | null, stain: number, seed: number }} look
 */
const buildBlade = ({ region, topEdge, topGrind, lowGrind, lowEdge }, { upper, lower, keen, pale, sheen, stain, seed }) => groundSteel(region, { width: 3072, seed, tint: upper, rough: 0.34, scratches: 150 }, ({ px, py, cloud, scratch }, base) => {
  const fine = cloud(2, 3, 90);
  const low = smooth(py - 92.75, -0.2, 0.2);
  const far = low > 0.5 ? lowEdge(px) - py : py - topEdge(px); // 날 끝에서 떨어진 거리
  let s = cover(base, low * 0.9, { color: lower.map((c) => c * mix(0.8, 1.2, fine)), roughness: 0.36, metalness: 0.9 });
  // 칼끝으로 갈수록 밝다
  s = cover(s, pale * mix(0.35, 1, low) * smooth(px, 285, 345), { color: keen, roughness: 0.28, metalness: 0.95 });
  if (sheen) {
    const glint = low * Math.exp(-(((px - 312) / 20) ** 2)) * (1 - smooth(far, 6, 13));
    s = cover(s, 0.8 * glint, { color: sheen, roughness: 0.25, metalness: 0.9 });
  }
  const crease = Math.min(Math.abs(py - topGrind(px)), Math.abs(py - lowGrind(px)));
  s = cover(s, 0.5 * (1 - smooth(crease, 0.2, 0.6)), { color: keen, roughness: 0.3, metalness: 0.95 });
  const vent = ventAt(px, py);
  s = cover(s, 0.38 * (1 - smooth(vent, 0.7, 1.1)), { color: keen, roughness: 0.35, metalness: 0.9 });
  s = cover(s, 0.95 * (1 - smooth(vent, 0.35, 0.65)), { color: [0.01, 0.01, 0.011], roughness: 0.6, metalness: 0.4, height: -2 });
  const honed = 1 - smooth(far + 0.5 * (fine - 0.5), 0.7, 1.2);
  s = cover(s, 0.85 * honed - 0.2 * scratch, { color: keen, roughness: 0.24, metalness: 0.96 });
  const wet = stain * low * smooth(px, 235, 262) * (1 - smooth(px, 296, 325)) * smooth(cloud(8, 3, 60), 0.44, 0.62) * (1 - 0.5 * smooth(far, 4, 12));
  return cover(s, clamp(wet), blood(0.1 + 0.3 * fine));
});

/** 약통의 경고문과 눈금 창. 글은 모두 지어낸 것이다 */
function drawDecals({ size }, { dark, light, lamp }) {
  const lines = Array.from({ length: 5 }, (_, i) => `<text x="40" y="${64 + i * 42}" font-size="32">${['NEUROTOXIN / CLASS IV', 'AVOID SKIN CONTACT', 'KEEP SEALED BELOW 8 C', 'NOT FOR MEDICAL USE', 'LOT 77-1602 NC'][i]}</text>`).join('');
  const petals = [0, 120, 240].map((angle) => `<circle cx="0" cy="-36" r="38" transform="rotate(${angle})"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700">
    <rect width="1024" height="460" fill="${light}"/>
    <rect width="1024" height="272" fill="${dark}"/>
    <g fill="${light}">${lines}</g>
    <g transform="translate(850 140)" fill="none" stroke="${light}" stroke-width="13"><circle r="30"/>${petals}</g>
    <path d="M620 30v210" stroke="${light}" stroke-width="6"/>
    <g transform="rotate(180 512 366)"><text x="512" y="422" font-size="150" letter-spacing="16" text-anchor="middle" fill="${dark}">WARNING</text></g>
    <g transform="translate(0 480)">
      <rect x="4" y="4" width="232" height="472" rx="16" fill="${light}"/>
      <rect x="52" y="34" width="136" height="236" rx="10" fill="${lamp}"/>
      <path d="M52 112h136M52 192h136" stroke="${dark}" stroke-width="10"/>
      <rect x="52" y="300" width="136" height="140" fill="${dark}"/><circle cx="120" cy="370" r="36" fill="${light}"/>
    </g></svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer();
}

async function build(layout, look) {
  const [blade, frame, black, steel, vial, nozzle, decals] = await Promise.all([
    buildBlade(layout, look),
    coated({ rough: 0.42, metal: 0.8, grain: 0.08, wear: 0.3, seed: 13, ...look.frame }),
    coated({ rough: 0.36, metal: 0.5, grain: 0.06, wear: 0.15, seed: 23, ...look.black }),
    coated({ rough: 0.3, metal: 0.92, grain: 0.04, wear: 0.4, seed: 37, ...look.steel }),
    coated({ rough: 0.22, metal: 0.6, grain: 0.02, wear: 0.15, seed: 43, ...look.vial }),
    coated({ rough: 0.24, metal: 0.95, grain: 0.03, wear: 0.3, seed: 47, ...look.nozzle }),
    drawDecals(layout.sheet, look),
  ]);
  return { blade, frame, black, steel, vial, nozzle, decals };
}

export const buildNeurotoxinTextures = (layout) => build(layout, {
  upper: [0.1, 0.103, 0.1], lower: [0.17, 0.145, 0.145], keen: [0.6, 0.59, 0.57], pale: 0.8, sheen: null, stain: 0.5, seed: 9,
  frame: { tint: [0.075, 0.08, 0.079] }, black: { tint: [0.018, 0.02, 0.02] }, steel: { tint: [0.4, 0.41, 0.4] },
  vial: { tint: [0.4, 0.42, 0.41] }, nozzle: { tint: [0.5, 0.51, 0.5] }, dark: '#2b302e', light: '#c3c8c4', lamp: '#c8262c',
});

export const buildBlueFangTextures = (layout) => build(layout, {
  upper: [0.012, 0.018, 0.02], lower: [0.012, 0.016, 0.02], keen: [0.3, 0.24, 0.2], pale: 0.35, sheen: [0.3, 0.05, 0.15], stain: 0, seed: 31,
  frame: { tint: [0.015, 0.2, 0.17], rough: 0.3, wear: 0.15 }, black: { tint: [0.012, 0.07, 0.075], metal: 0.85, rough: 0.28 }, steel: { tint: [0.1, 0.42, 0.37] },
  vial: { tint: [0.13, 0.075, 0.055], metal: 0.9 }, nozzle: { tint: [0.52, 0.3, 0.2] }, dark: '#1c1512', light: '#8d6650', lamp: '#7e1420',
});
