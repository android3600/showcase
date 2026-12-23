// 레이저 계열의 표면 질감: 손잡이부터 날 끝까지 한 장으로 편 금속 칠과 갈아 낸 날
import { bake, clamp, drawScratches, layered, mix, noise, smooth } from './texture-tools.mjs';

const [WIDTH, HEIGHT] = [4096, 512];

/**
 * @param {{ tint: number[], edge: number[], seed: number }} look tint 는 칠, edge 는 갈아 낸 날의 색
 * @param {{ left: number, right: number, top: number, bottom: number }} sheet 질감 한 장이 덮는 자리 (그림의 화소)
 */
export async function buildRazorTextures({ tint, edge, seed }, sheet) {
  const scratch = await drawScratches(WIDTH, HEIGHT, 260, seed, (random) => {
    const angle = (random() - 0.5) * (random() < 0.65 ? 0.5 : 2.6);
    const length = 14 + random() ** 2 * 170;
    return {
      x: random() * WIDTH, y: random() * HEIGHT, dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
      thickness: 0.6 + random() * 1.1, opacity: 0.12 + random() * 0.5,
    };
  });
  const paint = await bake(WIDTH, HEIGHT, 1.2, (x, y) => {
    const px = mix(sheet.left, sheet.right, (x + 0.5) / WIDTH);
    const py = mix(sheet.top, sheet.bottom, (y + 0.5) / HEIGHT);
    const cloud = (f, octaves, shift) => layered((px / 30) * f + seed + shift, (py / 30) * f + shift, octaves);
    const blotch = cloud(3, 4, 10);
    const fine = cloud(34, 3, 60);
    const grain = noise(px * 9, py * 9);
    const onBlade = smooth(px, 115, 119);
    // 갈아 낸 날: 칠이 아래로 갈수록 옅어지다가 맨 끝에서 쇠가 드러난다
    const thin = onBlade * smooth(py + 1.6 * (blotch - 0.5), 103, 109);
    const ground = onBlade * smooth(py + 0.5 * (blotch - 0.5) + 0.3 * (fine - 0.5), 108.6, 109.8);
    const honed = noise(px * 5, py * 0.5);
    const smoky = 0.3 * onBlade * smooth(py, 93, 97) * smooth(px, 135, 175) * (1 - smooth(px, 235, 290));
    const top = 0.35 * smooth(px, 104, 112) * (1 - smooth(py, 81.05, 81.5));
    const worn = clamp((top + 0.22 * smooth(cloud(9, 4, 90), 0.66, 0.85)) * smooth(fine, 0.35, 0.65) + 0.35 * scratch(x, y));
    const tone = 0.8 + 0.4 * blotch + 0.1 * (grain - 0.5);
    const grey = (tint[0] + tint[1] + tint[2]) / 3;
    return {
      color: tint.map((c, i) => {
        const coat = mix(mix(c, grey * 1.1, smoky), 0.5 * edge[i] + 0.4 * c, 0.42 * thin) * tone;
        return mix(mix(coat, 0.35 + 0.5 * c, 0.5 * worn), edge[i] * (0.92 + 0.16 * honed), ground);
      }),
      ao: 1,
      roughness: clamp(mix(0.4 + 0.18 * (blotch - 0.5) + 0.06 * (grain - 0.5), 0.34 + 0.06 * honed, ground) - 0.06 * worn),
      metalness: mix(0.72, 0.6, Math.max(ground, 0.4 * worn)),
      height: 0.3 * blotch + 0.1 * grain * (1 - ground) + 0.04 * honed * ground - 0.35 * scratch(x, y),
    };
  });
  return { paint };
}
