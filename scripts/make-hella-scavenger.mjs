// 스캐빈저 헬라 만들기: 기본 헬라에 짝이 맞지 않는 문과 앞 덮개, 녹슨 강철 휠, 낙서를 입힌다
// 왼쪽 면은 문서의 그림을 보고 맞췄고, 낙서와 오른쪽 면은 새로 그렸다. npm run make:hella-scavenger 로 다시 뽑는다.
import { buildScavengerTextures } from './hella-scavenger-textures.mjs';
import { runHella, steelWheels } from './make-hella.mjs';

export const LOOK = { wheels: steelWheels, paint: { doors: 'doors', hood: 'hood' }, dust: { strength: 0.6, tint: [0.75, 0.6, 0.48] } };

await runHella(import.meta.url, 'hella-scavenger', buildScavengerTextures, LOOK);
