// 해머, 사스콰치의 해머의 표면 질감: 벗겨진 칠, 때 묻은 고무, 갈리고 찍힌 쇳덩이, 실린더의 글자
import sharp from 'sharp';
import { bake, clamp, drawScratches, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

const SIZE = 1024;

/** 이음매 없는 구름 무늬를 만드는 함수 */
const clouds = (u, v, seed) => (f, octaves, shift = 0) => layered(u * f + seed + shift, v * f + shift, octaves, f, f);

/** 칠한 쇠. 군데군데 벗겨져 쇠가 드러나고, 기름때가 흘렀다 */
async function painted(tint, seed) {
  const scratch = await scuffs(SIZE, 90, seed);
  return bake(SIZE, SIZE, 1.3, (x, y) => {
    const [u, v] = [x / SIZE, y / SIZE];
    const cloud = clouds(u, v, seed);
    const blotch = cloud(5, 4, 40);
    const fine = cloud(26, 3, 130);
    const grain = noise(u * 260, v * 260, 260, 260);
    const chip = smooth(0.34 * fine + 0.33 * cloud(7, 4, 70) + 0.33 * cloud(60, 3, 210), 0.625, 0.65); // 벗겨진 자리의 가장자리가 잘게 부서진다
    const bare = clamp(Math.max(chip, 0.7 * scratch(x, y)));
    const rust = smooth(cloud(14, 3, 20), 0.45, 0.7);
    const dirt = smooth(0.6 * cloud(3, 4, 10) + 0.4 * blotch, 0.44, 0.72);
    const tone = (0.8 + 0.36 * blotch + 0.08 * (grain - 0.5)) * (1 - 0.5 * dirt);
    return {
      color: tint.map((c, i) => mix(c * tone, mix(0.14, [0.11, 0.05, 0.026][i], rust), bare)),
      ao: 1,
      roughness: clamp(mix(0.4 + 0.2 * (blotch - 0.5) + 0.18 * dirt, 0.45 + 0.25 * rust, bare)),
      metalness: clamp(bare * (0.9 - 0.5 * rust)),
      height: 0.2 * blotch + 0.07 * grain - 0.6 * chip - 0.25 * scratch(x, y),
    };
  });
}

/** 칠하지 않은 부품에 두루 쓰는 표면 */
async function plain({ tint, rough, metal, grain, wear, seed }) {
  const size = 512;
  const scratch = await scuffs(size, 60, seed);
  return bake(size, size, 1.2, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = clouds(u, v, seed);
    const blotch = cloud(6, 4, 10);
    const bead = noise(u * 190, v * 190, 190, 190);
    const grime = smooth(cloud(9, 4, 50), 0.5, 0.74);
    const worn = wear * scratch(x, y);
    return {
      color: tint.map((c) => mix(c * (0.75 + 0.45 * blotch + 0.15 * (bead - 0.5)) * (1 - 0.35 * grime), 0.35, 0.4 * worn)),
      ao: 1,
      roughness: clamp(rough + 0.2 * (blotch - 0.5) + 0.12 * grime - 0.12 * worn),
      metalness: metal,
      height: grain * bead + (metal > 0.5 ? 0.07 : 0.25) * blotch - 0.3 * scratch(x, y),
    };
  });
}

