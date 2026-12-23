// 컷-오-매틱의 표면 질감: 몸체 전체에 옆에서 비추는 칠 한 장, 톱날과 부속 금속, 직접 그린 각인
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

/** 칠 그림이 덮는 자리 (원본 그림 384x192 의 화소). 윗면과 아랫면까지 접어 펴므로 옆모습보다 넓다 */
export const COAT = { left: 24, top: 52, width: 336, height: 84 };
const [WIDTH, HEIGHT] = [3072, 768];

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소). back 은 반대쪽 면에 붙는 짝 */
export const DECALS = {
  size: 2048,
  name: [0, 0, 2048, 260], nameBack: [0, 270, 2048, 260],
  ruler: [0, 540, 1024, 90], caution: [0, 640, 1024, 60], plate: [0, 710, 512, 110], foil: [0, 830, 1024, 130],
};
/** 큰 글자가 놓이는 자리: 가운데와 크기 (원본 그림의 화소), 기울기 */
export const NAME = { x: 284.6, y: 85.8, width: 98, height: 98 * (260 / 2048), lean: 0.017 };

/** 이름의 글자. 폭 9, 높이 10 칸에 그린 각진 획이다 */
const LETTERS = {
  C: 'M2 0H9V3.2H3.6V6.8H9L8 10H0V2Z', U: 'M0 0H3.4V6.8H5.6V0H9V8L7 10H0Z', T: 'M0 0H9V3.2H6.3V10H2.7V3.2H0Z',
  O: 'M2 0H9V8L7 10H0V2ZM3.5 3V7H5.5V3Z', M: 'M0 0H10L12 2V10H8.8V3.2H7.6V10H4.4V3.2H3.2V10H0Z',
  A: 'M2 0H9V10H5.7V7.4H3.3V10H0V2ZM3.3 3V4.8H5.7V3Z', I: 'M0 0H3.4V10H0Z', '=': 'M0 3H5V4.3H0ZM0 5.6H5V6.9H0Z', '-': 'M0 3.8H4.6V6.2H0Z',
};
const ADVANCE = { M: 12.7, I: 4.1, '=': 5.7, '-': 5.3 };

function nameSvg() {
  let at = 0;
  const glyphs = [...'CUT=O-MATIC'].map((letter) => {
    const path = `<path d="${LETTERS[letter]}" transform="translate(${at} 0)"/>`;
    at += ADVANCE[letter] ?? 9.7;
    return path;
  });
  const [, , width, height] = DECALS.name;
  const [tall, slant] = [height * 0.86, 0.36];
  const sx = (width - 40 - slant * tall) / (at - 0.7);
  // 앞 낱말은 가운데가 끊긴 글자다
  const cut = `<rect x="-20" y="4.75" width="49" height="0.8" fill="#000"/>`;
  return `<mask id="cut"><rect x="-20" y="-5" width="200" height="20" fill="#fff"/>${cut}</mask>
    <g transform="translate(${20 + slant * tall} ${height * 0.07}) skewX(${(-Math.atan(slant) * 180) / Math.PI}) scale(${sx} ${tall / 10})"><g mask="url(#cut)" fill-rule="evenodd">${glyphs.join('')}</g></g>`;
}

/**
 * 이름, 눈금 띠, 주의 문구, 손잡이 명판. 직접 그렸고 게임 이미지는 쓰지 않는다
 * @param {string} [over] 이름 위를 덮는 무늬 (원본 그림의 화소로 그린 SVG). 그 자리의 글자를 지운다
 */
