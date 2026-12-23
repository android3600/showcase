// 퍼라이아 모델 만들기: 타이콘과 겉모습이 같고 윗몸의 작은 이름 각인만 다르다
// 수치를 바꾼 뒤 npm run make:pariah 로 다시 뽑는다
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildTyconParts } from './make-tycon.mjs';
import { writeModel } from './model-tools.mjs';
import { buildTyconTextures } from './tycon-textures.mjs';

const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/pariah.glb');
const { decal, ...surfaces } = await buildTyconTextures('PARIAH');
await writeModel(output, 'pariah', buildTyconParts(), surfaces, decal);
const { size } = await stat(output);
console.log(`models/pariah.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