/** 때리는 머리. 가로는 둘레, 세로는 위에서 아래이고 아래쪽 모서리일수록 많이 찍혔다 */
async function battered(seed) {
  const [width, height] = [2048, 512];
  const scratch = await drawScratches(width, height, 150, seed, (random) => {
    const angle = Math.PI / 2 + (random() - 0.5) * 1.6;
    const length = 8 + random() ** 2 * 90;
    return {
      x: random() * width, y: height * (0.35 + 0.5 * random()), dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
      thickness: 0.8 + random() * 1.6, opacity: 0.25 + random() * 0.6,
    };
  });
  return bake(width, height, 1.7, (x, y) => {
    const [u, high] = [x / width, y / height / 0.83];
    const cloud = (f, octaves, shift = 0) => layered(u * f * 6 + seed + shift, high * f + shift, octaves, f * 6, 0);
    const blotch = cloud(1, 4, 10);
    const fine = cloud(9, 3, 60);
    const nick = smooth(cloud(6, 2, 90), 0.56, 0.7);
    const low = smooth(high, 0.76, 0.96); // 바닥 모서리에 가까운 정도
    const dent = low * nick;
    const striker = smooth(high, 0.54, 0.6); // 홈 아래의 때리는 쪽이 더 밝다
    const rust = smooth(0.6 * cloud(2, 4, 30) + 0.4 * fine, 0.56, 0.76) * (1 - 0.6 * low);
    const base = mix(0.24, 0.46, striker) * (0.78 + 0.4 * blotch + 0.2 * (fine - 0.5)) * (1 + 0.45 * low);
    return {
      color: [1, 1.01, 0.99].map((c, i) => mix(c * base * (1 - 0.7 * dent), [0.11, 0.075, 0.05][i], 0.5 * rust) + 0.18 * scratch(x, y)),
      ao: 1,
      roughness: clamp(mix(0.42, 0.33, striker) + 0.24 * (blotch - 0.5) + 0.2 * rust + 0.2 * dent),
      metalness: clamp(0.95 - 0.35 * rust),
      height: 0.25 * blotch + 0.15 * fine - 1.5 * dent - 0.35 * scratch(x, y),
    };
  });
}

/** 스스로 빛나는 붉은 등 */
async function glowing() {
  const flat = (color) => bake(16, 16, 0, () => ({ color, ao: 1, roughness: 0.3, metalness: 0, height: 0 }));
  const [base, lit] = await Promise.all([flat([0.25, 0.01, 0.03]), flat([0.42, 0.012, 0.05])]);
  return { ...base, glow: lit.color };
}

/** 실린더에 찍힌 글자. 그림에서는 읽히지 않아 지어냈다 */
function drawLabel({ size, label: [left, top, width, height] }) {
  const [middle, line] = [left + width / 2, top + height * 0.47];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <g fill="#0a0e0f" fill-opacity="0.9" font-family="DejaVu Sans, sans-serif" font-weight="bold" text-anchor="middle">
      <text x="${middle}" y="${line}" font-size="70" letter-spacing="6">IMPACT</text>
      <text x="${middle}" y="${line + 52}" font-size="34" letter-spacing="3">HYDRAULIC 40T</text></g>
    <rect x="${left + 14}" y="${top + 8}" width="${width - 28}" height="${height - 16}" fill="none" stroke="#12181a" stroke-opacity="0.6" stroke-width="6"/></svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer();
}

/**
 * @param {{ paint: number[], rubber: number[], seed: number, lamp: boolean, label: boolean, sheet: { size: number, label: number[] } }} look
 *   paint 는 몸통의 칠, rubber 는 손잡이 색, lamp 와 label 은 붉은 등과 글자를 쓰는지
 */
export async function buildSledgeTextures({ paint, rubber, seed, lamp, label, sheet }) {
  const [paintSurface, rubberSurface, black, steel, brass, head, lampSurface, decal] = await Promise.all([
    painted(paint, seed),
    plain({ tint: rubber, rough: 0.74, metal: 0, grain: 0.35, wear: 0.3, seed: seed + 2 }),
    plain({ tint: [0.02, 0.022, 0.022], rough: 0.36, metal: 0.6, grain: 0.1, wear: 0.6, seed: seed + 4 }),
    plain({ tint: [0.36, 0.4, 0.38], rough: 0.34, metal: 0.95, grain: 0.06, wear: 0.6, seed: seed + 6 }),
    plain({ tint: [0.5, 0.3, 0.09], rough: 0.32, metal: 0.95, grain: 0.05, wear: 0.4, seed: seed + 8 }),
    battered(seed + 10),
    lamp ? glowing() : undefined,
    label ? drawLabel(sheet) : undefined,
  ]);
  return { paint: paintSurface, rubber: rubberSurface, black, steel, brass, head, ...(lamp && { lamp: lampSurface }), decal };
}
