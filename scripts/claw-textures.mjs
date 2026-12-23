// 클로 계열의 표면 질감: 테두리가 닳은 칠, 노란 밑칠이 번지며 드러나는 맨 쇠 톱날
import { blend, drawMask, polygon } from './axe-tools.mjs';
import { coated } from './electric-baton-textures.mjs';
import { bake, clamp, drawScratches, layered, mix, smooth } from './texture-tools.mjs';

const WIDTH = 3072;

/**
 * @param {{ region: object, frame: number[][], pockets: number[][][], window: number[][], rivets: number[][] }} layout (화소)
 * @param {{ paint: (px: number, py: number) => number[], pocket: number[], rim: number[], band: number[], bare: number[], wear: number, metal: number, rough: number, seed: number }} look
 *   paint 는 자리마다의 칠, pocket 은 움푹한 자리, rim 은 테두리, band 는 날 위에 번지는 밑칠, bare 는 맨 쇠, wear 는 모서리가 닳은 정도
 */
async function painted({ region, frame, pockets, window, rivets }, look) {
  const { seed } = look;
  const scale = WIDTH / (region.right - region.left);
  const height = Math.round((region.bottom - region.top) * scale);
  const outlines = (style) => [frame, window, ...pockets].map((points) => polygon(points, style)).join('');
  const [hollow, corner, grime, scratchAt] = await Promise.all([
    drawMask(region, WIDTH, pockets.map((points) => polygon(points, 'fill="#fff"')).join('')),
    drawMask(region, WIDTH, outlines('fill="none" stroke="#fff" stroke-width="1.5"'), 0.35),
    drawMask(region, WIDTH, outlines('fill="none" stroke="#fff" stroke-width="2.6"') + rivets.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.9" fill="none" stroke="#fff" stroke-width="1.4"/>`).join(''), 0.8),
    drawScratches(WIDTH, height, 260, seed, (random) => {
      const angle = random() < 0.6 ? (random() - 0.5) * 0.8 : random() * Math.PI;
      const length = 8 + random() ** 3 * 200;
      return { x: random() * WIDTH, y: random() * height, dx: Math.cos(angle) * length, dy: Math.sin(angle) * length, thickness: 0.6 + random() * 1.3, opacity: 0.15 + random() * 0.6 };
    }),
  ]);
  return bake(WIDTH, height, 1.2, (x, y) => {
    const [px, py] = [region.left + (x + 0.5) / scale, region.top + (y + 0.5) / scale];
    const cloud = (size, octaves, shift = 0) => layered(px / size + seed + shift, py / size + shift, octaves);
    const [blotch, fine, chip] = [cloud(24, 4, 30), cloud(2.2, 3, 70), cloud(5, 4, 110)];
    const grain = layered(px * 4 + seed, py / 8, 2);
    const scratch = scratchAt(x, y);
    const low = smooth(hollow(px, py), 0.4, 0.6);
    const dirt = grime(px, py) * low;
    // 날 아래로 갈수록 칠이 닳아 밑칠, 맨 쇠 순으로 드러난다
    const blade = smooth(px, 193, 197);
    const level = py + 5 * (blotch - 0.5) + 2.4 * (fine - 0.5);
    const under = blade * smooth(level, 110.5, 119);
    const steel = blade * smooth(level, 118.5, 126);
    const edge = corner(px, py) * (1 - low) * (1 - blade * smooth(py, 110, 113));
    const nicked = clamp(look.wear * edge * smooth(chip, 0.42, 0.62) + 0.55 * scratch * smooth(chip, 0.45, 0.7));
    const speck = smooth(cloud(2.4, 3, 200), 0.8, 0.84) * (1 - low);
    let color = blend(look.paint(px, py), look.rim, 0.45 * edge);
    color = blend(color, look.pocket, 0.85 * low);
    color = blend(color, look.band, 0.9 * under);
    const bare = Math.max(steel, 0.75 * nicked, 0.6 * speck);
    const tone = 0.8 + 0.34 * blotch + 0.12 * (fine - 0.5) + 0.16 * (grain - 0.5) * steel;
    color = blend(color, look.bare, bare).map((c) => c * tone * (1 - 0.55 * dirt));
    return {
      color, ao: 1,
      roughness: clamp(mix(look.rough + 0.14 * low, 0.3 + 0.16 * (grain - 0.5), bare) + 0.18 * (blotch - 0.5) + 0.2 * dirt),
      metalness: clamp(mix(look.metal, 0.92, bare) - 0.2 * dirt),
      height: 0.2 * blotch + 0.12 * fine - 0.4 * nicked - 0.2 * scratch + 0.12 * grain * steel,
    };
  });
}

export async function buildClawTextures(layout, look) {
  const [paint, steel] = await Promise.all([
    painted(layout, look),
    coated({ tint: [0.12, 0.125, 0.115], rough: 0.36, metal: 0.9, grain: 0.06, wear: 0.6, seed: look.seed + 4 }),
  ]);
  return { paint, steel };
}
