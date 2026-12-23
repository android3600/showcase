// 아킬레스의 표면 질감: 올리브빛 검은 개머리판, 매끈한 검은 총열 덮개, 은빛 지붕, 잿빛 틀, 고무 손잡이, 직접 그린 각인
import sharp from 'sharp';
import { paint } from './grit-textures.mjs';
import { sandRubber } from './metel-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024, maker: [0, 0, 1024, 130], model: [0, 150, 700, 130], tag: [730, 150, 90, 420], warning: [0, 300, 640, 120], emblem: [0, 440, 300, 220],
};

const FONT = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';

/**
 * 제조사, 모델 이름, 띠 위의 표식, 주의 문구, 독수리 표식. 직접 그렸고 게임 이미지는 쓰지 않는다
 * @param {{ ink?: string, more?: string }} [options] ink 는 이름판 글자색, more 는 변형 모델이 아래 빈자리에 더 그리는 그림
 */
export const decals = ({ ink = '#9a9ca4', more = '' } = {}) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
  <text ${FONT} font-size="140" fill="#8f8c7c" fill-opacity="0.85" transform="translate(10 115) scale(1.38 1)">MILITECH</text>
  <text ${FONT} font-size="120" fill="${ink}" fill-opacity="0.85" transform="translate(16 258) scale(1.45 1)">M-179E</text>
  <g transform="translate(730 150)" fill="#4f5a2c"><path d="M12 150H78V270H12Z"/><path d="M45 168L70 214L45 252L20 214Z" fill="#c7c9a8"/>
    <path d="M20 300H70V312H20ZM20 326H56V338H20Z" fill="#3a3d3c"/></g>
  <g transform="translate(0 300)"><path d="M62 14L112 104H12Z" fill="none" stroke="#a79a55" stroke-width="10" stroke-linejoin="round"/>
    <path d="M57 42H67V74H57ZM57 82H67V92H57Z" fill="#a79a55"/>
    <text ${FONT} font-size="46" fill="#8b8d90" x="140" y="54">EM CHARGE</text><text ${FONT} font-size="30" fill="#8b8d90" x="140" y="98">KEEP CLEAR OF MUZZLE</text></g>
  <g transform="translate(0 440)" fill="#a7abab" fill-opacity="0.75"><path d="M150 14L172 46L262 28L236 78L190 90L176 132L150 150L124 132L110 90L64 78L38 28L128 46Z"/>
    <path d="M30 174H270V188H30Z"/></g>${more}</svg>`)).ensureAlpha().webp({ quality: 90 }).toBuffer();

/** 각인을 뺀 나머지 표면 */
export async function commonTextures() {
  const [stock, black, silver, frame, guard, grip, receiver, dark, edge, steel, stripe] = await Promise.all([
    satin([0.05, 0.05, 0.04], 0.5, 0.4, 61), satin([0.02, 0.02, 0.023], 0.6, 0.32, 62), satin([0.5, 0.5, 0.48], 0.95, 0.34, 63),
    matte([0.088, 0.097, 0.097], 0.3, 64), matte([0.1, 0.1, 0.105], 0.35, 65), sandRubber([0.075, 0.081, 0.085]),
    matte([0.05, 0.055, 0.054], 0.45, 66), matte([0.012, 0.012, 0.014], 0.4, 67), matte([0.3, 0.315, 0.31], 0.7, 68),
    satin([0.42, 0.43, 0.43], 0.95, 0.25, 69), paint([0.6, 0.6, 0.57], 70),
  ]);
  return { stock, black, silver, frame, guard, grip, receiver, dark, edge, steel, stripe };
}

export async function buildAchillesTextures() {
  const [common, decal] = await Promise.all([commonTextures(), decals()]);
  return { ...common, decal };
}
