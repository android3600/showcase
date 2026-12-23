// 에라타의 표면 질감: 붉게 달아오른 칼날, 녹슨 주황빛 옆판, 올리브 잿빛 등뼈
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

/** 달아오른 칼날. 날 끝과 칼끝이 더 밝다 */
async function heated({ lines, region }) {
  const [w, h] = [2048, 476];
  const high = region.bottom - region.top;
  const spot = (x, y, width, height) => {
    const [px, sheetY] = [mix(region.left, region.right, (x + 0.5) / width), (2 * high * (y + 0.5)) / height];
    const py = region.top + (sheetY > high ? sheetY - high : sheetY);
    const heat = 0.6 + 0.6 * layered(px / 14, py / 5, 4);
    const near = 1 - smooth((lines.edge(px) - py) / 1.6, 0, 1); // 날 끝에 가까운 정도
    return { px, py, heat, near, hot: clamp(heat * mix(0.75, 1.25, near) + 0.3 * smooth(px, 335, 355)) };
  };
  const base = await bake(w, h, 0.8, (x, y) => {
    const { px, py, hot } = spot(x, y, w, h);
    const grain = noise(px * 4, py * 1.5);
    return { color: [0.42 * hot + 0.05, 0.016 * hot, 0.012], ao: 1, roughness: 0.36 + 0.1 * grain, metalness: 0.5, height: 0.2 * grain };
  });
  const lit = await bake(w / 2, h / 2, 0, (x, y) => {
    const { hot, near } = spot(x, y, w / 2, h / 2);
    return { color: [0.42 * hot, 0.012 * hot + 0.035 * near * hot, 0.008 * hot], ao: 1, roughness: 1, metalness: 0, height: 0 };
  });
  return { ...base, glow: lit.color };
}

/** 칠이 벗겨지고 그을린 옆판 */
async function rusty() {
  const size = 1024;
  const scratch = await scuffs(size, 110, 113);
  return bake(size, size, 1.4, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = (f, o, shift) => layered(u * f + shift, v * f + shift, o, f, f);
    const soot = smooth(cloud(30, 5, 3), 0.42, 0.85);
    const rust = smooth(cloud(44, 4, 40), 0.45, 0.8);
    const s = scratch(x, y);
    const color = [0.33, 0.085, 0.022].map((c, i) => mix(mix(c, [0.15, 0.04, 0.016][i], rust), 0.022, 0.6 * soot) * (0.8 + 0.4 * cloud(5, 3, 9)) + 0.05 * s);
    return { color, ao: 1, roughness: clamp(0.5 + 0.2 * soot + 0.1 * rust - 0.1 * s), metalness: 0.35, height: 0.4 * rust - 0.3 * soot - 0.3 * s };
  });
}

export async function buildErrataTextures(layout) {
  const [blade, rust, spine, black, silver] = await Promise.all([
    heated(layout), rusty(), satin([0.062, 0.064, 0.05], 0.6, 0.42, 111), satin([0.026, 0.027, 0.029], 0.55, 0.42, 112), satin([0.6, 0.61, 0.6], 1, 0.28, 114),
  ]);
  return { blade, rust, spine, black, silver };
}
