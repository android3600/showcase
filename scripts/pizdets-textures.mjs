// 피즈데츠의 표면 질감: 두 톤의 주황색 칠, 검은 강철, 노란 끈, 직접 그린 글자. 모양은 블랙월 건의 변형이다
import { decals, rubber } from './blackwall-textures.mjs';
import { camouflage } from './chesapeake-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';

// 검게 칠한 자리 [화소 x, 화소 y]: 총열 뿌리의 뒤, 레일 앞쪽 끝, 앞손잡이의 모서리와 네모 자국
const BLACK = [
  '1001 212 1010 222 1018 240 1022 262 1016 304 1001 304', '1176 252 1262 252 1262 304 1213 304 1208 278',
  '1206 300 1240 300 1240 342 1226 338 1210 316', '1073 512 1090 512 1090 538 1073 538',
];

/** 기름방울이 얹힌 SOVOIL 글자와 총열 덮개의 붉은 글자 */
const MARKS = `<g transform="translate(220 910)" fill="#191513" font-family="Liberation Sans, Arial, sans-serif" font-weight="700">
    ${[['S', 4, 84], ['O', 103, 62], ['V', 189, 62], ['O', 264, 84], ['I', 378, 62], ['L', 414, 62]]
    .map(([letter, x, size]) => `<text transform="translate(${x} 104) scale(1.7 0.94)" font-size="${size * 0.95}">${letter}</text>`).join('')}
    <path d="M222 0C228 18 240 26 240 38A18 18 0 0 1 204 38C204 26 216 18 222 0Z" fill="#4b5a5e"/></g>
  <text x="870" y="966" text-anchor="middle" font-family="Liberation Sans, Arial, sans-serif" font-weight="700" font-size="58" fill="#e2452a">СОВОЙЛ</text>`;

export async function buildPizdetsTextures() {
  const [camo, gunmetal, strap, polymer, cable, silver, dark, decal] = await Promise.all([
    camouflage({ patches: BLACK, base: [0.42, 0.09, 0.02], shade: [0.27, 0.046, 0.012], patch: [0.03, 0.032, 0.034], seed: 211 }),
    satin([0.12, 0.122, 0.12], 0.9, 0.34, 212), satin([0.46, 0.27, 0.02], 0, 0.55, 213),
    rubber(0.034, 1), rubber(0.02, 2), satin([0.66, 0.67, 0.67], 0.9, 0.3, 93), plainMetal([0.04, 0.041, 0.044], 0.42, 94),
    decals({ ink: '#e8c0a4', serial: '#d9a184', line: '#d68a5c', groove: '#33110a', marks: MARKS }),
  ]);
  return { camo, gunmetal, strap, polymer, cable, silver, dark, decal };
}
