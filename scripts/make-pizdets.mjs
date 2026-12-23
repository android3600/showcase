// 피즈데츠 모델 만들기: 워든과 같은 몸체에 주황색 칠과 막힌 총열 덮개. 워든의 변형이다
// 모양을 고치려면 make-warden.mjs 를, 질감을 고치려면 pizdets-textures.mjs 를 바꾼 뒤 npm run make:pizdets 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPizdetsTextures } from './pizdets-textures.mjs';
import { buildPizdetsParts } from './make-warden.mjs';
import { writeModel } from './model-tools.mjs';

const { decal, ...surfaces } = await buildPizdetsTextures();
const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/pizdets.glb');
await writeModel(output, 'pizdets', buildPizdetsParts(), surfaces, decal);
const { size } = await stat(output);
console.log(`models/pizdets.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
