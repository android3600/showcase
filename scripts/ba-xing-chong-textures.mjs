// 바 싱 총의 표면 질감: 주오의 숯빛 몸체에 검붉은 조준 장치와 덮개, 닳은 노란 띠, 붉은 경고 표지
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, smooth } from './texture-tools.mjs';
import { buildZhuoTextures, DECALS, decals } from './zhuo-textures.mjs';

const [LEFT, TOP] = DECALS.warning;

/** 아래를 향한 붉은 세모와 그 안의 폭발 무늬. 직접 그렸고 게임 이미지는 쓰지 않는다 */
const WARNING = `<g transform="translate(${LEFT} ${TOP})">
  <path d="M8 8H532L270 472Z" fill="#c9c2bf"/><path d="M62 42H478L270 412Z" fill="#b23a40"/>
  <g fill="#e6cfca"><circle cx="270" cy="170" r="38"/>
    ${Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45} 270 170)" d="M258 118L270 ${i % 2 ? 84 : 66}L282 118Z"/>`).join('')}</g>
  <path d="M252 270H288V316H252ZM252 330H288V360H252Z" fill="#e6cfca"/></g>`;

/** 강철 위에 칠한 노란 띠. 가장자리가 닳아 바탕이 드러난다 */
function wornYellow() {
  const size = 512;
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const paint = smooth(layered(u * 14, v * 14, 4, 14, 14), 0.22, 0.34);
    const grain = noise(u * 180, v * 180, 180, 180);
    return {
      color: [mix(0.32, 0.62, paint), mix(0.35, 0.47, paint), mix(0.34, 0.035, paint)],
      ao: 1, roughness: clamp(mix(0.32, 0.46, paint) + 0.05 * grain), metalness: mix(0.9, 0.1, paint), height: 0.4 * paint + 0.04 * grain,
    };
  });
}

export async function buildBaXingChongTextures() {
  const [base, crimson, maroon, yellow, decal] = await Promise.all([
    buildZhuoTextures(), satin([0.17, 0.018, 0.024], 0.45, 0.34, 621), satin([0.05, 0.018, 0.022], 0.45, 0.4, 622), wornYellow(), decals(WARNING),
  ]);
  return { ...base, crimson, maroon, yellow, decal };
}
