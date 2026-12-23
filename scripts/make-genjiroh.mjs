// 겐지로 모델 만들기: 유키무라와 같은 모양에 금빛 조준 장치와 빗금이 든 흰 몸체. 유키무라의 변형이다
// 모양을 고치려면 make-yukimura.mjs 를, 질감을 고치려면 genjiroh-textures.mjs 를 바꾼 뒤 npm run make:genjiroh 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGenjirohTextures } from './genjiroh-textures.mjs';
import { buildGenjirohParts } from './make-yukimura.mjs';
import { writeModel } from './model-tools.mjs';

const { decal, ...surfaces } = await buildGenjirohTextures();
const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/genjiroh.glb');
await writeModel(output, 'genjiroh', buildGenjirohParts(), surfaces, decal);
const { size } = await stat(output);
console.log(`models/genjiroh.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
