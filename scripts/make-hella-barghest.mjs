// 바게스트 헬라 만들기: 인포서에서 경광등과 경찰 표시를 떼고 연회색 칠과 강철 휠, 연두색 표시를 입힌다
// 왼쪽 앞은 문서의 그림을 보고 맞췄고, 뒷면과 오른쪽 면은 인포서를 따랐다. npm run make:hella-barghest 로 다시 뽑는다.
import { body, runHella, steelWheels, sticker } from './make-hella.mjs';
import { buildBarghestTextures } from './hella-barghest-textures.mjs';
import { enforcerLook } from './make-hella-enforcer.mjs';

/** 앞뒤 펜더의 둥근 표시 [앞뒤 자리, 높이, 지름] */
const EMBLEMS = [[-1.32, 0.865, 0.13], [2.09, 0.9, 0.12]];

export const LOOK = enforcerLook({
  police: false,
  wheels: () => steelWheels().map(([name, surface, list]) => [name, surface === 'black' ? surface : 'wheel', list]),
  paint: { mirrors: 'armor' }, dust: { strength: 0.6, tint: [0.72, 0.58, 0.44] },
  badges: () => EMBLEMS.flatMap(([x, y, size]) => [sticker(body.side, 'emblem', x, y, size, size, 0.005), sticker(body.right, 'emblem', -x, y, size, size, 0.005)]),
});

await runHella(import.meta.url, 'hella-barghest', buildBarghestTextures, LOOK);
