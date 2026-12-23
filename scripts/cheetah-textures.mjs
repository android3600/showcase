// 치타의 표면 질감: 분홍 바탕에 검은 표범 무늬를 칠한 금속
import { bake, clamp, createRandom, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { decals, grip, plainMetal } from './unity-textures.mjs';

const CELLS = 8; // 질감 한 장에 들어가는 얼룩의 가로세로 개수. 줄마다 엇갈리므로 짝수여야 한다

/** 얼룩마다 자리, 크기, 찌그러진 정도를 정해 둔다 */
function createSpots() {
  const random = createRandom(77);
  return Array.from({ length: CELLS * CELLS }, (_, i) => {
    const row = Math.floor(i / CELLS);
    return {
      x: (i % CELLS) + (row % 2) * 0.5 + 0.5 + (random() - 0.5) * 0.3,
      y: row + 0.5 + (random() - 0.5) * 0.3,
      radius: 0.35 + random() * 0.1,
      stretch: 0.8 + random() * 0.45,
      turn: random() * Math.PI,
      seed: random() * 90,
      solid: random() < 0.22,
    };
  });
}

/** 화소가 검은 무늬 위인지 (0~1). 가운데가 비고 군데군데 끊긴 고리 모양이다 */
function leopard(spots, u, v) {
  const px = u * CELLS + 0.28 * (layered(u * 16, v * 16, 2, 16, 16) - 0.5);
  const py = v * CELLS + 0.28 * (layered(u * 16 + 5, v * 16 + 9, 2, 16, 16) - 0.5);
  const near = (d) => d - CELLS * Math.round(d / CELLS); // 이음매 없이 이어지게 가장 가까운 쪽으로
  let ink = 0;
  for (const spot of spots) {
    const dx = near(px - spot.x);
    const dy = near(py - spot.y);
    if (Math.abs(dx) > 0.7 || Math.abs(dy) > 0.7) continue;
    const [cos, sin] = [Math.cos(spot.turn), Math.sin(spot.turn)];
    const ex = (dx * cos + dy * sin) * spot.stretch;
    const ey = (dy * cos - dx * sin) / spot.stretch;
    const distance = Math.hypot(ex, ey);
    const [ax, ay] = distance ? [ex / distance, ey / distance] : [1, 0];
    const wobble = noise(ax * 1.6 + spot.seed, ay * 1.6 + spot.seed);
    const outer = spot.radius * (0.78 + 0.44 * wobble);
    const gap = smooth(noise(ax * 1.3 + spot.seed + 40, ay * 1.3 + spot.seed), 0.66, 0.78);
    const inner = spot.solid ? -1 : outer * (0.36 + 0.66 * gap);
    ink = Math.max(ink, (1 - smooth(distance, outer - 0.025, outer + 0.025)) * smooth(distance, inner - 0.025, inner + 0.025));
  }
  return ink;
}

async function paint() {
  const size = 1024;
  const spots = createSpots();
  const scratch = await scuffs(size, 90, 14);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const ink = leopard(spots, u, v);
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const grain = noise(u * 256, v * 256, 256, 256);
    const s = scratch(x, y);
    const tone = 0.88 + 0.24 * cloud;
    return {
      color: [0.38, 0.034, 0.105].map((c, k) => mix(c * tone, [0.02, 0.021, 0.022][k], ink) + 0.1 * s),
      ao: 1,
      roughness: clamp(0.36 + 0.16 * (cloud - 0.5) + 0.14 * ink),
      metalness: 0.25,
      height: 0.2 * grain + 0.25 * ink - 0.4 * s,
    };
  });
}

export async function buildCheetahTextures() {
  const [paintMaps, gripMaps, steelMaps, darkMaps, decal] = await Promise.all([
    paint(), grip(0.3), plainMetal([0.2, 0.205, 0.21], 0.3, 4), plainMetal([0.07, 0.07, 0.074], 0.42, 6), decals('#c9ccd0'),
  ]);
  return { paint: paintMaps, grip: gripMaps, steel: steelMaps, dark: darkMaps, decal };
}
