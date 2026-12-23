// 렉싱턴의 표면 질감: 짙은 회색 몸체, 오톨도톨한 손잡이 판, 무지갯빛이 도는 앞코, 각인
import sharp from 'sharp';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 초록빛이 살짝 도는 짙은 회색 코팅. tint 는 색조, 1 이 회색이다 */
export async function body(tint = [0.96, 1.02, 1]) {
  const size = 1024;
  const scratch = await scuffs(size, 80, 31);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const grain = noise(u * 320, v * 320, 320, 320);
    const wear = smooth(layered(u * 7 + 3, v * 7, 4, 7, 7), 0.58, 0.8);
    const s = scratch(x, y);
    const base = 0.088 + 0.03 * (cloud - 0.5) + 0.03 * wear + 0.1 * s;
    return {
      color: tint.map((c) => c * base),
      ao: 1,
      roughness: clamp(0.46 + 0.16 * (cloud - 0.5) + 0.05 * grain - 0.08 * wear),
      metalness: 0.6,
      height: 0.3 * grain - 0.4 * s,
    };
  });
}

/** 손이 미끄러지지 않게 오톨도톨한 고무판. 가장 가까운 점까지의 거리로 알갱이를 만든다. depth 는 알갱이의 높이 (0~1) */
export function stipple(depth = 1) {
  const size = 512;
  const cells = 34;
  const wrap = (t) => ((t % cells) + cells) % cells;
  return bake(size, size, 2.4, (x, y) => {
    const [a, b] = [(x / size) * cells, (y / size) * cells];
    let near = 9;
    for (let j = -1; j <= 1; j += 1) {
      for (let i = -1; i <= 1; i += 1) {
        const [ci, cj] = [Math.floor(a) + i, Math.floor(b) + j];
        const [wi, wj] = [wrap(ci), wrap(cj)];
        const px = ci + 0.5 + 0.7 * (noise(wi + 100, wj) - 0.5);
        const py = cj + 0.5 + 0.7 * (noise(wi, wj + 200) - 0.5);
        near = Math.min(near, Math.hypot(a - px, b - py));
      }
    }
    const bump = 1 - smooth(near, 0.12, 0.62);
    const base = 0.03 + 0.055 * mix(0.5, bump, depth);
    return {
      color: [base * 0.97, base * 1.02, base],
      ao: mix(1, 0.6 + 0.4 * bump, depth),
      roughness: clamp(0.72 - 0.18 * bump),
      metalness: 0.05,
      height: 2.6 * depth * bump,
    };
  });
}