async function drawDecals(over = '') {
  const { size } = DECALS;
  const [, , width, height] = DECALS.name;
  const scale = width / NAME.width;
  const turn = (NAME.lean * 180) / Math.PI;
  // 반대쪽 면에는 무늬가 좌우로 뒤집혀 비치므로 글자를 지우는 자리도 뒤집는다
  const word = ([, top], id, flip) => `<mask id="${id}"><rect width="${width}" height="${height}" fill="#fff"/>
      <g style="filter:brightness(0)" transform="translate(${width / 2} ${height / 2}) scale(${flip * scale} ${scale}) rotate(${turn}) translate(${-NAME.x} ${-NAME.y})">${over}</g></mask>
    <g transform="translate(0 ${top})"><g mask="url(#${id})" fill="#c9c8b6">${nameSvg()}</g></g>`;
  const font = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="bold"';
  const [, ruler] = DECALS.ruler;
  const ticks = Array.from({ length: 34 }, (_, i) => `<rect x="${14 + i * 30}" y="${ruler}" width="16" height="${i % 4 ? 16 : 30}" fill="#fff"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    ${word(DECALS.name, 'front', 1)}${word(DECALS.nameBack, 'back', -1)}
    <rect x="0" y="${ruler + 16}" width="1024" height="70" fill="#cfcdbc"/>${ticks.replaceAll('#fff', '#cfcdbc')}
    <g ${font} fill="#23201c"><text x="20" y="${ruler + 72}" font-size="50" textLength="600">KEEP HANDS CLEAR</text>
      <text x="770" y="${ruler + 72}" font-size="50">18 IN</text><circle cx="720" cy="${ruler + 54}" r="14"/></g>
    <g ${font} fill="#d9a893" fill-opacity="0.75"><text x="8" y="${DECALS.caution[1] + 46}" font-size="44" letter-spacing="5">RISK OF INJURY - WEAR EYE PROTECTION</text></g>
    <g ${font} fill="#d9b3a4" fill-opacity="0.9"><text x="256" y="${DECALS.plate[1] + 72}" font-size="62" letter-spacing="6" text-anchor="middle">CUT-O-MATIC</text></g>
    <g ${font} fill="#3b3d35" fill-opacity="0.6"><text x="40" y="${DECALS.foil[1] + 92}" font-size="76" letter-spacing="8">2-STROKE / 50:1 MIX</text></g>
  </svg>`;
  const ink = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  // 인쇄가 군데군데 벗겨진 자국
  for (let y = 0; y < 960; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const worn = smooth(layered(x / 26, y / 26, 4), 0.62, 0.7) * 0.8 + 0.12 * noise(x / 3, y / 3);
      const i = (y * size + x) * 4 + 3;
      ink[i] = Math.round(ink[i] * (1 - clamp(worn)));
    }
  }
  return sharp(ink, { raw: { width: size, height: size, channels: 4 } }).webp({ quality: 88 }).toBuffer();
}

