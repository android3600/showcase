// 카파 X-MOD2 모델 만들기: 카파 몸체에 크고 네모난 총구 덮개를 달아 models/kappa-xmod2.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:kappa-xmod2 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildKappaXmod2Textures } from './kappa-xmod2-textures.mjs';
import { buildFront, buildKappaParts, DEFAULT_DECALS, GRIP_HALF, plate, rounded, SCALE, shapes, SHELL_HALF } from './make-kappa.mjs';
import { writeModel } from './model-tools.mjs';

const { box, pipe, rail, slab, tube, Y } = shapes;
const BORE_Y = 800;
const BOX_HALF = SHELL_HALF + 0.004;

/** 앞부분: 폭발성 탄환을 쏘는 큰 총구 덮개와 각진 조준 장치 머리 */
function buildXmodFront(surfaces) {
  const { shell, bright, dark } = surfaces;
  const lens = buildFront(surfaces).parts.find(([name]) => name === 'lens');
  return {
    bore: { deep: 2920, y: BORE_Y, radius: 0.066 },
    parts: [
      ['housing', 'black', [
        slab([[2690, 652], [2900, 652], [2900, 1108], [2690, 1108]], BOX_HALF, 0.014),
        rail(rounded(BOX_HALF, 652, 1108, 0.026), 2880, 3184, 0.014, [[BORE_Y, 0.092]]),
        // 방아쇠울 앞까지 뻗은 아래쪽
        slab([[2140, 980], [2720, 980], [2720, 1108], [2092, 1108]], SHELL_HALF - 0.02, 0.012),
      ], 1],
      ['barrel', bright, [
        pipe(2870, 3172, 0.088, 0.066, Y(BORE_Y)),
        ...plate([[3042, 746], [3050, 746], [3050, 790], [3042, 790]], BOX_HALF + 0.002),
        ...plate([[2936, 824], [3118, 824], [3118, 832], [2936, 832]], BOX_HALF + 0.002),
      ], 0.6],
      ['underside', shell, [slab([[2160, 926], [2652, 906], [2656, 976], [2640, 986], [2180, 986]], SHELL_HALF - 0.004, 0.02)], 1],
      ['hood', surfaces.body, [
        slab([[2690, 170], [2790, 157], [2895, 157], [3143, 245], [3132, 313], [3075, 331], [2960, 310], [2740, 200]], 0.1, 0.014),
      ], 1],
      ['nose', shell, [
        slab([[2950, 320], [3100, 336], [3185, 362], [3185, 540], [3146, 580], [3142, 640], [3000, 646], [2950, 500]], 0.125, 0.014),
      ], 1],
      ['nose-dark', dark, [
        ...plate([[2470, 932], [2160, 936], [2160, 946], [2470, 942]], SHELL_HALF),
        slab([[2930, 440], [2990, 372], [3030, 372], [2990, 450]], 0.14, 0.006),
        box(2940, 306, 3110, 340, 0.09, 0.006),
        tube([[3170, 0.03], [3170, 0.058], [3196, 0.058], [3200, 0.054], [3200, 0.042], [3184, 0.036]], Y(420)),
      ], 0.6],
      ['nose-side', surfaces.body, [
        slab([[2720, 448], [3010, 448], [3020, 646], [2800, 642], [2776, 600], [2770, 556], [2700, 548], [2700, 500]], 0.118, 0.012),
      ], 1],
      lens,
    ],
  };
}

export const buildKappaXmod2Parts = () => buildKappaParts({
  cap: 'shell', blade: 'orange', block: 'orange', front: buildXmodFront,
  decals: [...DEFAULT_DECALS, ['name', 150 / SCALE, 28 / SCALE, 1108, 1624, GRIP_HALF + 0.008, -0.28]],
});

export async function writeKappaXmod2(outputPath) {
  const { decal, ...surfaces } = await buildKappaXmod2Textures();
  await writeModel(outputPath, 'kappa-xmod2', buildKappaXmod2Parts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/kappa-xmod2.glb');
  await writeKappaXmod2(output);
  const { size } = await stat(output);
  console.log(`models/kappa-xmod2.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
