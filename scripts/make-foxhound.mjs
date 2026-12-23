// 폭스하운드 모델 만들기: 네코마타와 같은 몸체에 검은 바탕, 군데군데 뿌린 붉은 칠
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:foxhound 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildFoxhoundTextures } from './foxhound-textures.mjs';
import { buildNekomataParts, FORE, MAGAZINE } from './make-nekomata.mjs';
import { writeModel } from './model-tools.mjs';
import { clamp, layered, mix, smooth } from './texture-tools.mjs';

const [RED, BLACK, GRAY] = [[0.33, 0.017, 0.02], [0.056, 0.058, 0.056], [0.13, 0.142, 0.142]];

/** 가운데가 진하고 둘레로 번지는 칠 자국 (0~1) */
const spot = (px, py, cx, cy, rx, ry) => 1 - smooth(Math.hypot((px - cx) / rx, (py - cy) / ry), 0.55, 1.15);
const full = () => 1;

/** 부품마다 붉은 칠이 얼마나 덮였는지 (0~1). 원본 그림에서 붉은 곳을 옮겼다 */
const PAINT = {
  pad: (px, py) => spot(px, py, 39, 109, 9, 12),
  cheek: full,
  stock: (px, py) => spot(px, py, 75, 95, 17, 7),
  neck: (px) => smooth(px, 93, 101),
  body: (px, py) => Math.max(1 - smooth(px + (98 - py), 120, 130), smooth(px, 178, 192), 0.7 * smooth(py, 97, 100)),
  lower: (px, py) => Math.max(1 - smooth(px, 121, 130), smooth(px, 136, 143) * smooth(py, 100, 104)),
  grip: full, 'grip-base': full,
  // 뒤쪽은 온통 붉고, 아래 옆면과 앞 끝은 검다
  fore: (px, py) => (1 - smooth(px, 302, 324)) * (1 - 0.95 * spot(px, py, 230, 104, 26, 6.5)),
  'fore-trim': (px) => smooth(px, 240, 252) * (1 - smooth(px, 296, 312)),
  pack: full,
  under: (px) => 1 - smooth(px, 288, 296),
  rail: (px) => Math.max(0.55 * (1 - smooth(px, 138, 146)), 0.5 * smooth(px, 206, 222) * (1 - smooth(px, 276, 292))),
  cells: full, rods: full, coils: () => 0.75, muzzle: full,
  front: (px, py) => 0.6 * spot(px, py, 348, 86, 6, 8),
  cap: () => 0.4,
};

/** 부품의 한 자리에 곱할 색. 칠하지 않는 부품은 null */
export function sprayAt(name, px, py) {
  if (!PAINT[name]) return null;
  // 가장자리가 고르지 않게 번지도록 조금 흔든다
  const cover = PAINT[name](px, py);
  const edge = 4 * cover * (1 - cover);
  const amount = clamp(cover + 0.5 * edge * (layered(px * 0.16, py * 0.16, 2) - 0.5));
  const base = name === 'body' ? GRAY : BLACK;
  return base.map((c, k) => mix(c, RED[k], amount));
}

const LABELS = [
  ['maker', 0.26, 0.0406, 224, 95.6, FORE + 0.0012],
  ['name', 0.17, 0.0216, 295.6, 95.6, 0.0512],
  ['serial', 0.09, 0.0203, 73, 97.4, 0.0472],
  ['maker', 0.1, 0.0156, 169.6, 101, MAGAZINE + 0.0012],
];

const GLOSSY = ['cheek', 'cells', 'rods', 'coils', 'muzzle', 'body'];

export const buildFoxhoundParts = () => buildNekomataParts({
  eyepiece: 'eyepiece', magazine: 'box', ribs: false, accent: 'red', decals: LABELS, tint: sprayAt,
  surfaces: Object.fromEntries(Object.keys(PAINT).map((name) => [name, GLOSSY.includes(name) ? 'gloss' : 'spray'])),
});

export async function writeFoxhound(outputPath) {
  const { decal, ...surfaces } = await buildFoxhoundTextures();
  await writeModel(outputPath, 'foxhound', buildFoxhoundParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/foxhound.glb');
  await writeFoxhound(output);
  const { size } = await stat(output);
  console.log(`models/foxhound.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
