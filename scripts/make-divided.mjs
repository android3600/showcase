// 디바이디드 위 스탠드 모델 만들기: 사이드와인더와 같은 몸체에 겨자색 칠과 깃발 탄창을 입혀 models/divided-we-stand.glb 로 내보낸다
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildDividedTextures, DECALS } from './divided-textures.mjs';
import { BODY_HALF, FORE_HALF, GUARD_HALF, plate, shapes, sides } from './make-copperhead.mjs';
import { rect } from './make-senko.mjs';
import { buildSidewinderParts, MAGAZINE_ART } from './make-sidewinder.mjs';
import { writeModel } from './model-tools.mjs';

/** 몸통 옆을 길게 지나는 검은 띠 */
const buildBand = () => [
  ...plate(rect(167, 63.6, 213.4, 66.9), BODY_HALF, 0.004),
  ...plate(rect(214, 63.6, 253, 66.9), FORE_HALF, 0.004),
];
const buildBandScrews = () => sides((side) => [170.6, 186.6].map((px) => shapes.screw(px, 65.2, side * (BODY_HALF - 0.004), 0.011)));
/** 덮개 옆을 감싼 칠. 앞쪽은 비스듬히 넓어진다 */
const buildTrim = () => plate([[221, 75.6], [265, 75.6], [265, 81.6], [260, 81.6], [255.4, 78.2], [221, 78.2]], GUARD_HALF, 0.002, 0.0008);

export const buildDividedParts = () => buildSidewinderParts({
  body: 'paint', stock: 'paint', cover: 'paint', coverTip: 'green', bar: 'green', collar: 'paint', lamp: 'steel', hinge: 'polymer', magazine: 'cloth', base: 'worn',
  sheet: DECALS, decals: [['flag', ...MAGAZINE_ART]],
  extra: [['band', 'polymer', buildBand(), 0.6], ['band-screws', 'worn', buildBandScrews(), 0.3], ['trim', 'paint', buildTrim(), 0.7]],
});

export async function writeDivided(outputPath) {
  const { decal, ...surfaces } = await buildDividedTextures();
  await writeModel(outputPath, 'divided-we-stand', buildDividedParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/divided-we-stand.glb');
  await writeDivided(output);
  const { size } = await stat(output);
  console.log(`models/divided-we-stand.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
