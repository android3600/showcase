// 야구 방망이 모델 만들기: 통나무를 깎은 모양을 models/baseball-bat.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// XMOD2, 금도금, 베이비 부머도 이 몸통에 질감과 볼트만 바꿔 만든다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:baseball-bat 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildBolts, stationAt, stationsOf, wrapBody } from './bat-tools.mjs';
import { buildBaseballBatTextures } from './baseball-bat-textures.mjs';
import { shade, writeModel } from './model-tools.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 손잡이가 -X, 굵은 끝이 +X
export const X = (px) => (px - 192) / 100;

/** 방망이의 옆모습 [화소 x, 반지름(화소)] */
const OUTLINE = [
  [32.1, 0], [32.1, 5], [32.4, 7.6], [33.8, 9.7], [36, 10.5], [37.8, 10.1], [39.6, 8.8], [41.2, 7.1], [42.6, 6.1], [44.6, 5.7], [50, 5.6],
  [90, 5.55], [130, 5.55], [165, 5.65], [176, 6], [186, 6.55], [197, 7.2], [208, 7.9], [219, 8.6], [230, 9.3], [241, 10], [252, 10.6],
  [264, 11.05], [278, 11.3], [300, 11.35], [325, 11.35], [340, 11.3], [345, 10.8], [348.2, 9.4], [350.4, 7], [351.5, 4], [351.8, 0],
];
export const STATIONS = stationsOf(OUTLINE);
export const batAt = (u) => stationAt(STATIONS, u);

/**
 * 방망이 부품
 * @param {{ bolts?: Parameters<typeof buildBolts>[0] }} [options] bolts 는 굵은 쪽에 박을 볼트
 * @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]}
 */
export function buildBatParts({ bolts = [] } = {}) {
  const parts = [{ name: 'body', geometry: wrapBody(STATIONS, X), material: { surface: 'body' } }];
  if (bolts.length) parts.push({ name: 'bolts', geometry: buildBolts(bolts, STATIONS, X), material: { surface: 'bolt' } });
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.12, strength: 1.5 });
  return parts;
}

export async function writeBaseballBat(outputPath) {
  await writeModel(outputPath, 'baseball-bat', buildBatParts(), await buildBaseballBatTextures(batAt));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/baseball-bat.glb');
  await writeBaseballBat(output);
  const { size } = await stat(output);
  console.log(`models/baseball-bat.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
