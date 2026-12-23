// 식스 스트리트 헬라 만들기: 기본 헬라에 위장 칠과 강철 휠, 갱단 표시를 입힌다
// 왼쪽 면은 문서의 그림을 보고 맞췄고, 앞 덮개 그림과 오른쪽 면은 새로 그렸다. npm run make:hella-6th-street 로 다시 뽑는다.
import { buildSixthStreetTextures } from './hella-6th-street-textures.mjs';
import { runHella, steelWheels } from './make-hella.mjs';

export const LOOK = { wheels: steelWheels, dust: { strength: 0.55, tint: [1.25, 1, 0.75] } };

await runHella(import.meta.url, 'hella-6th-street', buildSixthStreetTextures, LOOK);
