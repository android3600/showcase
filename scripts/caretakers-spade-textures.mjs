// 관리인의 삽의 표면 질감: 때 묻은 나무 자루, 녹슨 쇠, 흙이 말라붙고 날 끝만 갈린 삽날
import { bake, clamp, drawScratches, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

/** 결이 가로로 흐르는 나무. 가로는 길이, 세로는 둘레다 */
async function timber({ width, tint, dark, dirty, seed }) {
  const height = 256;
  const scratch = await drawScratches(width, height, Math.round(width / 22), seed, (random) => {
    const angle = (random() - 0.5) * (random() < 0.7 ? 0.25 : 2);
    const length = 10 + random() ** 2 * 120;
    return {
      x: random() * width, y: random() * height, dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
      thickness: 0.6 + random(), opacity: 0.2 + random() * 0.5,
    };
  });
  const long = width / height; // 둘레를 1 로 본 길이
  return bake(width, height, 1.4, (x, y) => {
    const [a, v] = [(x / width) * long, y / height];
    const cloud = (f, octaves, shift = 0) => layered(a * f + seed + shift, v * f + shift, octaves, 0, f);
    const drift = 0.1 * layered(a * 1.2 + seed, v * 2, 2, 0, 2);
    const vein = layered(a * 1.5 + seed, (v + drift) * 14, 3, 0, 14);
    const fiber = layered(a * 5, v * 90, 2, 0, 90);
    const crack = smooth(layered(a * 2.2 + 40, v * 46, 2, 0, 46), 0.74, 0.82);
    const grime = dirty * smooth(0.6 * cloud(2, 4, 10) + 0.4 * cloud(9, 3, 50), 0.42, 0.68);
    const moss = dirty * smooth(cloud(3, 4, 80), 0.52, 0.72);
    const worn = 0.6 * scratch(x, y);
    const tone = (0.72 + 0.4 * (fiber - 0.5) + 0.35 * cloud(4, 3, 30)) * (1 - 0.55 * grime) * (1 - 0.65 * crack);
    return {
      color: tint.map((c, i) => mix(mix(mix(c, dark[i], smooth(vein, 0.4, 0.66)), [0.075, 0.08, 0.03][i], 0.45 * moss) * tone, c * 1.5, 0.35 * worn)),
      ao: 1,
      roughness: clamp(0.72 + 0.2 * (fiber - 0.5) + 0.12 * grime - 0.12 * worn),
      metalness: 0,
      height: 0.35 * fiber + 0.3 * vein - 0.9 * crack - 0.3 * scratch(x, y),
    };
  });
}

/** 녹이 덮인 검은 쇠 */
async function rusted(seed) {
  const size = 768;
  const scratch = await scuffs(size, 60, seed);
  return bake(size, size, 1.5, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = (f, octaves, shift = 0) => layered(u * f + seed + shift, v * f + shift, octaves, f, f);
    const blotch = cloud(5, 4, 10);
    const fine = cloud(30, 3, 60);
    const rust = smooth(0.55 * cloud(7, 4, 30) + 0.45 * fine, 0.46, 0.62);
    const pit = smooth(cloud(70, 2, 90), 0.78, 0.95);
    const bare = 0.8 * scratch(x, y);
    const tone = (0.7 + 0.5 * blotch + 0.3 * (fine - 0.5)) * (1 - 0.4 * pit);
    return {
      color: [0.075, 0.066, 0.055].map((c, i) => mix(mix(c, [0.105, 0.048, 0.024][i], 0.75 * rust) * tone, 0.3, 0.6 * bare)),
      ao: 1,
      roughness: clamp(0.56 + 0.25 * rust + 0.2 * (blotch - 0.5) - 0.15 * bare),
      metalness: clamp(0.75 - 0.5 * rust + 0.3 * bare),
      height: 0.3 * blotch + 0.3 * fine * rust - 0.7 * pit - 0.3 * scratch(x, y),
    };
  });
}

/** 점에서 닫힌 다각형 테두리까지의 거리. sides 는 [시작점, 끝점] 목록 */
const distanceTo = (sides, px, py) => Math.min(...sides.map(([[ax, ay], [bx, by]]) => {
  const [dx, dy] = [bx - ax, by - ay];
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}));

/**
 * 삽날 전체를 옆모습 그대로 펴 놓은 질감
 * @param {{ outline: [number, number][], spread: { left: number, top: number, right: number, bottom: number } }} layout (화소)
 */
