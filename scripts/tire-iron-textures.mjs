// 타이어 아이언의 표면 질감: 기름때 낀 검은 쇠, 닳아 드러난 끝과 모서리, 때 묻은 고무 손잡이
import { rubber, scratches } from './crowbar-textures.mjs';
import { bake, clamp, layered, mix, noise, smooth } from './texture-tools.mjs';

const HEIGHT = 512;

/**
 * 오래 쓴 쇠막대. 가로는 길이, 세로는 둘레이고 둘레 쪽으로 이음매가 없다
 * @param {{ length: number, edgesAt: (u: number) => number[] }} layout
 * @param {{ around: number, tint: number[], seed: number, wearAt: (along: number) => number }} look
 *   around 는 둘레(화소), wearAt 은 막대 처음부터 잰 거리(화소)마다 산화막이 닳은 정도 (0~1), lightAt 은 그 자리의 밝기
 */
async function oldSteel(width, { length, edgesAt }, { around, tint, seed, wearAt, lightAt = () => 1 }) {
  const scratch = await scratches(width, HEIGHT, Math.round(width / 16), seed);
  const columns = Array.from({ length: width }, (_, x) => edgesAt((x + 0.5) / width));
  return bake(width, HEIGHT, 1.3, (x, y) => {
    const [u, v] = [(x + 0.5) / width, (y + 0.5) / HEIGHT];
    const along = (u * length) / around; // 둘레를 1 로 본 길이
    const cloud = (f, octaves, shift = 0) => layered(along * f + seed + shift, v * f + shift, octaves, 0, f);
    const broad = cloud(3, 4, 10);
    const blotch = cloud(6, 4, 40);
    const fine = cloud(24, 3, 130);
    const grain = noise(along * 170, v * 170, 0, 170);
    const pit = smooth(cloud(60, 2, 90), 0.74, 0.9);
    // 모서리에서 떨어진 거리 (화소). 둥근 곳은 모서리가 없어 무한대다
    const edge = Math.min(...columns[x].map((at) => Math.abs(v - at - Math.round(v - at)))) * around;
    const rubbed = (1 - smooth(edge, 0, 1.2)) * smooth(0.5 * fine + 0.5 * blotch, 0.4, 0.62);
    const worn = smooth(wearAt(u * length) + 0.9 * (blotch - 0.5) + 0.5 * (fine - 0.5), 0.35, 0.75);
    const bare = clamp(Math.max(0.75 * rubbed, worn, 0.6 * scratch(x, y)));
    const rust = smooth(0.5 * cloud(8, 3, 70) + 0.5 * cloud(29, 2, 20), 0.62, 0.78);
    const grease = smooth(0.6 * broad + 0.4 * blotch, 0.44, 0.68);
    const base = (0.84 + 0.32 * blotch + 0.1 * (grain - 0.5)) * (1 - 0.45 * grease) * (1 - 0.4 * pit);
    const light = lightAt(u * length);
    const steel = [0.3, 0.3, 0.285].map((c) => c * (0.75 + 0.5 * fine));
    return {
      color: tint.map((c, i) => mix(mix(c * base, [0.1, 0.05, 0.026][i], 0.45 * rust * (1 - 0.6 * bare)), steel[i], bare) * light),
      ao: 1,
      roughness: clamp(0.47 + 0.24 * (blotch - 0.5) + 0.22 * rust - 0.08 * grease - 0.1 * bare + 0.06 * (grain - 0.5)),
      metalness: clamp(0.88 - 0.55 * rust * (1 - bare) - 0.25 * grease),
      height: 0.45 * blotch + 0.09 * grain - 0.6 * pit + 0.2 * rust - 0.3 * scratch(x, y),
    };
  });
}

/** @param {Record<'tail' | 'neck' | 'socket', { length: number, edgesAt: (u: number) => number[], lip?: number }>} layouts */
export async function buildTireIronTextures(layouts) {
  const { lip } = layouts.socket;
  const [tail, neck, socket, grip] = await Promise.all([
    // 지렛대로 쓰는 납작한 끝일수록 많이 닳았다
    oldSteel(1536, layouts.tail, { around: 34, tint: [0.088, 0.092, 0.08], seed: 13, wearAt: (along) => 0.75 - along / 42 }),
    oldSteel(2560, layouts.neck, { around: 34, tint: [0.104, 0.108, 0.093], seed: 31, wearAt: () => 0.08 }),
    // 너트에 부딪히는 소켓 입구가 닳았고, 구멍 속은 어둡다
    oldSteel(768, layouts.socket, { around: 58, tint: [0.15, 0.15, 0.138], seed: 47, wearAt: (along) => 0.65 - Math.abs(along - lip) / 6, lightAt: (along) => mix(1, 0.06, smooth(along, lip + 1.1, lip + 3.5)) }),
    rubber(1024, 19),
  ]);
  return { tail, neck, socket, grip };
}
