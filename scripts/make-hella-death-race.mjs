// 데스레이스 헬라 만들기: 인포서에서 경광등과 경찰 표시를 떼고 흙먼지 앉은 검은 칠을 입힌다
// 왼쪽 면은 문서의 그림을 보고 맞췄고, 뒷면과 오른쪽 면은 인포서를 따랐다. npm run make:hella-death-race 로 다시 뽑는다.
import { body, runHella, sticker } from './make-hella.mjs';
import { buildDeathRaceTextures } from './hella-death-race-textures.mjs';
import { enforcerLook } from './make-hella-enforcer.mjs';

export const LOOK = enforcerLook({
  police: false, vents: false,
  paint: { mirrors: 'black' }, dust: { strength: 0.3, tint: [0.8, 0.7, 0.6] },
  badges: () => [sticker(body.side, 'emblem', 1.84, 0.97, 0.1, 0.1, 0.005), sticker(body.right, 'emblem', -1.84, 0.97, 0.1, 0.1, 0.005)],
});

await runHella(import.meta.url, 'hella-death-race', buildDeathRaceTextures, LOOK);
