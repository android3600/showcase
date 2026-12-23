// 크래시의 표면 질감: 이빨 무늬를 칠한 위쪽 덮개, 붉은 얼룩이 튄 레일, 잿빛 손잡이. 나머지는 오버추어와 같은 방식
import sharp from 'sharp';
import { UPPER_SHEET } from './make-overture.mjs';
import { polished } from './malorian-textures.mjs';
import { coated, decals, gripSkin, rubber } from './overture-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 맞물린 톱니 이빨을 그린 덮개. 아래쪽에는 잔 이빨이 한 줄 더 있다 */
async function teeth() {
  const [width, height] = [2048, 512];
  const { left, top, width: across, height: down } = UPPER_SHEET;
  const zigzag = (from, to, step, high, low) => Array.from({ length: Math.round((to - from) / step) + 1 },
    (_, i) => `${from + i * step},${i % 2 ? low : high}`).join(' ');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${across} ${down}" preserveAspectRatio="none">
    <rect x="${left}" y="${top}" width="${across}" height="${down}" fill="#000"/>
    <g fill="none" stroke="#fff" stroke-linejoin="miter" stroke-miterlimit="8">
      <polyline points="${zigzag(1200, 2050, 21, 202, 280)}" stroke-width="14"/>
      <polyline points="${zigzag(1180, 2060, 8, 288, 304)}" stroke-width="5"/><polyline points="${zigzag(1184, 2060, 8, 308, 324)}" stroke-width="5"/>
    </g></svg>`;
  const [raw, scratch] = await Promise.all([
    sharp(Buffer.from(svg)).resize(width, height, { fit: 'fill' }).greyscale().raw().toBuffer(), scuffs(width, 90, 61),
  ]);
  return bake(width, height, 1, (x, y) => {
    const [u, v] = [(x / width) * 4, y / height];
    const worn = smooth(layered(u * 6 + 2, v * 6, 5, 24, 6), 0.52, 0.8);
    const rear = smooth(x / width, 0.03, 0.12); // 뒤쪽 끝에서 무늬가 사라진다
    const mark = (raw[y * width + x] / 255) * rear * mix(1, 0.45, worn);
    const cloud = layered(u * 5, v * 5, 4, 20, 5);
    const s = scratch(x, y);
    return {
      color: [[0.062, 0.165], [0.034, 0.092], [0.03, 0.066]].map(([ground, tan]) => mix(ground, tan, mark) * (0.8 + 0.4 * cloud) + 0.08 * s),
      ao: 1,
      roughness: clamp(0.5 + 0.16 * (cloud - 0.5) + 0.05 * mark),
      metalness: 0.4,
      height: 0.35 * mark + 0.2 * noise(x * 0.4, y * 0.4) - 0.4 * s,
    };
  });
}

/** 붉은 칠이 튄 은빛 레일 */
function spattered() {
  const size = 1024;
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const brushed = layered(u * 4, v * 200, 3, 4, 200);
    const spot = smooth(layered(u * 46, v * 46, 3, 46, 46), 0.62, 0.72);
    const base = 0.85 + 0.06 * (brushed - 0.5);
    return {
      color: [mix(base, 0.24, spot), mix(base, 0.035, spot), mix(base * 1.02, 0.03, spot)],
      ao: 1,
      roughness: clamp(0.28 + 0.14 * (brushed - 0.5) + 0.25 * spot),
      metalness: mix(0.78, 0.3, spot),
      height: 0.16 * brushed + 0.3 * spot,
    };
  });
}

export async function buildCrashTextures() {
  const [frame, shroud, steel, rib, cylinder, dark, tip, upper, grip, decal] = await Promise.all([
    coated([0.06, 0.067, 0.078], 0.72, 21), coated([0.034, 0.033, 0.032], 0.6, 12), polished(), spattered(), coated([0.2, 0.23, 0.27], 0.9, 14),
    plainMetal([0.022, 0.022, 0.026], 0.42, 6), coated([0.05, 0.036, 0.032], 0.5, 31), teeth(),
    gripSkin(rubber([0.155, 0.152, 0.132]), rubber([0.175, 0.171, 0.15]), rubber([0.026, 0.026, 0.024])), decals('#7c7a72'),
  ]);
  return { frame, shroud, steel, rib, cylinder, dark, tip, upper, grip, decal };
}
