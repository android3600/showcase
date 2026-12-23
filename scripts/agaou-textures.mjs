// 아가우의 표면 질감: 토마호크에 녹과 피, 손으로 그린 흰 번개 나무를 더하고 줄, 끈, 파란 관을 새로 만든다
import { coated } from './electric-baton-textures.mjs';
import { bake, clamp, layered, noise, smooth } from './texture-tools.mjs';
import { buildTomahawkTextures } from './tomahawk-textures.mjs';

const star = (cx, cy, count, long, short) => Array.from({ length: count * 2 }, (_, i) => {
  const [angle, r] = [(i / count) * Math.PI, i % 2 ? short : long];
  return `${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`;
}).join(' ');

/** 손잡이에 그린 흰 무늬 (아가우 그림의 화소). 그림이 흐려 갈래의 자세한 모양은 짐작해서 그렸다 */
export const AGAOU_PAINT = `<g fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="miter">
  <path d="M228 85.7 L251 89.4 L265 90.6"/><path d="M244 81 L245.6 84.8 L252.6 84.8"/>
  <path d="M233.8 97.2 L240.4 95.6 L243.6 92.4 L252 92.6"/><path d="M255.4 87 L258.8 83.4 L265.4 82.4"/>
  <path d="M255 93 L257.8 94.4 L259 97.2 L263.6 97.6"/><path d="M260.4 87.6 L264 85.2 L264.2 95"/></g>
  <g stroke="#fff" stroke-width="1.5"><path d="M270.6 89.6 L267.6 88 M270.6 92 L267.4 93.4 M273 87.6 L273.8 85.6 M272.4 93.4 L271.8 96.8 M275 92.6 L277 95"/></g>
  <g fill="#fff"><polygon points="215.2,81.2 217.6,82.8 219.8,82.6 219.8,86.4 217.6,86.2 215.2,87.8"/>
  <polygon points="277.4,92.4 281.8,89.6 281.4,95.4"/><polygon points="${star(286, 92.8, 8, 2.9, 1.5)}"/></g>`;

const SIZE = 512;
/** 두 가닥을 꼰 줄. 가로가 길이, 세로가 둘레다 */
const twisted = (tint, seed) => bake(SIZE, SIZE, 1.4, (x, y) => {
  const [u, v] = [x / SIZE, y / SIZE];
  const strand = Math.abs(Math.sin((u * 5 + v * 2) * Math.PI));
  const fiber = noise((u * 5 + v * 2) * 26, (v - u) * 14, 0, 0);
  const blotch = layered(u * 4 + seed, v * 4, 4, 0, 0);
  const tone = (0.62 + 0.42 * strand) * (0.75 + 0.5 * blotch) * (0.85 + 0.3 * fiber);
  return { color: tint.map((c) => c * tone), ao: 1, roughness: clamp(0.86 - 0.1 * strand), metalness: 0, height: 1.1 * strand + 0.4 * fiber };
});

/** 매끈한 고무 관. 군데군데 때가 탔다 */
const tubing = (tint, seed) => bake(SIZE, SIZE, 0.8, (x, y) => {
  const [u, v] = [x / SIZE, y / SIZE];
  const dirt = smooth(layered(u * 6 + seed, v * 6, 4, 6, 6), 0.5, 0.75);
  return { color: tint.map((c, i) => c * (1 - 0.6 * dirt) + [0.02, 0.016, 0.014][i] * dirt), ao: 1, roughness: 0.32 + 0.34 * dirt, metalness: 0, height: 0.3 * dirt };
});

export async function buildAgaouTextures(layout, look) {
  const [{ decal: _unused, ...base }, casing, strap, cord, hose] = await Promise.all([
    buildTomahawkTextures(layout, look),
    coated({ tint: [0.07, 0.06, 0.055], rough: 0.46, metal: 0.45, grain: 0.1, wear: 0.6, seed: 41 }),
    coated({ tint: [0.034, 0.038, 0.034], rough: 0.7, metal: 0, grain: 0.3, wear: 0.15, seed: 47 }),
    twisted([0.1, 0.073, 0.057], 5),
    tubing([0.028, 0.038, 0.15], 9),
  ]);
  return { ...base, casing, strap, cord, hose };
}
