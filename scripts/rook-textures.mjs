// 룩의 표면 질감: 가장자리가 검게 번진 붉은 도색, 은빛 앞코, 매끈한 손잡이
import { body, decals, paintJob, stipple } from './lexington-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

const RED = '#8a1c22';

/** 옆모습 화소 좌표로 뿌린 붉은 칠. 테두리를 흐리게 해 검은 몸체로 번지게 한다 */
const spray = () => `<defs><filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter></defs>
  <g fill="${RED}" filter="url(#soft)">
    <path d="M292 60 H1022 V240 L950 250 H660 L600 256 H330 L292 236 z"/>
    <path d="M362 290 H440 L560 330 L552 384 L500 404 H400 L336 440 z"/>
    <path d="M322 446 H378 L340 636 L250 672 z"/>
    <path d="M396 448 H418 L372 690 L226 756 L246 690 L340 664 L358 640 z"/>
    <path d="M610 370 H1022 V560 H610 z"/>
  </g>`;

export async function buildRookTextures() {
  const [paint, bodyMaps, grip, silver, bracket, dark, steel, decal] = await Promise.all([
    paintJob(spray(), [0.05, 0.053, 0.052], 0.25), body(), stipple(0.18), plainMetal([0.3, 0.3, 0.315], 0.4, 15),
    plainMetal([0.13, 0.135, 0.13], 0.42, 3), plainMetal([0.035, 0.036, 0.038], 0.42, 6),
    plainMetal([0.33, 0.33, 0.335], 0.32, 9), decals(),
  ]);
  return { paint, body: bodyMaps, grip, silver, bracket, dark, steel, decal };
}
