// 스키피 모델 만들기: 유키무라와 같은 모양에 노란 조준 장치와 벗겨진 흰 칠. 유키무라의 변형이다
// 모양을 고치려면 make-yukimura.mjs 를, 질감을 고치려면 skippy-textures.mjs 를 바꾼 뒤 npm run make:skippy 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSkippyTextures } from './skippy-textures.mjs';
import { buildSkippyParts } from './make-yukimura.mjs';
import { writeModel } from './model-tools.mjs';

const { decal, ...surfaces } = await buildSkippyTextures();
const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/skippy.glb');
await writeModel(output, 'skippy', buildSkippyParts(), surfaces, decal);
const { size } = await stat(output);
console.log(`models/skippy.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
