// 버즈소 모델 만들기: 펄서와 같은 모양에 청록과 황토색 얼룩무늬. 펄서의 변형이다
// 모양을 고치려면 make-pulsar.mjs 를, 질감을 고치려면 buzzsaw-textures.mjs 를 바꾼 뒤 npm run make:buzzsaw 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBuzzsawTextures } from './buzzsaw-textures.mjs';
import { buildBuzzsawParts } from './make-pulsar.mjs';
import { writeModel } from './model-tools.mjs';

const { decal, ...surfaces } = await buildBuzzsawTextures();
const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/buzzsaw.glb');
await writeModel(output, 'buzzsaw', buildBuzzsawParts(), surfaces, decal);
const { size } = await stat(output);
console.log(`models/buzzsaw.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
