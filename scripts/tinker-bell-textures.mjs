// 팅커벨의 표면 질감: 때 묻은 노란 손잡이, 빨간 뚜껑, 검은 수지와 회색 쇠
import { coated } from './electric-baton-textures.mjs';
import { bake, clamp, drawScratches, layered, mix, smooth } from './texture-tools.mjs';

const YELLOW = [0.36, 0.175, 0.006];
const PALE = [0.68, 0.5, 0.13]; // 모서리가 닳아 드러난 밝은 칠
const GRIME = [0.07, 0.042, 0.012];

/**
 * 손잡이 전체를 펴 놓은 노란 칠. 가로는 길이, 세로는 둘레다. 골에는 때가 끼고 튀어나온 곳은 닳았다
 * @param {{ left: number, right: number, seams: number[], reliefAt: (px: number, angle: number) => { worn: number, deep: number } }} layout
 *   seams 는 길게 난 이음선의 방향(각도), reliefAt 은 자리마다 닳은 정도와 파인 정도(0~1)
 */
async function gripPaint({ left, right, seams, reliefAt }) {
  const [WIDTH, HEIGHT] = [2048, 768];
  const scratch = await drawScratches(WIDTH, HEIGHT, 150, 53, (random) => {
    const [angle, length] = [random() * Math.PI, 8 + random() ** 2 * 60];
    return {
      x: random() * WIDTH, y: random() * HEIGHT, dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
      thickness: 0.6 + random(), opacity: 0.15 + random() * 0.55,
    };
  });
  return bake(WIDTH, HEIGHT, 1.3, (x, y) => {
    const px = mix(left, right, (x + 0.5) / WIDTH);
    const angle = ((y + 0.5) / HEIGHT) * 2 * Math.PI;
    const [a, v] = [(px - left) / 50, y / HEIGHT];
    const cloud = (f, octaves, shift) => layered(a * f + shift, v * f + shift, octaves, 0, f);
    const [blotch, fine] = [cloud(6, 4, 10), cloud(34, 3, 60)];
    const { worn, deep } = reliefAt(px, angle);
    const seam = 1 - smooth(Math.min(...seams.map((at) => Math.abs(Math.sin((angle - at) / 2)) * 2)), 0.02, 0.06);
    const dirt = clamp(Math.max(deep * (0.65 + 0.5 * fine), 0.9 * seam, 0.55 * smooth(cloud(9, 4, 40), 0.56, 0.78)));
    const bare = clamp(worn * smooth(fine + 0.35 * worn, 0.35, 0.75) + 0.4 * scratch(x, y)) * (1 - seam);
    const tone = 0.76 + 0.44 * blotch;
    return {
      color: YELLOW.map((c, i) => mix(mix(c * tone, PALE[i], 0.75 * bare), GRIME[i], 0.8 * dirt)),
      ao: 1,
      roughness: clamp(0.46 + 0.2 * (blotch - 0.5) + 0.25 * dirt - 0.06 * bare),
      metalness: 0.04,
      height: 0.3 * blotch - 1.4 * seam - 0.3 * scratch(x, y),
    };
  });
}

export async function buildTinkerBellTextures(grip) {
  const [paint, yellow, red, black, iron, steel] = await Promise.all([
    gripPaint(grip),
    coated({ tint: [0.33, 0.16, 0.007], rough: 0.46, metal: 0.05, grain: 0.06, wear: 0.4, seed: 5 }),
    coated({ tint: [0.13, 0.008, 0.01], rough: 0.42, metal: 0.05, grain: 0.1, wear: 0.22, seed: 11 }),
    coated({ tint: [0.02, 0.021, 0.022], rough: 0.5, metal: 0.1, grain: 0.16, wear: 0.25, seed: 19 }),
    coated({ tint: [0.085, 0.092, 0.09], rough: 0.44, metal: 0.7, grain: 0.1, wear: 0.7, seed: 31 }),
    coated({ tint: [0.55, 0.55, 0.53], rough: 0.3, metal: 0.95, grain: 0.05, wear: 0.6, seed: 43 }),
  ]);
  return { paint, yellow, red, black, iron, steel };
}
