// 강철 파이프의 표면 질감: 바랜 아연 도금, 때 묻은 손잡이 쪽 관, 닳아 드러난 쇠
import { bake, clamp, drawScratches, layered, mix, noise, smooth } from './texture-tools.mjs';

const [WIDTH, HEIGHT] = [1536, 768];

/** 길이 방향으로 많이 눕고 더러 비스듬한 긁힘 */
const scratches = (count, seed) => drawScratches(WIDTH, HEIGHT, count, seed, (random) => {
  const angle = (random() - 0.5) * (random() < 0.7 ? 0.5 : 2.6);
  const length = 14 + random() ** 2 * 170;
  return {
    x: random() * WIDTH, y: random() * HEIGHT, dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
    thickness: 0.7 + random() * 1.5, opacity: 0.2 + random() * 0.7,
  };
});

/**
 * 관을 한 바퀴 두르는 질감. 가로는 관의 길이, 세로는 둘레이고 양쪽 다 이음매가 없다
 * @param {{ tint: number[], rough: number, grime: number, rust: number, wear: number, seed: number }} look
 *   grime 은 때, rust 는 녹, wear 는 긁혀서 드러난 쇠의 정도 (0~1)
 */
async function pipeSteel({ tint, rough, grime, rust, wear, seed }) {
  const scratch = await scratches(90, seed);
  return bake(WIDTH, HEIGHT, 1.3, (x, y) => {
    const [u, v] = [(2 * x) / WIDTH, y / HEIGHT];
    // f 는 둘레 한 바퀴에 들어가는 덩어리 수. 자리를 옮겨 표면마다 얼룩이 다르게 한다
    const cloud = (f, octaves, shift = 0) => layered(u * f + seed + shift, v * f + shift, octaves, 2 * f, f);
    const broad = cloud(3, 4);
    const blotch = cloud(9, 4, 40);
    const drawn = layered(u * 5, v * 150, 2, 10, 150); // 관을 뽑을 때 생긴 결
    const grain = noise(u * 300, v * 300, 600, 300);
    const pit = smooth(cloud(74, 2, 90), 0.76, 0.9);
    const dirt = grime * smooth(0.6 * broad + 0.4 * blotch, 0.42, 0.68);
    const rusty = rust * smooth(0.55 * cloud(4, 4, 70) + 0.45 * cloud(26, 3, 20), 0.54, 0.68);
    const bare = wear * Math.max(scratch(x, y), 0.8 * smooth(cloud(17, 3, 130), 0.68, 0.78));
    const base = 0.8 + 0.28 * blotch + 0.06 * (drawn - 0.5) + 0.08 * (grain - 0.5);
    const brown = [0.13, 0.062, 0.03];
    return {
      color: tint.map((c, i) => mix(mix(c * base * (1 - 0.6 * dirt) * (1 - 0.5 * pit), brown[i], 0.75 * rusty), 0.5, 0.6 * bare)),
      ao: 1,
      roughness: clamp(rough + 0.22 * (blotch - 0.5) + 0.14 * dirt + 0.25 * rusty + 0.06 * (grain - 0.5) - 0.16 * bare),
      metalness: clamp(0.9 - 0.35 * dirt - 0.7 * rusty),
      height: 0.6 * blotch + 0.03 * drawn + 0.1 * grain - 0.7 * pit + 0.35 * rusty - 0.35 * scratch(x, y),
    };
  });
}

export async function buildSteelPipeTextures() {
  const [handle, steel, fitting, edge] = await Promise.all([
    pipeSteel({ tint: [0.088, 0.097, 0.094], rough: 0.5, grime: 0.8, rust: 0.45, wear: 0.4, seed: 11 }),
    pipeSteel({ tint: [0.3, 0.315, 0.305], rough: 0.46, grime: 0.6, rust: 0.4, wear: 0.5, seed: 23 }),
    pipeSteel({ tint: [0.42, 0.435, 0.435], rough: 0.37, grime: 0.45, rust: 0.25, wear: 0.5, seed: 37 }),
    pipeSteel({ tint: [0.62, 0.64, 0.64], rough: 0.3, grime: 0.2, rust: 0.1, wear: 0.6, seed: 53 }),
  ]);
  return { handle, steel, fitting, edge };
}
