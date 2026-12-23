// 카나보의 표면 질감: 모서리가 닳은 검은 쇠, 엇갈려 엮은 손잡이 끈, 반들거리는 쇠붙이
import { batScratches, createSpots, HEIGHT, WIDTH } from './baseball-bat-textures.mjs';
import { boltMetal } from './baseball-bat-xmod2-textures.mjs';
import { bake, clamp, layered, mix, smooth } from './texture-tools.mjs';

/** 팔각 몸통. flat 은 축에서 평평한 면까지의 거리 */
async function forged(headAt, flat) {
  const spotAt = createSpots(headAt);
  const scratch = await batScratches(260, 61, 0.2);
  const corner = Math.PI / 4;
  return bake(WIDTH, HEIGHT, 1.3, (x, y) => {
    const { px, r, v, angle } = spotAt(x, y);
    const cloud = (f, octaves, shift) => layered((px / 66) * f + shift, v * f + shift, octaves, 0, f);
    const end = px > 340 ? 1 - smooth(r, 8.6, 10.6) : 0;
    const flatNoise = (size, octaves) => layered((r * Math.sin(angle)) / size + 50, (r * Math.cos(angle)) / size + 50, octaves);
    const blotch = mix(cloud(5, 4, 10), flatNoise(13, 4), end);
    const fine = mix(cloud(28, 3, 60), flatNoise(2.4, 3), end);
    const turn = Math.abs(angle - Math.round(angle / corner) * corner);
    const plane = flat / Math.cos(turn); // 이 방향에서 깎인 면까지의 거리
    const ridge = 1 - smooth(Math.abs(turn - corner / 2) * r, 0.25, 1.1);
    const rim = 1 - smooth(Math.abs(r - Math.min(plane, 10.92)), 0.05, 0.32); // 뿔과 면이 만나는 테두리
    const cut = r > 10.92 ? 0 : rim;
    const tip = smooth(px, 352, 356);
    const worn = clamp((0.95 * ridge * smooth(r, 10.3, 10.9) + 0.9 * cut) * smooth(fine, 0.28, 0.62) + 0.65 * tip * smooth(fine, 0.2, 0.6) + 0.55 * scratch(x, y) * (1 - end)
      + 0.32 * (1 - end) * smooth(0.75 * cloud(60, 2, 140) + 0.25 * blotch, 0.6, 0.74));
    const cold = smooth(px, 215, 345); // 끝으로 갈수록 푸르스름하다
    const base = [mix(0.062, 0.062, cold), mix(0.051, 0.075, cold), mix(0.047, 0.073, cold)];
    const grime = smooth(cloud(3, 4, 90), 0.45, 0.7);
    return {
      color: base.map((c, i) => mix(c * (0.75 + 0.5 * blotch) * (1 - 0.35 * grime), [0.32, 0.31, 0.295][i], 0.6 * worn)),
      ao: 1,
      roughness: clamp(0.5 + 0.2 * (blotch - 0.5) + 0.14 * grime - 0.14 * worn),
      metalness: clamp(0.85 - 0.3 * grime),
      height: 0.5 * blotch + 0.35 * fine - 0.4 * scratch(x, y) * (1 - end),
    };
  });
}

/** 두 갈래 끈을 엇갈려 엮은 손잡이. 가로는 손잡이의 길이, 세로는 둘레다 */
function braid() {
  const [width, height] = [2048, 768];
  const [along, around] = [52, 18]; // 길이와 둘레에 들어가는 끈의 수
  return bake(width, height, 2, (x, y) => {
    const [u, v] = [(x + 0.5) / width, (y + 0.5) / height];
    const [a, b] = [(u * along + v * around) / 2, (u * along - v * around) / 2];
    const [i, j] = [Math.floor(a), Math.floor(b)];
    const over = (((i + j) % 2) + 2) % 2 === 0; // 위로 지나가는 끈
    const [across, run] = over ? [a - i, b - j] : [b - j, a - i];
    const dome = Math.sin(Math.PI * across) ** 0.6;
    const arch = Math.sin(Math.PI * run) ** 0.5;
    const thread = 0.5 + 0.5 * Math.sin(2 * Math.PI * (across * 5 + run * 1.5));
    const high = dome * (0.45 + 0.55 * arch);
    const blotch = layered(u * 14, v * 5, 4, 0, 5);
    const dust = smooth(blotch, 0.5, 0.75);
    return {
      color: [0.032, 0.034, 0.037].map((c) => c * (0.25 + 0.95 * high) * (0.75 + 0.35 * thread) * (0.8 + 0.4 * blotch) + 0.022 * dust * high),
      ao: clamp(0.35 + 0.75 * high),
      roughness: clamp(0.6 + 0.15 * (1 - high) + 0.12 * dust - 0.08 * thread),
      metalness: 0,
      height: 3.2 * high + 0.35 * thread,
    };
  });
}

export async function buildKanaboTextures(headAt, flat) {
  const [head, wrap, stud, steel] = await Promise.all([
    forged(headAt, flat),
    braid(),
    boltMetal({ tint: [0.075, 0.072, 0.07], worn: [0.42, 0.41, 0.39], rough: 0.46, seed: 71 }),
    boltMetal({ tint: [0.12, 0.12, 0.125], worn: [0.5, 0.5, 0.5], rough: 0.24, seed: 83 }),
  ]);
  return { head, wrap, stud, steel };
}
