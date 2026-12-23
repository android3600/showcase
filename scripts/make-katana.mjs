// 카타나 모델 만들기: 네모난 손잡이와 나팔처럼 벌어진 코등이, 길게 휜 칼날을 models/katana.glb 로 내보낸다
// 문서의 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:katana 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bladeLines, cleanBlade, createSword, TILE } from './katana-tools.mjs';
import { buildKatanaTextures, DECALS } from './katana-textures.mjs';
import { both, finish, shade, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓴다. 손잡이가 -X, 칼끝이 +X, 칼등이 +Y
const sword = createSword();
export const { X, Y } = sword;

export const LINES = bladeLines({
  left: 117, right: 352,
  back: [[120, 91.9], [200, 90.96], [280, 87], [352, 79.84]],
  belly: [[120, 102.98], [200, 101.05], [280, 95.22], [352, 86.7]],
});
/** 칼날 질감 반 장이 덮는 범위 (화소) */
export const REGION = { left: 116, right: 353, top: 78, bottom: 105 };

/** 손잡이: 끝에 홈을 두르고, 코등이 쪽에서 나팔처럼 벌어진다 */
const buildHandle = () => sword.loft([
  [32, 94.4, 101.6, 2.8, 4], [32.8, 93.1, 102.9, 3.7, 4.5], [34, 92.7, 103.3, 4, 5], [36.6, 92.7, 103.3, 4, 5], [37, 93.1, 102.9, 3.6, 5], [38, 93.1, 102.9, 3.6, 5],
  [38.4, 92.7, 103.3, 4, 5], [76, 92.7, 103.3, 4, 5], [76.5, 92.9, 103.1, 3.8, 5], [77, 92.7, 103.3, 4, 5], [98, 92.7, 103.3, 4, 5], [102, 92.5, 103.7, 4.2, 4.4],
  [105, 92, 104.5, 4.8, 3.8], [107, 91, 105.8, 5.7, 3.2], [108.6, 89.7, 107.6, 6.9, 2.7], [110, 88, 110, 8.2, 2.3],
]);

/** 옆면에 얹은 각인 판. 오른쪽 끝이 둥글다 */
const buildPlates = () => {
  const bow = Array.from({ length: 13 }, (_, i) => (i / 12 - 0.5) * Math.PI).map((a) => [70.5 + 3.4 * Math.cos(a), 98 + 3.9 * Math.sin(a)]);
  return mergeGeometries(both((side) => finish(sword.slab([[40.5, 101.9], [40.5, 94.1], ...bow], 0.004, 0.0018).translate(0, 0, side * 0.0405), TILE)));
};
/** 판 끝의 어두운 홈 */
const buildSlots = () => mergeGeometries(both((side) => finish(sword.slab([[69.2, 95.3], [70.5, 95.3], [70.5, 100.7], [69.2, 100.7]], 0.002, 0.0008).translate(0, 0, side * 0.0445), TILE)));

const buildGuard = () => sword.loft([[109.8, 88.2, 110.6, 9, 2.4], [110.2, 87.6, 111.2, 9.5, 2.4], [111.5, 87.6, 111.2, 9.5, 2.4], [111.9, 88.2, 110.6, 9, 2.4]], 72);
const buildCollar = () => sword.loft([[111.6, 90.9, 105, 3.6, 5], [117.2, 90.9, 105, 3.6, 5], [117.7, 91.4, 104.4, 3, 5]]);

/** @param {{ mark?: 'maker' | 'seal' }} [options] 손잡이에 찍는 각인. maker 는 제조사 이름, seal 은 붉은 글자 */
export function buildKatanaParts({ mark = 'maker' } = {}) {
  const parts = [
    ['blade', 'blade', sword.blade(LINES, REGION, 1.25)],
    ['handle', 'handle', buildHandle()],
    ['plates', 'handle', buildPlates()],
    ['slots', 'dark', buildSlots()],
    ['guard', 'handle', buildGuard()],
    ['collar', 'collar', buildCollar()],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.12, strength: 1.4 });
  cleanBlade(parts[0].geometry, X, 118);
  const [width, height, px] = mark === 'maker' ? [0.2, 0.0305, 52.5] : [0.165, 0.053, 50.5];
  const [front, back] = sword.place(DECALS, mark, width, height, px, 98, 0.0452);
  return [...parts, { name: 'marks', geometry: mergeGeometries([front, back]).toNonIndexed(), material: { surface: 'decal' } }];
}

/** 같은 몸체에 색만 다른 카타나를 만든다 */
export async function writeKatanaVariant(outputPath, name, options, look) {
  const { decal, ...surfaces } = await buildKatanaTextures({ lines: LINES, region: REGION }, look);
  await writeModel(outputPath, name, buildKatanaParts(options), surfaces, decal);
}

/** 온통 붉은 칠 */
const LOOK = { handle: [0.27, 0.012, 0.016], collar: [0.2, 0.01, 0.013], blade: [0.5, 0.01, 0.012], keen: [0.62, 0.03, 0.03], maker: '#2a0508', seed: 21 };

export const writeKatana = (outputPath) => writeKatanaVariant(outputPath, 'katana', { mark: 'maker' }, LOOK);

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/katana.glb');
  await writeKatana(output);
  const { size } = await stat(output);
  console.log(`models/katana.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
