// 일렉트릭 배턴의 표면 질감: 오톨도톨한 회색 손잡이, 검은 수지, 전기로 붉게 달아오른 마디 봉
import sharp from 'sharp';
import { bake, clamp, drawScratches, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

const SIZE = 768;

/**
 * 손잡이와 가드에 쓰는 이음매 없는 표면
 * @param {{ tint: number[], rough: number, metal: number, grain: number, wear: number, seed: number }} look
 *   grain 은 오톨도톨한 정도, wear 는 긁혀서 밝아진 정도
 * @param {(u: number, v: number) => number} [pattern] 새긴 무늬. 질감 한 장(0~1)에서 파인 곳이 0, 솟은 곳이 1. 가장자리가 이어져야 한다
 */
export async function coated({ tint, rough, metal, grain, wear, seed }, pattern) {
  const scratch = await scuffs(SIZE, 70, seed);
  return bake(SIZE, SIZE, 1.2, (x, y) => {
    const [u, v] = [x / SIZE, y / SIZE];
    const cloud = (f, octaves, shift) => layered(u * f + seed + shift, v * f + shift, octaves, f, f);
    const blotch = cloud(5, 4, 10);
    const bead = smooth(noise(u * 290, v * 290, 290, 290), 0.3, 0.8);
    const dust = smooth(cloud(9, 4, 50), 0.52, 0.75);
    const worn = wear * Math.max(scratch(x, y), 0.6 * smooth(cloud(21, 3, 90), 0.66, 0.78));
    const raised = pattern ? pattern(u, v) : 1;
    return {
      color: tint.map((c) => mix(c * (0.8 + 0.35 * blotch + 0.12 * (bead - 0.5) + 0.2 * dust), 0.3, 0.4 * worn) * mix(0.45, 1, raised)),
      ao: 1,
      roughness: clamp(rough + 0.16 * (blotch - 0.5) + 0.1 * dust - 0.15 * worn),
      metalness: metal,
      height: grain * bead + 0.3 * blotch - 0.35 * scratch(x, y) + (pattern ? 3 * raised : 0),
    };
  });
}

/** 모서리가 둥근 네모까지의 거리 (안쪽이 음수) */
const roundedBox = (x, y, halfX, halfY, corner) => {
  const [dx, dy] = [Math.abs(x) - halfX + corner, Math.abs(y) - halfY + corner];
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - corner;
};

/** 봉의 자리마다 전기가 밴 정도 (0~1). high 는 축에서 위로 떨어진 정도(-1~1) */
function chargeAt(px, high) {
  const along = smooth(px, 196, 262) * (1 - smooth(px, 300, 342));
  const low = smooth(high, -0.82, -0.62) * (1 - smooth(high, -0.42, -0.22));
  return along * Math.max(low, 0.55 * smooth(high, 0.7, 0.86));
}

/**
 * 마디 봉 전체를 펴 놓은 질감. 가로는 길이, 세로는 둘레다
 * @param {{ left: number, right: number, panels: { left: number, radius: number }[], seams: { at: number, pull: number }[] }} layout (화소)
 */
async function rodSteel({ left, right, panels, seams }) {
  const [WIDTH, HEIGHT] = [3072, 512];
  const scratch = await drawScratches(WIDTH, HEIGHT, 170, 29, (random) => {
    const angle = (random() - 0.5) * (random() < 0.6 ? 0.4 : 2.4);
    const length = 12 + random() ** 2 * 120;
    return {
      x: random() * WIDTH, y: random() * HEIGHT, dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
      thickness: 0.7 + random() * 1.1, opacity: 0.2 + random() * 0.6,
    };
  });
  const spot = (x, y) => {
    const angle = ((y + 0.5) / HEIGHT) * 2 * Math.PI;
    return { px: mix(left, right, (x + 0.5) / WIDTH), high: Math.sin(angle), side: Math.abs(Math.cos(angle)) };
  };
  const base = await bake(WIDTH, HEIGHT, 1.5, (x, y) => {
    const { px, high, side } = spot(x, y);
    const [a, v] = [(px - left) / 40, y / HEIGHT];
    const cloud = (f, octaves, shift) => layered(a * f + shift, v * f + shift, octaves, 0, f);
    const blotch = cloud(5, 4, 10);
    const fine = cloud(28, 3, 60);
    const brushed = layered(a * 6, v * 160, 2, 0, 160);
    const seam = Math.min(...seams.map(({ at, pull }) => Math.abs(px - at + pull * side)));
    const ring = Math.min(...panels.map((panel) => Math.abs(roundedBox(px - panel.left - 7, high * panel.radius, 7, panel.radius * 0.6, 3.4))));
    const groove = 1 - smooth(ring, 0.12, 0.4);
    const rubbed = Math.max(1 - smooth(seam, 0.3, 1.1), 0.8 * smooth(ring, 0.25, 0.45) * (1 - smooth(ring, 0.5, 0.9)));
    const bare = clamp(rubbed * smooth(fine, 0.25, 0.6) + 0.5 * scratch(x, y));
    const charge = chargeAt(px, high) * (0.7 + 0.5 * blotch);
    const tone = (0.78 + 0.4 * blotch + 0.14 * (brushed - 0.5)) * (1 - 0.75 * groove);
    return {
      color: [0.125, 0.115, 0.108].map((c, i) => mix(mix(c * tone, [0.42, 0.06, 0.15][i], 0.6 * charge * (1 - groove)), [0.46, 0.44, 0.42][i], 0.65 * bare)),
      ao: 1,
      roughness: clamp(0.4 + 0.2 * (blotch - 0.5) + 0.08 * (brushed - 0.5) + 0.25 * groove - 0.1 * bare),
      metalness: clamp(0.88 - 0.5 * groove),
      height: 0.35 * blotch + 0.08 * brushed - 1.6 * groove - 0.3 * scratch(x, y),
    };
  });
  const lit = await bake(WIDTH / 2, HEIGHT / 2, 0, (x, y) => {
    const { px, high } = spot(x * 2, y * 2);
    const charge = chargeAt(px, high) * (0.6 + 0.8 * layered(px / 7, y / 32, 3, 0, 8));
    return { color: [0.11, 0.009, 0.033].map((c) => c * charge), ao: 1, roughness: 1, metalness: 0, height: 0 };
  });
  return { ...base, glow: lit.color };
}

/** 검은 판에 새긴 흐린 글자 */
function drawLabel({ size, label: [left, top, width, height] }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <g fill="#8d9894" fill-opacity="0.75" font-family="DejaVu Sans, sans-serif" font-weight="bold" text-anchor="middle">
      <text x="${left + width / 2}" y="${top + height * 0.68}" font-size="50" letter-spacing="7">STUN BATON</text></g></svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer();
}

export async function buildElectricBatonTextures({ rod, sheet }) {
  const [grip, black, guard, steel, rodSurface, label] = await Promise.all([
    coated({ tint: [0.062, 0.071, 0.067], rough: 0.7, metal: 0.05, grain: 0.42, wear: 0.4, seed: 7 }),
    coated({ tint: [0.017, 0.02, 0.02], rough: 0.52, metal: 0.05, grain: 0.22, wear: 0.25, seed: 19 }),
    coated({ tint: [0.1, 0.11, 0.103], rough: 0.46, metal: 0.75, grain: 0.12, wear: 0.8, seed: 31 }),
    coated({ tint: [0.5, 0.5, 0.48], rough: 0.32, metal: 0.95, grain: 0.05, wear: 0.6, seed: 43 }),
    rodSteel(rod),
    drawLabel(sheet),
  ]);
  return { grip, black, guard, steel, rod: rodSurface, label };
}
