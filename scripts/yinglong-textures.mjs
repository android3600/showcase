// 잉롱의 표면 질감: 디안과 같은 검은 합성수지에 은빛 강철 몸체, 붉은 경고 표지
import { commonTextures, decals, DECALS } from './dian-textures.mjs';
import { satin } from './tamayura-textures.mjs';

const [, top, width, height] = DECALS.warning;

/** 붉은 바탕에 '주의' 한자와 세모 표시. 획을 직접 그렸고 게임 이미지는 쓰지 않는다 */
const WARNING = `<g transform="translate(0 ${top})"><path d="M6 6H${width - 6}V${height - 6}H6Z" fill="#b3130c"/>
  <path d="M6 6H${width - 6}V22H6Z" fill="#7d0d08"/>
  <g stroke="#e9e4dc" stroke-linejoin="round">
    <g transform="translate(70 112) scale(2.1)" stroke-width="7.5"><path d="M10 14L28 26M4 42L22 52M8 92L28 64M62 4L70 16M40 24H96M44 54H92M36 90H100M68 24V90"/></g>
    <g transform="translate(318 112) scale(2.1)" stroke-width="7"><path d="M50 0V12M14 14H86M34 18L38 30M66 18L62 30M6 34H94M24 44H76V70H24ZM24 57H76M14 78L8 94M32 76V90Q32 96 42 96H62Q70 96 70 86M48 74L54 84M80 76L92 90"/></g>
    <path d="M784 62L944 352H624Z" stroke-width="22"/><path d="M784 160V262M784 292V318" stroke-width="26"/></g></g>`;

export async function buildYinglongTextures() {
  const [common, steel, frame, strut, housing, optic, scope, decal] = await Promise.all([
    commonTextures(), satin([0.5, 0.505, 0.51], 0.85, 0.32, 111), satin([0.3, 0.31, 0.31], 0.75, 0.38, 112),
    satin([0.16, 0.168, 0.166], 0.65, 0.4, 113), satin([0.44, 0.44, 0.47], 0.95, 0.24, 114),
    satin([0.42, 0.41, 0.42], 0.35, 0.42, 115), satin([0.12, 0.123, 0.126], 0.55, 0.5, 116), decals({ model: '#d6d2cc', extra: WARNING }),
  ]);
  return { ...common, steel, frame, strut, housing, optic, scope, decal };
}
