// 뱍코 모델 만들기: 코등이 없이 매끈한 손잡이와 금빛 덧쇠, 크게 휜 검은 칼날을 models/byakko.glb 로 내보낸다
// 문서의 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:byakko 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildByakkoTextures } from './byakko-textures.mjs';
import { columnsBetween } from './blade-tools.mjs';
import { bladeLines, cleanBlade, createSword, TILE } from './katana-tools.mjs';
import { both, finish, shade, writeModel } from './model-tools.mjs';

const sword = createSword();
export const { X, Y } = sword;

export const LINES = bladeLines({
  left: 125, right: 352,
  back: [[120, 100.78], [200, 99.54], [280, 91.31], [352, 80.69]],
  belly: [[120, 110.61], [200, 108.06], [280, 100.09], [352, 89.1]],
});
/** 칼날 질감 반 장이 덮는 범위 (화소) */
export const REGION = { left: 124, right: 353, top: 79, bottom: 112 };

const buildGrip = () => sword.loft([[42.8, 100.4, 110.7, 3.7, 2.8], [43.3, 100, 111, 4, 2.8], [58, 100.2, 111.3, 4.1, 2.8], [76, 100.8, 111.8, 4.1, 2.8], [121, 100.9, 111.8, 4.1, 2.8], [121.5, 101.3, 111.4, 3.7, 2.8]]);
const buildPommel = () => sword.loft([[32, 102.6, 107.6, 2.2, 3], [32.6, 100.9, 109.6, 3.3, 3], [33.8, 99.9, 110.8, 4, 3], [42.4, 99.9, 110.9, 4.1, 3], [43, 100.4, 110.5, 3.7, 3]]);
const buildBand = () => sword.loft([[121.2, 101.2, 111.5, 3.8, 2.8], [121.7, 100.8, 111.9, 4.2, 2.8], [124.7, 100.8, 111.9, 4.2, 2.8], [125.2, 101.3, 111.4, 3.7, 2.8]]);

/** 손잡이 옆면에 박은 금빛 네 잎 문장과 테에 감은 금줄 */
function buildCrest() {
  const leaf = (angle) => {
    const g = new THREE.SphereGeometry(0.0095, 18, 12).scale(1.35, 0.72, 0.4);
    return g.translate(0.012, 0, 0).rotateZ(angle).translate(X(115), Y(106.2), 0);
  };
  const crest = [0, 1, 2, 3].map((i) => leaf((i * Math.PI) / 2)).concat(new THREE.SphereGeometry(0.006, 14, 10).scale(1, 1, 0.7).translate(X(115), Y(106.2), 0));
  const cords = [105.2, 106.5].map((py) => sword.box(121.5, py, 124.9, py + 0.55, 0.004, 0.002));
  return mergeGeometries(both((side) => [
    ...crest.map((g) => finish(g.clone().translate(0, 0, side * 0.0405), TILE)),
    ...cords.map((g) => finish(g.clone().translate(0, 0, side * 0.0415), TILE)),
  ]).flat());
}

/** 칼날 뿌리를 감싸는 금빛 덧쇠. 칼등을 따라 앞으로 길게 뻗고 아래는 비스듬히 파였다 */
function buildCollar() {
  const spine = columnsBetween(125.4, 154.4, 4);
  const outline = [...spine.map((px) => [px, LINES.top(px) - 0.25]), [154.4, LINES.top(154.4) + 3.4], [140.5, 105.6], [136.6, 106.6], [131.8, 111], [125.4, 111]];
  return finish(sword.slab(outline, 0.0165, 0.003), TILE);
}

export function buildByakkoParts() {
  const parts = [
    ['blade', 'blade', sword.blade(LINES, REGION, 1.25)],
    ['grip', 'grip', buildGrip()],
    ['pommel', 'black', buildPommel()],
    ['band', 'black', buildBand()],
    ['crest', 'gold', buildCrest()],
    ['collar', 'gold', buildCollar()],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.1, strength: 1.3 });
  cleanBlade(parts[0].geometry, X, 125);
  return parts;
}

export async function writeByakko(outputPath) {
  await writeModel(outputPath, 'byakko', buildByakkoParts(), await buildByakkoTextures({ lines: LINES, region: REGION }));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/byakko.glb');
  await writeByakko(output);
  const { size } = await stat(output);
  console.log(`models/byakko.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
