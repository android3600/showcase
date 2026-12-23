// MA70 HB 의 표면 질감: 잿빛 몸체, 누런 쇠, 초록 탄약 상자, 직접 그린 각인
import { paste, worn } from './carnage-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, name: [0, 0, 1024, 256], ammo: [0, 300, 1024, 512] };

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';
/** 손잡이의 이름 각인과 탄약 상자의 표기. 원본에서 읽히지 않아 직접 지어 그렸다 */
export const marks = (name, color, opacity) => paste(`
  <text ${FONT} font-size="150" fill="#c9ccc8" fill-opacity="0.6" transform="translate(40 180) scale(${Math.min(1.1, 10.5 / name.length)} 1)">${name}</text>
  <g fill="${color}" fill-opacity="${opacity}"><text ${FONT} font-size="170" transform="translate(30 460) scale(1.1 1)">MA70</text>
    <text ${FONT} font-size="84" transform="translate(34 570) scale(1.1 1)">EXPLOSIVE</text><path d="M34 610H700V626H34ZM34 650H240V740H34ZM270 650H700V680H270ZM270 710H560V740H270Z"/></g>`);

/** MA70 계열이 함께 쓰는 쇠붙이와 고무 */
export async function buildBase() {
  const [polymer, dark, steel] = await Promise.all([
    matte([0.058, 0.061, 0.06], 0.3, 811), matte([0.018, 0.018, 0.019], 0.45, 812), satin([0.52, 0.52, 0.51], 0.95, 0.26, 813),
  ]);
  return { polymer, dark, steel };
}

export async function buildMa70Textures() {
  const [base, frame, chamber, gunmetal, bronze, box, leg, decal] = await Promise.all([
    buildBase(), matte([0.09, 0.1, 0.094], 0.4, 821), worn([0.15, 0.17, 0.17], [0.34, 0.35, 0.34], 822, { metalness: 0.55, rough: 0.36, wear: 0.8 }),
    satin([0.11, 0.112, 0.11], 0.9, 0.3, 823), satin([0.17, 0.165, 0.135], 0.85, 0.34, 824),
    worn([0.055, 0.082, 0.045], [0.2, 0.21, 0.18], 825, { metalness: 0.15, rough: 0.48 }),
    worn([0.36, 0.37, 0.36], [0.16, 0.16, 0.155], 826, { metalness: 0.7, rough: 0.36 }), marks('MA70 HB', '#c8cfa8', 0.35),
  ]);
  return { ...base, frame, chamber, gunmetal, bronze, box, leg, decal };
}