/** 불에 달군 것처럼 분홍과 보랏빛이 비치는 밝은 금속 */
async function sheen() {
  const size = 512;
  const scratch = await scuffs(size, 60, 12);
  const tints = [[0.6, 0.62, 0.68], [0.62, 0.46, 0.66], [0.72, 0.4, 0.44], [0.6, 0.62, 0.68]];
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const flow = clamp(layered(u * 3, v * 6, 3, 3, 6) * 1.7 - 0.35) * 2.999;
    const [k, t] = [Math.floor(flow), smooth(flow % 1, 0, 1)];
    const s = scratch(x, y);
    return {
      color: tints[k].map((c, i) => 0.36 * mix(c, tints[k + 1][i], t) + 0.1 * s),
      ao: 1,
      roughness: clamp(0.42 + 0.12 * (layered(u * 4, v * 90, 3, 4, 90) - 0.5)),
      metalness: 1,
      height: -0.4 * s,
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, title: [0, 0, 1024, 170], nose: [0, 200, 360, 300], marks: [400, 200, 400, 80], rail: [400, 320, 240, 100] };

/** 글자와 표식을 직접 그린 각인. 게임 이미지는 쓰지 않는다 */
export function decals({ model = 'M-10AF', name = 'LEXINGTON', opacity = 0.75 } = {}) {
  const at = ([x, y]) => `transform="translate(${x} ${y})"`;
  const font = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="700"';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <g ${at(DECALS.title)} fill="#a4aaa8" opacity="${opacity}">
      <path d="M20 40 H150 L118 72 H72 L98 98 L85 130 z M132 84 L150 66 V96 L110 136 z"/>
      <text x="230" y="98" font-size="92" textLength="400" lengthAdjust="spacingAndGlyphs" ${font}>${model}</text>
      <text x="232" y="146" font-size="34" textLength="396" ${font}>${name}</text>
      <path d="M680 34 H1000 V46 H680 z M680 62 H940 V74 H680 z M680 90 H1000 V96 H680 z"/>
      <text x="680" y="146" font-size="34" textLength="320" ${font}>MILITECH</text>
    </g>
    <g ${at(DECALS.nose)} fill="#0a0b0c" opacity="0.92">
      <path d="M40 20 H140 L128 48 H92 C70 110 78 180 104 276 H78 C44 190 40 110 58 48 H30 z"/>
      <text x="130" y="246" font-size="150" textLength="200" lengthAdjust="spacingAndGlyphs" font-style="italic" ${font}>10</text>
      <path d="M210 40 H330 L322 58 H202 z"/>
    </g>
    <g ${at(DECALS.marks)} fill="#dfe3e2" opacity="0.85">
      <circle cx="30" cy="54" r="12"/><circle cx="290" cy="54" r="12"/><circle cx="330" cy="54" r="12"/><circle cx="370" cy="54" r="12"/>
      <path d="M100 14 H190 V26 H100 z"/>
    </g>
    <text ${at(DECALS.rail)} x="120" y="76" text-anchor="middle" font-size="76" ${font} fill="#0c0d0c" opacity="0.7">M10</text>
  </svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

/** 총 전체를 덮는 그림 한 장의 길이. 질감 크기로 쓴다 */
export const PAINT_TILE = 3;

/**
 * 총 전체에 걸친 도색. 옆모습 화소 좌표로 그린 그림(SVG 조각)을 몸체 위에 칠한다.
 * 윗면은 z 를 세로로 쓰므로 화소 y 380~540 자리의 색이 입혀진다
 * @param {string} artwork SVG 조각
 * @param {number[]} base 칠하지 않은 자리의 색
 * @param {number} worn 칠이 벗겨진 정도 (0~1)
 */
export async function paintJob(artwork, base, worn) {
  const size = 1536;
  const span = PAINT_TILE * 405; // 그림 한 장이 덮는 화소
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${688 - span / 2} ${460 - span / 2} ${span} ${span}">${artwork}</svg>`;
  const art = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  const linear = Float32Array.from({ length: 256 }, (_, v) => (v / 255) ** 2.2);
  const scratch = await scuffs(size, 160, 23);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    // 질감 좌표의 원점이 총의 가운데이므로 절반씩 옮겨 읽는다
    const i = (((y + size / 2) % size) * size + ((x + size / 2) % size)) * 4;
    const cloud = layered(u * 16, v * 16, 4, 16, 16);
    const chip = worn * smooth(layered(u * 34 + 3, v * 34, 4, 34, 34), 0.56, 0.68);
    const s = scratch(x, y);
    const cover = (art[i + 3] / 255) * (1 - chip) * (1 - 0.6 * s);
    const tone = 0.8 + 0.4 * cloud;
    return {
      color: base.map((c, k) => mix(c * tone + 0.06 * s, linear[art[i + k]] * tone, cover)),
      ao: 1,
      roughness: clamp(0.46 + 0.2 * (cloud - 0.5)),
      metalness: mix(0.6, 0.25, cover),
      height: 0.8 * cover - 0.3 * s,
    };
  });
}

export async function buildLexingtonTextures() {
  const [bodyMaps, grip, nose, bracket, dark, steel, brass, decal] = await Promise.all([
    body(), stipple(), sheen(), plainMetal([0.17, 0.172, 0.155], 0.4, 3), plainMetal([0.035, 0.036, 0.038], 0.42, 6),
    plainMetal([0.5, 0.5, 0.5], 0.26, 9), plainMetal([0.5, 0.39, 0.15], 0.28, 4), decals(),
  ]);
  return { body: bodyMaps, grip, sheen: nose, bracket, dark, steel, brass, decal };
}
