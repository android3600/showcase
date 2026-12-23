// 리버티와 콩고의 표면 질감. 두 총은 모양이 같고 질감과 각인만 다르다
import sharp from 'sharp';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { grip, plainMetal } from './unity-textures.mjs';

/** 결이 고운 무광 강철. 손이 닿는 곳이 조금 밝게 닳아 있다 */
async function parkerized(base, seed) {
  const size = 1024;
  const scratch = await scuffs(size, 100, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const grain = noise(u * 300, v * 300, 300, 300);
    const wear = smooth(layered(u * 7 + 3, v * 7, 4, 7, 7), 0.58, 0.8);
    const s = scratch(x, y);
    const tone = mix(base, base * 1.45, wear) + 0.03 * (cloud - 0.5) + 0.12 * s;
    return {
      color: [tone, tone * 1.01, tone * 0.95],
      ao: 1,
      roughness: clamp(0.46 + 0.16 * (cloud - 0.5) + 0.05 * grain - 0.06 * wear),
      metalness: 0.8,
      height: 0.25 * grain - 0.4 * s,
    };
  });
}

/** 보는 자리마다 푸른빛과 자줏빛이 번갈아 도는 검은 광택 금속 */
async function oilBlack() {
  const size = 1024;
  const scratch = await scuffs(size, 40, 31);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const hue = smooth(layered(u * 3, v * 4, 3, 3, 4), 0.32, 0.68);
    const cloud = layered(u * 6, v * 6, 4, 6, 6);
    const s = scratch(x, y);
    const tone = 0.9 + 0.2 * cloud;
    return {
      color: [[0.045, 0.075], [0.052, 0.042], [0.07, 0.088]].map(([blue, violet]) => mix(blue, violet, hue) * tone + 0.08 * s),
      ao: 1,
      roughness: clamp(0.27 + 0.12 * (cloud - 0.5)),
      metalness: 0.9,
      height: -0.3 * s,
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024, emblem: [0, 0, 340, 340], caliber: [360, 0, 512, 130], motto: [0, 360, 1024, 250], seal: [0, 630, 180, 360],
};

const at = ([x, y]) => `transform="translate(${x} ${y})"`;
const LATIN = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="700"';
const KANJI = 'font-family="IPAPGothic, IPAGothic, Noto Sans CJK JP, sans-serif"';

const caliber = (ink) => `<text ${at(DECALS.caliber)} x="256" y="98" text-anchor="middle" font-size="96"
  textLength="440" lengthAdjust="spacingAndGlyphs" ${LATIN} fill="${ink}">CAL .45</text>`;

/** 파낸 것처럼 보이게 어두운 획 아래로 밝은 획을 살짝 어긋나게 겹친다 */
const engraved = (draw) => `${draw('#c4bccd', 4)}${draw('#08070a', 0)}`;

const render = (content) => sharp(Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">${content}</svg>`,
)).ensureAlpha().webp({ quality: 90 }).toBuffer();

/** 리버티: 횃불을 넣은 둥근 문양. 직접 그렸고 게임 이미지는 쓰지 않는다 */
const libertyDecals = () => render(`
  <g ${at(DECALS.emblem)} fill="none" stroke="#c2c4bd" stroke-width="7" opacity="0.6">
    <circle cx="170" cy="170" r="160"/><circle cx="170" cy="170" r="108" stroke-width="5"/>
    <circle cx="170" cy="170" r="134" stroke-width="20" stroke-dasharray="5 9.8"/>
    <g fill="#c2c4bd" stroke="none">
      <path d="M170 82 C198 112 200 130 188 146 H152 C138 128 146 112 158 106 C160 118 166 118 170 82 z"/>
      <path d="M136 152 h68 l-10 18 h-48 z M156 176 h28 l-8 78 h-12 z"/>
    </g>
  </g>${caliber('#e2e6e8')}`);

/** 콩고: 옆면의 사자성어와 손잡이의 이름 */
const kongouDecals = () => render(`
  <g ${at(DECALS.motto)}>${engraved((ink, shift) => `<text x="${512 + shift}" y="${204 + shift}" text-anchor="middle"
    font-size="216" textLength="980" ${KANJI} fill="${ink}" stroke="${ink}" stroke-width="7">磨穿鉄硯</text>`)}</g>
  <g ${at(DECALS.seal)} font-size="160" text-anchor="middle" ${KANJI} fill="#b9b3c2" stroke="#b9b3c2" stroke-width="5">
    <text x="90" y="150">金</text><text x="90" y="330">剛</text>
  </g>${caliber('#2a0618')}`);

export async function buildLibertyTextures() {
  const [body, gripMaps, dark, chamber, lip, decal] = await Promise.all([
    parkerized(0.15, 12), grip(), plainMetal([0.085, 0.086, 0.088], 0.38, 6), plainMetal([0.4, 0.47, 0.5], 0.24, 4),
    plainMetal([0.5, 0.45, 0.32], 0.32, 9), libertyDecals(),
  ]);
  return { body, grip: gripMaps, dark, chamber, lip, decal };
}

export async function buildKongouTextures() {
  const [body, gripMaps, dark, chamber, lip, decal] = await Promise.all([
    oilBlack(), grip(0.6), plainMetal([0.06, 0.055, 0.07], 0.28, 6), plainMetal([0.5, 0.035, 0.24], 0.2, 4),
    plainMetal([0.52, 0.5, 0.52], 0.24, 9), kongouDecals(),
  ]);
  return { body, grip: gripMaps, dark, chamber, lip, decal };
}
