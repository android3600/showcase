// 단검의 표면 질감 만들기: 외부 이미지 없이 잡음과 선으로 그린다
// 재질마다 색, ORM(틈새 그림자·거칠기·금속성), 노멀맵 세 장을 만든다
import { bake, clamp, drawScratches, layered, mix, noise, smooth } from './texture-tools.mjs';

/** 닳은 강철. 가로는 날에서 날까지, 세로는 가드(위)에서 끝(아래)까지 */
async function steel() {
  const width = 512;
  const height = 2048;
  const scratches = await drawScratches(width, height, 330, 7, (random) => {
    const long = random() < 0.25;
    const angle = (random() - 0.5) * (long ? 0.5 : 2.4) + Math.PI / 2;
    const length = long ? 120 + random() * 380 : 20 + random() * 90;
    return {
      x: random() * width, y: random() * height,
      dx: Math.cos(angle) * length * 0.55, dy: Math.sin(angle) * length,
      thickness: 0.6 + random() * 1.1, opacity: 0.2 + random() * 0.7,
    };
  });

  return bake(width, height, 0.75, (x, y) => {
    const across = Math.abs(x / width - 0.5) * 2; // 0 = 중앙 능선, 1 = 날
    const along = y / height;
    const brushed = noise(x * 0.9, y * 0.018) * 0.6 + noise(x * 0.35, y * 0.007 + 40) * 0.4;
    const cloud = layered(x / 95, y / 150, 4);
    const stain = smooth(layered(x / 60 + 9, y / 75 + 3, 4), 0.6, 0.82);
    const pits = smooth(noise(x / 5.5, y / 5.5), 0.8, 0.95) * smooth(cloud, 0.48, 0.66);
    const root = Math.exp(-along / 0.07); // 가드 쪽에 낀 때
    const edge = smooth(across, 0.8, 0.86); // 숫돌로 갈아 낸 날
    const nick = edge * smooth(noise(3, y / 9), 0.72, 0.9) * smooth(across, 0.9, 1);
    const scratch = scratches(x, y);

    const dirt = clamp(stain * 0.3 + root * 0.6 + pits * 0.35) * (1 - edge * 0.75);
    const base = 0.56 + 0.08 * (cloud - 0.5) + 0.07 * (brushed - 0.5) + 0.1 * edge + 0.1 * scratch;
    const tint = [0.965, 0.985, 1];
    const rust = [0.17, 0.145, 0.125];
    return {
      color: tint.map((t, c) => mix(base * t, rust[c], dirt * 0.7)),
      ao: 1 - 0.75 * Math.exp(-along / 0.018),
      roughness: 0.27 + 0.12 * (cloud - 0.5) + 0.12 * (brushed - 0.5) + 0.34 * dirt + 0.12 * scratch - 0.08 * edge,
      metalness: 1 - 0.2 * dirt,
      height: 0.14 * brushed - 0.75 * scratch - 0.7 * pits + 0.35 * cloud - 0.2 * nick,
    };
  });
}

/** 어두운 나무. 가로는 둘레, 세로는 폼멜(위)에서 가드(아래)까지. groove(t) 는 고리 홈의 깊이 */
async function wood(groove) {
  const width = 1024;
  const height = 1024;
  return bake(width, height, 2.2, (x, y) => {
    const t = 1 - y / height;
    // 둘레 방향으로 이어지도록 가로 간격을 반복시킨다
    const wave = layered((x / width) * 6, t * 2.2, 3, 6) * 0.05;
    const grain = layered((x / width + wave) * 44, t * 3.2, 4, 44);
    const pore = smooth(noise((x / width) * 210, t * 15, 210), 0.72, 0.92);
    const worn = smooth(layered((x / width) * 5, t * 5 + 7, 3, 5), 0.42, 0.7); // 손때로 반들반들한 곳
    const g = groove(t);
    const end = Math.exp(-t / 0.035) + Math.exp(-(1 - t) / 0.035);

    const dark = [0.028, 0.014, 0.008];
    const light = [0.125, 0.062, 0.033];
    const amount = clamp(smooth(grain, 0.25, 0.75) * 0.85 + 0.25 * worn - 0.35 * pore) * (1 - 0.8 * g);
    return {
      color: dark.map((d, c) => mix(d, light[c], amount)),
      ao: (1 - 0.7 * g) * (1 - 0.6 * clamp(end)),
      roughness: 0.68 - 0.24 * worn + 0.15 * pore + 0.12 * (1 - grain) + 0.15 * g,
      metalness: 0,
      height: 0.9 * grain - 0.9 * pore,
    };
  });
}

/** 두드려 만든 어두운 철. 사방으로 반복된다 */
async function iron() {
  const size = 512;
  const scratches = await drawScratches(size, size, 70, 21, (random) => {
    const angle = random() * Math.PI;
    const length = 15 + random() * 70;
    return {
      x: random() * size, y: random() * size,
      dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
      thickness: 0.6 + random() * 0.9, opacity: 0.2 + random() * 0.6,
    };
  });
  return bake(size, size, 1.5, (x, y) => {
    const u = x / size;
    const v = y / size;
    const dent = layered(u * 7, v * 7, 2, 7, 7);
    const cloud = layered(u * 4 + 5, v * 4 + 2, 4, 4, 4);
    const grit = noise(u * 128, v * 128, 128, 128);
    const patina = smooth(cloud, 0.48, 0.68);
    const scratch = scratches(x, y);
    const base = 0.27 + 0.12 * (dent - 0.5) + 0.14 * scratch;
    return {
      color: [1, 0.97, 0.93].map((k, c) => mix(base * k, [0.11, 0.09, 0.075][c], patina * 0.4)),
      ao: 1,
      roughness: 0.4 + 0.14 * patina + 0.12 * (grit - 0.5) - 0.1 * scratch,
      metalness: 1 - 0.12 * patina,
      height: 2 * dent + 0.22 * grit - 0.5 * scratch,
    };
  });
}

/** @param {(t: number) => number} groove 손잡이 홈의 깊이 (0~1) */
export async function buildDaggerTextures(groove) {
  const [steelMaps, woodMaps, ironMaps] = await Promise.all([steel(), wood(groove), iron()]);
  return { steel: steelMaps, wood: woodMaps, iron: ironMaps };
}
