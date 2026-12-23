// 크로우바의 표면 질감: 벗겨진 붉은 칠, 끝이 닳아 드러난 쇠, 때 묻은 고무 손잡이
import { bake, clamp, drawScratches, layered, mix, noise, smooth } from './texture-tools.mjs';

const HEIGHT = 512;
const AROUND = 38; // 막대 둘레 (화소)

/** 길이 방향으로 많이 눕고 더러 비스듬한 긁힘 */
export const scratches = (width, height, count, seed) => drawScratches(width, height, count, seed, (random) => {
  const angle = (random() - 0.5) * (random() < 0.6 ? 0.6 : 2.8);
  const length = 10 + random() ** 2 * 130;
  return {
    x: random() * width, y: random() * height, dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
    thickness: 0.7 + random() * 1.4, opacity: 0.2 + random() * 0.7,
  };
});

/**
 * 붉은 칠을 한 쇠막대. 가로는 막대의 길이, 세로는 둘레이고 둘레 쪽으로 이음매가 없다
 * @param {{ length: number, tipFirst: boolean, edgesAt: (u: number) => number[] }} layout tipFirst 는 왼쪽이 막대 끝인지
 */
async function paintedBar(width, { length, tipFirst, edgesAt }, seed) {
  const scratch = await scratches(width, HEIGHT, Math.round(width / 14), seed);
  const columns = Array.from({ length: width }, (_, x) => edgesAt((x + 0.5) / width));
  return bake(width, HEIGHT, 1.3, (x, y) => {
    const [u, v] = [(x + 0.5) / width, (y + 0.5) / HEIGHT];
    const along = (u * length) / AROUND; // 둘레를 1 로 본 길이
    const tip = (tipFirst ? u : 1 - u) * length; // 막대 끝에서 잰 거리 (화소)
    const cloud = (f, octaves, shift = 0) => layered(along * f + seed + shift, v * f + shift, octaves, 0, f);
    const blotch = cloud(5, 4, 40);
    const fine = cloud(22, 3, 130);
    const grain = noise(along * 170, v * 170, 0, 170);
    // 모서리에서 떨어진 거리 (화소)
    const edge = Math.min(...columns[x].map((at) => Math.abs(v - at - Math.round(v - at)))) * AROUND;
    const chip = smooth(0.55 * fine + 0.45 * blotch + 0.17 * (1 - smooth(edge, 0, 1.1)), 0.685, 0.725);
    const worn = 1 - smooth(tip + 26 * (blotch - 0.5) + 12 * (fine - 0.5), 13, 24); // 끝은 칠이 다 닳았다
    const bare = clamp(Math.max(chip, worn, 0.75 * scratch(x, y)));
    const rust = smooth(0.5 * cloud(9, 3, 70) + 0.5 * cloud(31, 2, 20), 0.5, 0.68);
    const dirt = smooth(0.6 * cloud(3, 4, 10) + 0.4 * blotch, 0.42, 0.7);
    const paint = [0.225, 0.029, 0.027].map((c) => c * (0.78 + 0.4 * blotch + 0.1 * (grain - 0.5)) * (1 - 0.5 * dirt));
    const shine = 0.75 + 0.5 * fine + 0.5 * (1 - smooth(tip, 0, 5)); // 가장 끝날은 갈려서 밝다
    const steel = [0.115, 0.12, 0.122].map((c, i) => mix(c * shine, [0.12, 0.05, 0.025][i], 0.6 * rust));
    return {
      color: paint.map((c, i) => mix(c, steel[i], bare)),
      ao: 1,
      roughness: clamp(mix(0.42 + 0.2 * (blotch - 0.5) + 0.2 * dirt, 0.42 + 0.3 * rust + 0.15 * (fine - 0.5), bare)),
      metalness: clamp(bare * (0.92 - 0.55 * rust)),
      height: 0.25 * blotch + 0.08 * grain - 0.75 * Math.max(chip, worn) - 0.3 * scratch(x, y) + 0.25 * fine * bare,
    };
  });
}

/** 오톨도톨한 검은 고무. 손때로 군데군데 번들거린다 */
export async function rubber(size, seed) {
  const scratch = await scratches(size, size, 45, seed);
  return bake(size, size, 1.5, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = (f, octaves, shift = 0) => layered(u * f + seed + shift, v * f + shift, octaves, f, f);
    const blotch = cloud(6, 4);
    const drip = layered(u * 34, v * 5 + 9, 3, 34, 5); // 둘레를 따라 흐른 얼룩
    const bump = noise(u * 150, v * 150, 150, 150);
    const pit = smooth(cloud(70, 2, 60), 0.72, 0.9);
    const end = smooth(Math.min(u, 1 - u), 0.02, 0.06);
    const pale = 0.75 + 0.45 * blotch + 0.35 * (drip - 0.5) + 0.16 * (bump - 0.5) + 0.35 * (1 - end) * cloud(24, 2, 30);
    return {
      color: [0.046, 0.05, 0.049].map((c) => c * pale * (1 - 0.45 * pit) + 0.05 * scratch(x, y)),
      ao: 1,
      roughness: clamp(0.74 + 0.25 * (blotch - 0.5) + 0.1 * (bump - 0.5) - 0.08 * scratch(x, y)),
      metalness: 0,
      height: 0.35 * bump + 0.4 * blotch - 0.6 * pit - 0.3 * scratch(x, y),
    };
  });
}

export async function buildCrowbarTextures(tailLayout, hookLayout) {
  const [tail, hook, grip] = await Promise.all([paintedBar(1792, tailLayout, 11), paintedBar(3072, hookLayout, 29), rubber(1024, 7)]);
  return { tail, hook, grip };
}
