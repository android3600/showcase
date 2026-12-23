// 체서피크 모델 만들기: 블랙월 건과 같은 모양에 붉은색과 잿빛 얼룩무늬. 블랙월 건의 변형이다
// 모양을 고치려면 make-blackwall.mjs 를, 질감을 고치려면 chesapeake-textures.mjs 를 바꾼 뒤 npm run make:chesapeake 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChesapeakeTextures } from './chesapeake-textures.mjs';
import { buildChesapeakeParts } from './make-blackwall.mjs';
import { writeModel } from './model-tools.mjs';

const { decal, ...surfaces } = await buildChesapeakeTextures();
const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/chesapeake.glb');
await writeModel(output, 'chesapeake', buildChesapeakeParts(), surfaces, decal);
const { size } = await stat(output);
console.log(`models/chesapeake.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
