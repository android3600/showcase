// 야구 방망이의 표면 질감: 결이 드러난 나무, 때 묻고 찍힌 굵은 쪽, 밝게 닳은 손잡이 끝
import { bake, clamp, drawScratches, layered, mix, noise, smooth } from './texture-tools.mjs';

export const [WIDTH, HEIGHT] = [3072, 512];

/** 질감 화소마다 방망이 위의 자리를 구한다. angle 은 앞이 0, 위가 90도 */
export function createSpots(batAt) {
  const columns = Array.from({ length: WIDTH }, (_, x) => batAt((x + 0.5) / WIDTH));
  return (x, y) => ({ ...columns[x], v: (y + 0.5) / HEIGHT, angle: ((y + 0.5) / HEIGHT) * 2 * Math.PI });
}

/** 굵은 쪽에 몰린 긁힘 */
export const batScratches = (count, seed, spread = 1) => drawScratches(WIDTH, HEIGHT, count, seed, (random) => {
  const angle = random() * Math.PI;
  const length = 6 + random() ** 2 * 60;
  return {
    x: WIDTH * (1 - random() ** (1 + spread)), y: random() * HEIGHT, dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
    thickness: 0.8 + random() * 1.6, opacity: 0.2 + random() * 0.7,
  };
});

/**
 * 나무 몸통. 나이테를 통나무 속까지 이어지는 무늬로 계산해, 옆면의 결과 끝면의 나이테가 맞물린다
 * @param {(u: number) => { px: number, r: number }} batAt
 * @param {{ px: number, angle: number, radius: number }[]} [holes] 볼트가 박혀 눌리고 때가 낀 자리 (angle 은 도)
 */
export async function wood(batAt, holes = []) {
  const spotAt = createSpots(batAt);
  const scratch = await batScratches(190, 17);
  return bake(WIDTH, HEIGHT, 1.4, (x, y) => {
    const { px, r, v, angle } = spotAt(x, y);
    const [up, side] = [r * Math.sin(angle), r * Math.cos(angle)];
    const cloud = (f, octaves, shift) => layered((px / 70) * f + shift, v * f + shift, octaves, 0, f);
    const end = 1 - smooth(r, 8.6, 10.6); // 양 끝면에 가까운 정도
    const cap = px < 100 ? (px < 33.2 ? end : 0) : px > 346 ? end : 0;
    // 나무 속심에서 떨어진 거리. 자리마다 조금씩 휜다
    const ring = Math.hypot(up + 26, side - 13) + 2.6 * noise(px / 58, 3.1) + 0.7 * noise(px / 17, up / 9 + 40);
    const year = (ring / 1.55) % 1;
    const late = smooth(year, 0.35, 0.92) * (1 - smooth(year, 0.93, 1)); // 나이테의 짙은 줄
    const fiber = layered(px / 9, v * 150, 3, 0, 150);
    const pore = smooth(layered(px / 3.6, v * 210, 2, 0, 210), 0.68, 0.84) * (1 - cap);
    // 둘레로 감은 무늬는 끝면 가운데로 몰려 부챗살이 되므로, 끝면은 평평하게 펴서 그린다
    const flat = (size, octaves) => layered(up / size + 50, side / size + 50, octaves);
    const blotch = mix(cloud(5, 4, 10), flat(14, 4), cap);
    const fine = mix(cloud(26, 3, 60), flat(2.7, 3), cap);
    const thick = smooth(px, 165, 260);
    const knob = 1 - smooth(px, 38, 44);
    const dirt = clamp(smooth(blotch, 0.42, 0.72) * (0.35 + 0.65 * thick) + 0.35 * thick) * (1 - 0.8 * knob);
    const dent = thick * (1 - cap) * smooth(0.62 * layered(px / 5.5, v * 34, 2, 0, 34) + 0.38 * blotch, 0.61, 0.75);
    const hole = holes.reduce((most, at) => {
      const turn = angle - (at.angle * Math.PI) / 180;
      const away = Math.hypot(px - at.px, r * (turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI))));
      return Math.max(most, 1 - smooth(away + 2.4 * (fine - 0.5), at.radius, at.radius + 2.6));
    }, 0);
    const tone = 1.14 - 0.5 * late + 0.5 * (fiber - 0.5) * (1 - cap) + 0.3 * (blotch - 0.5);
    const clean = [mix(0.21, 0.42, knob), mix(0.122, 0.265, knob), mix(0.056, 0.115, knob)];
    const dark = clamp(0.5 * dirt * (0.7 + 0.6 * fiber) + 0.36 * dent + 0.4 * pore + 0.72 * hole);
    const line = scratch(x, y) * (0.3 + 0.7 * thick) * (1 - cap);
    return {
      color: clean.map((c, i) => mix(mix(c * tone, [0.034, 0.025, 0.016][i], dark), [0.3, 0.2, 0.11][i], 0.35 * line)),
      ao: 1,
      roughness: clamp(0.56 + 0.14 * dirt + 0.16 * (fine - 0.5) - 0.12 * knob + 0.1 * line),
      metalness: 0,
      height: 0.55 * fiber * (1 - cap) - 0.35 * late - 0.6 * pore - 1.3 * dent - 0.6 * line - 1.1 * hole,
    };
  });
}

export const buildBaseballBatTextures = async (batAt) => ({ body: await wood(batAt) });
