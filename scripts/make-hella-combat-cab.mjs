// 컴뱃캡 헬라 만들기: 기본 헬라에 노란 택시 칠과 바둑판 띠를 입힌다
// 왼쪽 면은 문서의 그림을 보고 맞췄고, 앞 덮개 그림과 오른쪽 면은 새로 그렸다. npm run make:hella-combat-cab 으로 다시 뽑는다.
import { buildCombatCabTextures } from './hella-combat-cab-textures.mjs';
import { runHella } from './make-hella.mjs';

export const LOOK = { paint: { roof: 'roof' }, dust: { strength: 0.35, tint: [0.75, 0.62, 0.5] } };

await runHella(import.meta.url, 'hella-combat-cab', buildCombatCabTextures, LOOK);
