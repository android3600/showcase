// 자동 권총의 표면 질감: 검은 몸체, 닳은 슬라이드, 격자무늬 손잡이, 밝은 강철, 각인
import sharp from 'sharp';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

/** 무광 코팅을 입힌 몸체 */
export async function frame() {
  const size = 512;
  const scratch = await scuffs(size, 45, 21);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const grain = noise(u * 200, v * 200, 200, 200);
    const s = scratch(x, y);
    const base = 0.075 + 0.025 * (cloud - 0.5) + 0.09 * s;
    return {
      color: [base, base * 1.01, base * 1.06],
      ao: 1,
      roughness: clamp(0.5 + 0.16 * (cloud - 0.5) + 0.05 * grain - 0.08 * s),
      metalness: 0.55,
      height: 0.3 * grain - 0.4 * s,
    };
  });
}

/** 앞뒤로 결이 난 금속 슬라이드. 손이 닿는 곳이 닳아 있다 */
export async function slide() {
  const size = 1024;
  const scratch = await scuffs(size, 110, 8);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const brushed = layered(u * 4, v * 180, 3, 4, 180);
    const wear = smooth(layered(u * 6 + 2, v * 6, 4, 6, 6), 0.56, 0.78);
    const s = scratch(x, y);
    const base = mix(0.17, 0.27, wear) + 0.03 * (brushed - 0.5) + 0.16 * s;
    return {
      color: [base, base * 1.01, base * 1.05],
      ao: 1,
      roughness: clamp(0.4 + 0.18 * (brushed - 0.5) - 0.07 * wear),
      metalness: 0.92,
      height: 0.22 * brushed - 0.5 * s,
    };
  });
}

/** 미끄럼 방지 마름모 격자를 새긴 손잡이 판. depth 는 격자의 깊이 (0~1) */
export async function grip(depth = 1) {
  const size = 512;
  const cells = 16;
  const ridge = (t) => Math.abs((((t % 1) + 1) % 1) * 2 - 1);
  return bake(size, size, 2.6, (x, y) => {
    const [u, v] = [x / size, y / size];
    const point = Math.min(1 - ridge((u + v * 0.5) * cells), 1 - ridge((u - v * 0.5) * cells));
    const cloud = layered(u * 6, v * 6, 4, 6, 6);
    const base = 0.026 + 0.034 * mix(0.6, point, depth) + 0.01 * (cloud - 0.5);
    return {
      color: [base, base * 1.06, base * 1.06],
      ao: mix(1, 0.65 + 0.35 * point, depth),
      roughness: clamp(0.6 + 0.2 * (cloud - 0.5) - 0.14 * point),
      metalness: 0,
      height: 3.2 * depth * Math.min(point, 0.75),
    };
  });
}

/** 단색에 가까운 금속. tint 는 색, roughness 는 거칠기 */
export async function plainMetal(tint, roughness, seed) {
  const size = 256;
  const scratch = await scuffs(size, 36, seed);
  return bake(size, size, 1, (x, y) => {
    const cloud = layered((x / size) * 5, (y / size) * 5, 3, 5, 5);
    const s = scratch(x, y);
    return {
      color: tint.map((c) => c * (0.88 + 0.24 * cloud) + 0.12 * s),
      ao: 1,
      roughness: clamp(roughness + 0.2 * (cloud - 0.5)),
      metalness: 0.95,
      height: -0.4 * s,
    };
  });
}

/** 각인 모음 한 장에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 512, emblem: [0, 0, 340, 340], caliber: [0, 360, 512, 130] };

/** 문양과 글자를 직접 그린 각인. ink 는 글자색. 게임 이미지는 쓰지 않는다 */
export function decals(ink = '#262420') {
  const { size, emblem, caliber } = DECALS;
  const font = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="700"';
  const star = (cx, cy, r) => Array.from({ length: 10 }, (_, i) => {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const d = i % 2 ? r * 0.42 : r;
    return `${cx + d * Math.cos(angle)},${cy + d * Math.sin(angle)}`;
  }).join(' ');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <g transform="translate(${emblem[0]} ${emblem[1]})" fill="none" stroke="#a9adb3" stroke-width="7" opacity="0.6">
      <circle cx="170" cy="170" r="160"/><circle cx="170" cy="170" r="104" stroke-width="5"/>
      <circle cx="170" cy="170" r="132" stroke-width="20" stroke-dasharray="5 9.8"/>
      <polygon points="${star(170, 160, 66)}" fill="#a9adb3" stroke="none"/>
      <path d="M112 226 h116" stroke-width="8"/>
    </g>
    <text x="256" y="${caliber[1] + 98}" text-anchor="middle" font-size="96" textLength="440" lengthAdjust="spacingAndGlyphs" ${font} fill="${ink}">CAL .45</text>
  </svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildUnityTextures() {
  const [frameMaps, slideMaps, gripMaps, steelMaps, darkMaps, decal] = await Promise.all([
    frame(), slide(), grip(), plainMetal([0.5, 0.46, 0.34], 0.3, 4), plainMetal([0.075, 0.075, 0.08], 0.42, 6), decals(),
  ]);
  return { frame: frameMaps, slide: slideMaps, grip: gripMaps, steel: steelMaps, dark: darkMaps, decal };
}
