// 프레쥬디스 모델 만들기: 마사무네와 같은 모양에 주황 칠과 스티커를 입혀 models/prejudice.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:prejudice 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildMasamuneParts, DEFAULT_DECALS, onBody } from './make-masamune.mjs';
import { writeModel } from './model-tools.mjs';
import { buildPrejudiceTextures, DECALS } from './prejudice-textures.mjs';

/** 덮개와 개머리판에 박힌 큰 나사 [화소 x, 화소 y] */
const BOLTS = [[98, 59.2], [130, 59.2], [41.6, 96.6], [91.4, 117.6]];

const STICKERS = [
  ['tag', 0.235, 0.169, 76, 64.6, 0.0045],
  ['club', 0.18, 0.18, 52.4, 98.8, 0.0025],
  ['skull', 0.19, 0.19, 72.8, 98.8, 0.0025],
  ['label', 0.17, 0.0565, 254.6, 68.4, 0.0035],
];

export const buildPrejudiceParts = () => buildMasamuneParts({
  butt: 'frame', hull: 'orange', cover: 'frame', channel: 'dark', latches: 'orange', body: 'orange', base: 'base', accent: 'dark', sheet: DECALS,
  // 마사무네의 붉은 점과 문장은 빼고 이름만 남긴다
  decals: [...DEFAULT_DECALS.filter(([name]) => name === 'model' || name === 'scope'), ...STICKERS],
  extra: [
    ['bolts', 'dark', BOLTS.flatMap(([px, py]) => onBody(px, py, 0.026, 0.004)), 0.4],
    ['bolt-heads', 'edge', BOLTS.flatMap(([px, py]) => onBody(px, py, 0.013, 0.008)), 0.4],
  ],
});

export async function writePrejudice(outputPath) {
  const { decal, ...surfaces } = await buildPrejudiceTextures();
  await writeModel(outputPath, 'prejudice', buildPrejudiceParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/prejudice.glb');
  await writePrejudice(output);
  const { size } = await stat(output);
  console.log(`models/prejudice.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
