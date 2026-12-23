// 아크엔젤과 앰네스티의 표면 질감: 덩굴무늬를 새긴 위쪽 덮개, 무늬 새긴 손가락 자리, 금빛 부품
import sharp from 'sharp';
import { curl } from './dorada-textures.mjs';
import { LOWER_SHEET, UPPER_SHEET } from './make-overture.mjs';
import { polished } from './malorian-textures.mjs';
import { coated, decals, gripSkin, rubber } from './overture-textures.mjs';
import { bake, clamp, layered, mix, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

const CENTER = 1668; // 덩굴무늬가 좌우로 마주 보는 자리

// 덩굴 하나하나의 [화소 x, 화소 y, 크기, 각도, 좌우 뒤집기]
const CURLS = [
  [1404, 232, 0.46, 30, 1], [1418, 276, 0.46, 200, -1], [1450, 240, 0.44, 300, -1], [1462, 292, 0.5, 120, 1], [1496, 244, 0.46, 80, 1],
  [1510, 288, 0.48, 60, -1], [1534, 238, 0.46, 160, 1], [1550, 272, 0.36, 10, 1], [1578, 234, 0.46, 250, 1], [1592, 264, 0.34, 130, -1], [1622, 240, 0.46, 20, -1],
];

/** 위쪽 덮개의 덩굴무늬를 밝기로 받는다 (0~1) */
async function vines(width, height) {
  const { left, top, width: across, height: down } = UPPER_SHEET;
  const half = `${CURLS.map(([x, y, scale, turn, flip]) =>
    `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale * flip} ${scale})">${curl}</g>`).join('')}
    <path d="M1296 208 L1330 238 L1366 212 M1310 208 L1330 224 L1350 208 M1366 212 C1380 206 1392 212 1388 224" fill="none" stroke="#fff" stroke-width="5"/>
    <path d="M${CENTER} 208 L${CENTER - 26} 240 L${CENTER} 274 M${CENTER} 222 L${CENTER - 13} 240 L${CENTER} 258" fill="none" stroke="#fff" stroke-width="5"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${across} ${down}" preserveAspectRatio="none">
    <defs><clipPath id="panel"><path d="M1290 205H2046V282H1978L1938 320H1810L1766 282H1578L1544 320H1416L1364 282H1290Z"/></clipPath></defs>
    <rect x="${left}" y="${top}" width="${across}" height="${down}" fill="#000"/>
    <g clip-path="url(#panel)">${half}<g transform="translate(${2 * CENTER} 0) scale(-1 1)">${half}</g></g></svg>`;
  const raw = await sharp(Buffer.from(svg)).resize(width, height, { fit: 'fill' }).greyscale().raw().toBuffer();
  return (x, y) => raw[y * width + x] / 255;
}

/**
 * 덩굴무늬를 돋을새김한 덮개
 * @param {number[]} ground 바탕색
 * @param {number[]} raised 돋은 무늬의 색
 */
async function engraved(ground, raised) {
  const [width, height] = [2048, 512];
  const [pattern, scratch] = await Promise.all([vines(width, height), scuffs(width, 80, 71)]);
  return bake(width, height, 2, (x, y) => {
    const [u, v] = [(x / width) * 4, y / height];
    const mark = pattern(x, y);
    const cloud = layered(u * 5, v * 5, 4, 20, 5);
    const s = scratch(x, y);
    return {
      color: ground.map((c, i) => mix(c, raised[i], mark) * (0.86 + 0.28 * cloud) + 0.08 * s),
      ao: 1,
      roughness: clamp(mix(0.44, 0.26, mark) + 0.14 * (cloud - 0.5)),
      metalness: mix(0.75, 0.95, mark),
      height: 1.8 * mark - 0.4 * s,
    };
  });
}

/** 뒤쪽은 금빛이고 앞으로 갈수록 검게 그을린 아래 덮개 */
function scorchedGold() {
  const [width, height] = [2048, 512];
  return bake(width, height, 1, (x, y) => {
    const [u, v] = [(x / width) * 4, y / height];
    const cloud = layered(u * 4, v * 4, 5, 16, 4);
    const px = LOWER_SHEET.left + (x / width) * LOWER_SHEET.width;
    const burnt = smooth(px + 340 * (cloud - 0.5), 1200, 1760);
    return {
      color: [[0.25, 0.026], [0.18, 0.023], [0.05, 0.018]].map(([gold, soot]) => mix(gold, soot, burnt) * (0.75 + 0.5 * cloud)),
      ao: 1,
      roughness: clamp(mix(0.34, 0.42, burnt) + 0.1 * (cloud - 0.5)),
      metalness: mix(1, 0.7, burnt),
      height: 0.2 * cloud,
    };
  });
}

/** 잘게 새긴 무늬가 있는 금속 면 */
const chased = (color) => ({ color, roughness: 0.34, metalness: 0.9, relief: (u, v) => smooth(layered(u * 130, v * 130, 2), 0.3, 0.7) });

/** 가로로 결이 난 나무 */
const wood = (color) => ({ color, roughness: 0.5, metalness: 0, relief: (u, v) => 0.2 + 0.6 * layered(u * 7 + 0.6 * Math.sin(v * 30), v * 90, 3) });

const gold = (seed) => plainMetal([0.36, 0.26, 0.085], 0.34, seed);

export async function buildArchangelTextures() {
  const [frame, shroud, steel, chrome, dark, brass, red, upper, grip, decal] = await Promise.all([
    coated([0.056, 0.082, 0.086], 0.72, 21), coated([0.04, 0.047, 0.048], 0.65, 12), polished(), plainMetal([0.7, 0.71, 0.74], 0.24, 14),
    plainMetal([0.022, 0.022, 0.03], 0.42, 6), gold(27), coated([0.08, 0.013, 0.015], 0.4, 33),
    engraved([0.05, 0.068, 0.072], [0.42, 0.4, 0.42]),
    gripSkin(rubber([0.09, 0.014, 0.016]), chased([0.17, 0.18, 0.18]), rubber([0.016, 0.016, 0.02])), decals(),
  ]);
  return { frame, shroud, steel, chrome, dark, gold: brass, red, upper, grip, decal };
}

export async function buildAmnestyTextures() {
  const [frame, under, steel, cylinder, dark, brass, tip, upper, lower, grip, decal] = await Promise.all([
    coated([0.09, 0.092, 0.095], 0.75, 21), coated([0.036, 0.038, 0.042], 0.65, 12), polished(), coated([0.15, 0.16, 0.16], 0.9, 14),
    plainMetal([0.022, 0.022, 0.026], 0.42, 6), gold(27), plainMetal([0.12, 0.09, 0.03], 0.36, 19),
    engraved([0.125, 0.127, 0.132], [0.3, 0.3, 0.305]), scorchedGold(),
    gripSkin(wood([0.092, 0.028, 0.013]), chased([0.36, 0.27, 0.115]), rubber([0.018, 0.017, 0.015])), decals('#a08a6c'),
  ]);
  return { frame, under, steel, cylinder, dark, gold: brass, tip, upper, lower, grip, decal };
}
