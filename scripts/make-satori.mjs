// 사토리 모델 만들기: 끈을 엇갈려 감은 손잡이와 둥근 쇠 코등이, 물결무늬가 있는 칼날을 models/satori.glb 로 내보낸다
// 문서의 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:satori 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bladeLines, cleanBlade, createSword } from './katana-tools.mjs';
import { shade, writeModel } from './model-tools.mjs';
import { buildSatoriTextures, cordAt } from './satori-textures.mjs';

const sword = createSword();
export const { X, Y } = sword;

export const LINES = bladeLines({
  left: 121, right: 352, ridge: 0.36,
  back: [[120, 93.25], [200, 92.56], [280, 89.06], [352, 82.48]],
  belly: [[120, 103.99], [200, 102], [280, 96.66], [352, 88.73]],
});
/** 칼날 질감 반 장이 덮는 범위 (화소) */
export const REGION = { left: 120, right: 353, top: 81, bottom: 105 };
/** 끈을 감은 구간 (화소 x) */
export const GRIP = { left: 35.6, right: 109.6 };

/** 끈을 감은 손잡이. 끈이 겹치는 자리가 도드라진다 */
const buildGrip = () => sword.wrapped([[GRIP.left, 92.9, 102.5, 3.5, 2.7], [72, 93.4, 103.3, 3.4, 2.7], [GRIP.right, 93.5, 103.6, 3.6, 2.7]], {
  step: 0.42, sides: 88, bump: (px, turn) => 0.55 * cordAt(px, turn).height,
});
const buildPommel = () => sword.loft([[32, 94.6, 100.4, 2.4, 3], [32.6, 93.2, 101.9, 3.3, 3], [34, 92.2, 102.9, 4, 3], [36, 92, 103.1, 4.15, 3], [36.5, 92.5, 102.7, 3.7, 3]]);
const buildSleeve = () => sword.loft([[107.6, 92.7, 104.2, 4, 3], [109.6, 92.5, 104.4, 4.15, 3]]);
const buildGuard = () => sword.loft([[109.4, 88.8, 108.3, 8.6, 2], [109.8, 88.2, 108.9, 9.2, 2], [111, 88.2, 108.9, 9.2, 2], [111.3, 88.8, 108.3, 8.6, 2]], 80);
/** 코등이와 칼날 사이의 은빛 받침 */
const buildWasher = () => sword.loft([[111.2, 90.4, 106.7, 6.4, 2.2], [111.9, 90.4, 106.7, 6.4, 2.2], [112.1, 90.8, 106.3, 6, 2.2]], 72);
const buildCollar = () => sword.loft([[111.9, 92.1, 104.9, 2.8, 4.5], [120.4, 92.1, 104.9, 2.6, 4.5], [121.2, 92.6, 104.6, 2.1, 4.5]]);

export function buildSatoriParts() {
  const parts = [
    ['blade', 'blade', sword.blade(LINES, REGION, 1.35)],
    ['grip', 'grip', buildGrip()],
    ['pommel', 'black', buildPommel()],
    ['sleeve', 'black', buildSleeve()],
    ['guard', 'black', buildGuard()],
    ['washer', 'silver', buildWasher()],
    ['collar', 'collar', buildCollar()],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.1, strength: 1.3 });
  cleanBlade(parts[0].geometry, X, 121.5);
  return parts;
}

export async function writeSatori(outputPath) {
  await writeModel(outputPath, 'satori', buildSatoriParts(), await buildSatoriTextures({ lines: LINES, region: REGION, grip: GRIP }));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/satori.glb');
  await writeSatori(output);
  const { size } = await stat(output);
  console.log(`models/satori.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