/** 원본 그림의 화소로 그린 SVG 조각을 칠 그림 크기로 뽑는다 */
const drawLayer = (body, back) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="${COAT.left} ${COAT.top} ${COAT.width} ${COAT.height}">
  <rect x="0" y="0" width="384" height="192" fill="${back}"/>${body}</svg>`)).removeAlpha().raw().toBuffer();

const toLinear = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));

/** 기름때가 낀 가로 줄: 옆판 위쪽의 어두운 띠 */
export const GRIME = '<path d="M181 74.6L334 71L336 78L240 80.6L181 82Z" fill="#2c2a24" fill-opacity="0.62"/>';

/** 옆면에 새긴 빗금: 짧은 획 두 줄과 비스듬한 긴 획 */
const engraving = () => {
  const dash = (x, y, length) => `M${x} ${y}l${-0.36 * length} ${length}`;
  const top = [136.4, 141.6, 145, 148.6, 152.2, 156.4, 161.4].map((x) => dash(x, 80, 3.4));
  const bottom = [134.4, 144.4, 149, 152.6, 156, 159.6].map((x) => dash(x, 86, 3.6));
  return [...top, ...bottom, dash(125.4, 84, 14), dash(134, 88, 10), dash(131.6, 98, 5), dash(139.4, 94, 5.6)].join('');
};
/** 칠이 벗겨져 쇠가 드러난 자국 */
const BARE = `<path d="M117.4 79L121 78.4L123 77.6L124 79.4L127.6 80L130 82L129.6 86L131 87.6L126 88.2L124.4 86.6L121.6 89L119.4 87L116.8 88L118.6 84L116.6 82Z"/>`;

/**
 * 몸체 전체를 덮는 칠
 * @param {{ base: string, paint: string, seed: number }} look base 는 바탕색, paint 는 원본 그림의 화소로 그린 SVG 조각
 */
async function coat({ base, paint, seed }) {
  const [colors, marks, scratch] = await Promise.all([
    drawLayer(paint, base),
    // 빨강은 새긴 홈, 초록은 홈 가장자리의 닳은 빛, 파랑은 드러난 쇠
    drawLayer(`<g fill="none" stroke-linecap="round" style="isolation:isolate"><path d="${engraving()}" stroke="#0f0" stroke-width="1.3" transform="translate(0.35 0.1)"/><path d="${engraving()}" stroke="#f00" stroke-width="0.7"/></g><g fill="#00f">${BARE}</g>`, '#000'),
    scuffs(WIDTH, 260, seed),
  ]);
  return bake(WIDTH, HEIGHT, 1.1, (x, y) => {
    const [px, py] = [COAT.left + (x / WIDTH) * COAT.width, COAT.top + (y / HEIGHT) * COAT.height];
    const i = (y * WIDTH + x) * 3;
    const cloud = layered(px / 26 + seed, py / 20, 4);
    const fine = layered(px / 2.6, py / 2.2 + seed, 3);
    const soot = smooth(layered(px / 40 + 9, py / 6 + seed, 4), 0.44, 0.7); // 가로로 번진 때
    const grain = noise(x / 1.8, y / 1.8);
    const s = scratch(x, y);
    const [groove, rim, open] = [marks[i] / 255, marks[i + 1] / 255, marks[i + 2] / 255];
    const chip = smooth(fine, 0.72, 0.77) * smooth(cloud, 0.42, 0.62);
    const bare = clamp(open * smooth(fine, 0.36, 0.66) * 0.5 + 0.7 * chip + 0.32 * s);
    const tone = (0.74 + 0.5 * cloud + 0.08 * (grain - 0.5)) * (1 - 0.62 * soot) * (1 - 0.55 * groove);
    return {
      color: [0.3, 0.27, 0.25].map((steel, c) => mix(toLinear[colors[i + c]] * tone, steel, Math.max(bare, 0.55 * rim * smooth(fine, 0.3, 0.6)))),
      ao: 1,
      roughness: clamp(0.4 + 0.2 * (cloud - 0.5) + 0.22 * soot + 0.12 * bare + 0.2 * groove),
      metalness: clamp(0.12 + 0.55 * bare),
      height: 0.12 * grain + 0.25 * cloud - 0.5 * s - 0.7 * chip - 1.6 * groove - 0.5 * open * smooth(fine, 0.36, 0.66),
    };
  });
}

/** 기름에 전 톱날의 강철. 밝게 닳은 자리와 검은 때가 섞여 있다 */
async function oiled({ dark, bright, seed }) {
  const size = 1024;
  const scratch = await scuffs(size, 170, seed);
  return bake(size, size, 1.2, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 6, v * 6 + 2, 4, 6, 6);
    const patch = smooth(layered(u * 14 + 5, v * 14, 4, 14, 14), 0.45, 0.72);
    const grain = noise(u * 256, v * 256, 256, 256);
    const s = scratch(x, y);
    const worn = clamp(0.75 * patch + 0.6 * s);
    return {
      color: dark.map((c, i) => mix(c, bright[i], worn) * (0.75 + 0.5 * cloud)),
      ao: 1,
      roughness: clamp(0.46 + 0.2 * (cloud - 0.5) - 0.12 * worn + 0.05 * grain),
      metalness: 0.8,
      height: 0.15 * grain + 0.3 * patch - 0.4 * s,
    };
  });
}

/**
 * 컷-오-매틱과 변형이 함께 쓰는 질감
 * @param {{ base: string, paint: string, over?: string, seed: number }} look over 는 글자 위까지 덮는 무늬
 */
export async function buildSawTextures({ over, ...look }) {
  const [painted, bar, teeth, black, dark, chrome, foil, decal] = await Promise.all([
    coat(look),
    oiled({ dark: [0.055, 0.057, 0.055], bright: [0.2, 0.2, 0.19], seed: 702 }),
    oiled({ dark: [0.07, 0.072, 0.068], bright: [0.34, 0.34, 0.32], seed: 703 }),
    matte([0.02, 0.021, 0.021], 0.2, 704), matte([0.009, 0.009, 0.009], 0.2, 705), satin([0.52, 0.5, 0.47], 0.9, 0.3, 706),
    satin([0.36, 0.38, 0.31], 0.35, 0.42, 707), drawDecals(over),
  ]);
  return { coat: painted, bar, teeth, black, dark, chrome, foil, decal };
}

/** 주황빛 붉은 몸체에 검붉은 톱 덮개 */
export const buildCutOMaticTextures = () => buildSawTextures({
  base: '#7d2c10',
  paint: `<rect x="179.6" y="0" width="205" height="192" fill="#632014"/>${GRIME}
    <path d="M334 76L384 70V192H334Z" fill="#6c270e"/><path d="M142 95H167.5V104H146L142 110Z" fill="#8f5442"/>`,
  seed: 701,
});
