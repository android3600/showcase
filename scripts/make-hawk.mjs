// 호크 모델 만들기: 큐비와 같은 몸체에 흰 덮개, 주황 탄창, 구리 전선을 더해 models/hawk.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:hawk 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildHawkTextures } from './hawk-textures.mjs';
import { BAND_FACE, buildKyubiParts, COVER, FRAME, HOUSING, MAKER, X, Y } from './make-kyubi.mjs';
import { both, createShapes, smoothOutline, writeModel } from './model-tools.mjs';

const { slab, screw } = createShapes(X, Y);
/** 방아쇠 몸체 옆의 검은 멈치들 */
const buildLevers = () => both((side) => [
  slab(smoothOutline([[165.6, 69.4], [169, 69.2], [170.6, 71.6], [169.8, 73.6], [172.2, 76.4], [171.6, 79.4], [169.6, 81], [169, 83.4], [166, 84.4], [163.8, 82.6], [164.4, 80],
    [167, 78], [167.4, 75.8], [165.2, 73.6], [164.6, 71.2]], 50), 0.008, 0.003).translate(0, 0, side * (FRAME + 0.002)),
  screw(156.8, 80.8, side * (FRAME - 0.004), 0.016),
]).flat();

export const buildHawkParts = () => buildKyubiParts({
  cover: 'white', frame: 'white', stock: 'white', pad: 'frame', grip: 'darkGrip', magazine: 'orangeRib', block: 'orange', housing: 'block', led: 'white', wires: true,
  decals: [
    MAKER,
    ['art', 0.23, 0.099, 217, 56.6, COVER + 0.0012],
    ['crest', 0.13, 0.13, 187.6, 91.4, HOUSING + 0.0014, -0.35],
    ['band', 0.19, 0.051, 227.4, 130.6, BAND_FACE + 0.0014, -1.05],
  ],
  extra: [['levers', 'dark', buildLevers(), 0.2]],
});

export async function writeHawk(outputPath) {
  const { decal, ...surfaces } = await buildHawkTextures();
  await writeModel(outputPath, 'hawk', buildHawkParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/hawk.glb');
  await writeHawk(output);
  const { size } = await stat(output);
  console.log(`models/hawk.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
