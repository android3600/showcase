// 신화 크로우바의 표면 질감: 검게 그을린 납작한 끝, 닳은 붉은 칠, 갈아 낸 은빛 갈고리
import { bake, clamp, layered, mix, noise, smooth } from './texture-tools.mjs';
import { scratches } from './crowbar-textures.mjs';

const [WIDTH, HEIGHT] = [4096, 512];
const AROUND = 38; // 막대 둘레 (화소)

/**
 * 쇠막대 전체를 편 질감. 가로는 막대의 길이, 세로는 둘레이고 둘레 쪽으로 이음매가 없다
 * @param {{ length: number, from: number, to: number, edgesAt: (u: number) => number[] }} layout from, to 는 칠이 덮은 구간 (화소)
 */
async function bar({ length, from, to, edgesAt }) {
  const scratch = await scratches(WIDTH, HEIGHT, 300, 17);
  const columns = Array.from({ length: WIDTH }, (_, x) => edgesAt((x + 0.5) / WIDTH));
  return bake(WIDTH, HEIGHT, 1.3, (x, y) => {
    const [u, v] = [(x + 0.5) / WIDTH, (y + 0.5) / HEIGHT];
    const at = u * length;
    const along = at / AROUND; // 둘레를 1 로 본 길이
    const cloud = (f, octaves, shift = 0) => layered(along * f + 5 + shift, v * f + shift, octaves, 0, f);
    const blotch = cloud(4, 4, 40);
    const fine = cloud(22, 3, 130);
    const grain = noise(along * 170, v * 170, 0, 170);
    const brushed = layered(along * 5, v * 150, 2, 0, 150);
    const edge = Math.min(...columns[x].map((e) => Math.abs(v - e - Math.round(v - e)))) * AROUND;
    const ridge = 1 - smooth(edge, 0, 1);

    // 칠의 왼쪽 끝은 번지고, 오른쪽 끝은 띠를 두른 듯 곧다
    const painted = smooth(at + 7 * (blotch - 0.5) + 4 * (fine - 0.5), from - 1.2, from + 1.2) * (1 - smooth(at, to - 0.25, to + 0.25));
    const chip = smooth(0.5 * fine + 0.5 * blotch + 0.19 * ridge, 0.7, 0.74);
    const cover = painted * (1 - clamp(Math.max(chip, 0.6 * scratch(x, y))));

    const streak = smooth(layered(along * 1.6 + 70, v * 9, 3, 0, 9), 0.45, 0.75); // 길게 바랜 자국
    const dirt = smooth(cloud(3, 4, 10), 0.45, 0.72);
    const paint = [0, 1, 2].map((i) => mix([0.2, 0.05, 0.034][i], [0.2, 0.095, 0.035][i], streak) * (0.78 + 0.45 * blotch + 0.1 * (grain - 0.5)) * (1 - 0.4 * dirt));

    const bright = smooth(at, to - 1, to); // 갈고리 쪽은 갈아서 밝다
    const tipShine = 1 - smooth(at + 10 * (fine - 0.5), 3, 12); // 끌처럼 갈린 왼쪽 날
    const rust = smooth(0.5 * cloud(9, 3, 70) + 0.5 * cloud(31, 2, 20), 0.54, 0.7) * (1 - 0.75 * bright);
    const shine = 0.8 + 0.3 * blotch + 0.22 * (brushed - 0.5);
    const steel = [[0.062, 0.4], [0.066, 0.41], [0.068, 0.42]].map(([dark, light], i) => {
      const base = mix(dark, light, Math.max(bright, 0.55 * tipShine, 0.45 * painted, 0.3 * ridge)) * shine;
      return mix(base, [0.1, 0.045, 0.025][i], 0.45 * rust);
    });
    const line = Math.exp(-(((at - to) / 0.5) ** 2)); // 칠이 끝나는 자리의 어두운 턱
    return {
      color: steel.map((c, i) => mix(c, paint[i], cover) * (1 - 0.6 * line)),
      ao: 1,
      roughness: clamp(mix(mix(0.46, 0.3, bright) + 0.16 * (blotch - 0.5) + 0.12 * (brushed - 0.5) + 0.25 * rust, 0.46 + 0.2 * (blotch - 0.5) + 0.2 * dirt, cover)),
      metalness: clamp((1 - cover) * (0.95 - 0.4 * rust)),
      height: 0.7 * cover + 0.22 * blotch + 0.08 * grain - 0.3 * scratch(x, y) - 0.6 * line,
    };
  });
}

export async function buildIconicCrowbarTextures(layout) {
  return { bar: await bar(layout) };
}