async function digger({ outline, spread }) {
  const [width, height] = [1280, 1048];
  const sides = outline.map((point, i) => [point, outline[(i + 1) % outline.length]]);
  const broken = sides.filter(([[ax], [bx, by]]) => by > 104 && Math.max(ax, bx) < 347 && Math.min(ax, bx) > 298);
  const scratch = await drawScratches(width, height, 230, 17, (random) => {
    // 흙을 파며 앞뒤로 긁힌 자국이라 대개 길이 방향이고 앞쪽에 몰려 있다
    const angle = (random() - 0.5) * (random() < 0.75 ? 0.5 : 2.6);
    const length = 15 + random() ** 2 * 190;
    return {
      x: width * (0.1 + 0.9 * random() ** 0.6), y: random() * height, dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
      thickness: 0.7 + random() * 1.3, opacity: 0.15 + random() * 0.55,
    };
  });
  return bake(width, height, 1.8, (x, y) => {
    const [px, py] = [mix(spread.left, spread.right, (x + 0.5) / width), mix(spread.top, spread.bottom, (y + 0.5) / height)];
    const cloud = (f, octaves, shift = 0) => layered(px * f + shift, py * f + shift, octaves);
    const blotch = cloud(0.09, 4, 10);
    const fine = cloud(0.7, 3, 60);
    const grain = noise(px * 5, py * 5);
    const edge = distanceTo(sides, px, py);
    const torn = 1 - smooth(distanceTo(broken, px, py), 0.2, 1.3); // 부서진 자리에 드러난 거친 단면
    const front = smooth(px, 318, 349);
    const flake = smooth(0.5 * fine + 0.5 * cloud(0.35, 3, 30), 0.44, 0.6);
    // 땅에 닿는 앞날은 갈려서 푸르스름한 쇠가 드러났다
    const ground = clamp(front * (1 - smooth(edge + 9 * (blotch - 0.5) + 4 * (fine - 0.5), 2.5, 8.5)) + smooth(px, 312, 330) * (1 - smooth(edge, 0.3, 2.2)) * flake);
    const bare = clamp(Math.max(ground, 0.85 * scratch(x, y) * (0.35 + 0.65 * front)));
    const rust = smooth(0.6 * cloud(0.13, 4, 80) + 0.4 * fine, 0.5, 0.66) * (1 - 0.8 * ground);
    const soil = smooth(0.65 * cloud(0.07, 4, 120) + 0.35 * cloud(0.5, 3, 5), 0.44, 0.62) * (1 - ground);
    const pit = smooth(cloud(1.6, 2, 90), 0.8, 0.95);
    const tone = (0.75 + 0.45 * blotch + 0.3 * (fine - 0.5) + 0.12 * (grain - 0.5)) * (1 - 0.35 * pit);
    const old = [0.098, 0.088, 0.06].map((c, i) => mix(mix(c, [0.125, 0.06, 0.028][i], 0.6 * rust), [0.078, 0.064, 0.037][i], 0.6 * soil) * tone);
    const steel = [0.3, 0.34, 0.36].map((c) => c * (0.7 + 0.6 * fine));
    return {
      color: old.map((c, i) => mix(c, steel[i], bare) * (1 - 0.45 * torn)),
      ao: 1,
      roughness: clamp(mix(0.55 + 0.2 * soil + 0.15 * rust + 0.15 * (blotch - 0.5), 0.34 + 0.2 * (fine - 0.5), bare) + 0.15 * torn),
      metalness: clamp(mix(0.7 - 0.35 * rust - 0.45 * soil, 0.95, bare)),
      height: 0.3 * blotch + 0.35 * fine * soil + 0.1 * grain - 0.7 * pit - 0.35 * scratch(x, y) - 0.4 * torn * fine,
    };
  });
}

/** @param {{ outline: [number, number][], spread: { left: number, top: number, right: number, bottom: number } }} layout 삽날의 테두리와 질감이 덮는 범위 */
export async function buildSpadeTextures(layout) {
  const [wood, pale, iron, blade] = await Promise.all([
    timber({ width: 1536, tint: [0.15, 0.108, 0.058], dark: [0.07, 0.046, 0.026], dirty: 1, seed: 3 }),
    timber({ width: 1536, tint: [0.38, 0.29, 0.17], dark: [0.22, 0.155, 0.085], dirty: 0.45, seed: 12 }),
    rusted(8),
    digger(layout),
  ]);
  return { wood, pale, iron, blade };
}
