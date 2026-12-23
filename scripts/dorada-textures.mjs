// 라 칭고나 도라다의 표면 질감: 덩굴무늬를 새긴 금빛 슬라이드와 손잡이 장식. 나머지는 누에와 같다
import sharp from 'sharp';
import { matte, pebbles, silver } from './nue-textures.mjs';
import { bake, clamp, createRandom, layered, mix, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 말린 덩굴 하나와 거기서 난 잎. 중심에서 바깥으로 풀리는 소용돌이로, 폭은 약 100화소 */
export const curl = `<g fill="none" stroke="#fff" stroke-linecap="round">
    <path d="M4 2 C10 -8 -8 -16 -16 -2 C-24 16 2 32 22 18 C44 2 32 -36 -4 -38" stroke-width="9"/>
    <path d="M-4 -38 C-32 -40 -52 -22 -62 6" stroke-width="7"/></g>
  <g fill="#fff"><circle cx="2" cy="2" r="8"/>
    <path d="M30 6 C48 0 58 10 60 28 C46 28 34 22 30 6 z"/>
    <path d="M18 24 C22 40 14 52 -4 56 C-6 42 2 30 18 24 z"/>
    <path d="M28 -22 C36 -40 52 -42 64 -34 C56 -20 42 -16 28 -22 z"/>
    <path d="M-30 -30 C-44 -40 -44 -54 -34 -62 C-24 -52 -22 -42 -30 -30 z"/></g>`;

/** 이음매 없이 반복되는 덩굴무늬를 밝기로 받는다 (0~1) */
async function scrollwork(size, cells, seed) {
  const random = createRandom(seed);
  const step = size / cells;
  const curls = Array.from({ length: cells * cells }, (_, i) => {
    const [column, row] = [i % cells, Math.floor(i / cells)];
    const x = (column + 0.5 + 0.24 * (random() - 0.5)) * step;
    const y = (row + (column % 2 ? 0.25 : 0.75) + 0.24 * (random() - 0.5)) * step;
    const scale = (step / 100) * (0.92 + 0.2 * random());
    const turn = Math.round(random() * 360);
    const flip = (column + row) % 2 ? -scale : scale;
    // 가장자리에 걸친 무늬는 반대쪽에도 그린다
    return [-size, 0, size].flatMap((dx) => [-size, 0, size].map((dy) => [x + dx, y + dy]))
      .filter(([cx, cy]) => cx > -step && cx < size + step && cy > -step && cy < size + step)
      .map(([cx, cy]) => `<g transform="translate(${cx} ${cy}) rotate(${turn}) scale(${flip} ${scale})">${curl}</g>`).join('');
  });
  const raw = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <rect width="100%" height="100%" fill="#000"/>${curls.join('')}</svg>`)).greyscale().raw().toBuffer();
  return (x, y) => raw[y * size + x] / 255;
}

/**
 * 덩굴무늬를 돋을새김한 금
 * @param {number[]} ground 무늬 사이 바닥의 색
 * @param {number} cells 한 변에 들어가는 덩굴 수
 */
async function engraved(ground, cells, seed) {
  const size = 1024;
  const [pattern, scratch] = await Promise.all([scrollwork(size, cells, seed), scuffs(size, 50, seed)]);
  return bake(size, size, 1.6, (x, y) => {
    const raised = pattern(x, y);
    const cloud = layered((x / size) * 5, (y / size) * 5, 4, 5, 5);
    const s = scratch(x, y);
    const tone = 0.84 + 0.32 * cloud + 0.1 * s;
    return {
      color: [0.74, 0.5, 0.15].map((gold, c) => mix(ground[c], gold, raised) * tone),
      ao: mix(0.7, 1, raised),
      roughness: clamp(mix(0.6, 0.28, raised) + 0.14 * (cloud - 0.5)),
      metalness: mix(0.8, 1, raised),
      height: 1.8 * raised - 0.3 * s,
    };
  });
}

/** 무늬 없는 금. 그늘진 곳이 올리브빛으로 가라앉아 있다 */
async function gold() {
  const size = 512;
  const scratch = await scuffs(size, 40, 27);
  return bake(size, size, 1, (x, y) => {
    const cloud = layered((x / size) * 5, (y / size) * 5, 4, 5, 5);
    const patina = smooth(cloud, 0.45, 0.75);
    const s = scratch(x, y);
    return {
      color: [[0.6, 0.36], [0.42, 0.27], [0.13, 0.09]].map(([bright, dull]) => mix(bright, dull, patina) + 0.08 * s),
      ao: 1,
      roughness: clamp(0.36 + 0.1 * patina),
      metalness: 1,
      height: -0.4 * s,
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, title: [0, 0, 1024, 140], crown: [0, 160, 300, 300], flower: [320, 160, 540, 810] };

const mirrored = (content, axis) => `${content}<g transform="translate(${2 * axis} 0) scale(-1 1)">${content}</g>`;

/** 이름 각인, 왕관, 꽃과 덩굴 장식을 모두 직접 그린다. 게임 이미지는 쓰지 않는다 */
function decals() {
  const ink = '#070605';
  const place = ([x, y]) => `transform="translate(${x} ${y})"`;
  const crown = `<path d="M50 220 L30 90 L98 150 L150 50 L202 150 L270 90 L250 220 z M56 238 H244 V262 H56 z"/>
    <circle cx="30" cy="78" r="13"/><circle cx="150" cy="36" r="15"/><circle cx="270" cy="78" r="13"/>`;
  const vine = `<g fill="none" stroke-width="17" stroke-linecap="round">
      <path d="M262 470 C190 440 150 480 160 530 C170 570 226 566 220 528"/>
      <path d="M160 530 C96 560 50 620 78 680 C104 728 168 700 150 656 C142 638 118 646 122 664"/>
      <path d="M262 330 C200 340 150 300 170 250 C186 214 236 232 224 266"/>
      <path d="M170 250 C120 220 70 170 96 116 C116 78 170 100 156 140"/>
      <path d="M262 780 C220 740 190 750 176 780"/></g>
    <path d="M160 380 C110 330 60 330 24 366 C60 410 116 416 160 380 z M120 490 C80 450 44 456 18 486 C46 520 90 522 120 490 z
      M196 640 C214 690 214 730 246 760 C260 710 240 660 196 640 z M206 190 C196 130 210 90 246 50 C260 110 250 160 206 190 z"/>`;
  const petals = Array.from({ length: 8 }, (_, i) =>
    `<path transform="translate(270 400) rotate(${i * 45})" d="M0 -26 C-44 -56 -36 -108 0 -124 C36 -108 44 -56 0 -26 z"/>`).join('');
  const draw = (color) => `<g fill="${color}" stroke="${color}">
    <text x="${DECALS.title[0] + 512}" y="98" text-anchor="middle" font-size="104" textLength="940" lengthAdjust="spacingAndGlyphs" stroke-width="2"
      font-family="Liberation Serif, Times New Roman, serif" font-style="italic" font-weight="700">La Chingona Dorada</text>
    <g ${place(DECALS.crown)} stroke="none">${crown}</g>
    <g ${place(DECALS.flower)}><g stroke="none">${petals}<circle cx="270" cy="400" r="18"/></g>${mirrored(vine, 270)}</g></g>`;
  // 파낸 것처럼 보이게 밝은 획을 살짝 어긋나게 깐다
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <g transform="translate(3 5)" opacity="0.4">${draw('#c9a85a')}</g>${draw(ink)}</svg>`))
    .ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildDoradaTextures() {
  const [frame, slide, bright, grip, dark, rail, sides, top, plain, decal] = await Promise.all([
    matte([0.1, 0.104, 0.118], 0.6, 21), matte([0.06, 0.062, 0.07], 0.75, 12), silver(), pebbles(),
    plainMetal([0.05, 0.05, 0.055], 0.42, 6), plainMetal([0.2, 0.17, 0.09], 0.42, 9),
    engraved([0.025, 0.02, 0.01], 11, 5), engraved([0.3, 0.2, 0.06], 15, 8), gold(), decals(),
  ]);
  return { frame, slide, silver: bright, grip, dark, rail, engraved: sides, gilded: top, gold: plain, decal };
}
