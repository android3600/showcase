// 손톤 콜비의 표면 질감: 칠, 플라스틱 덧판, 등화와 글자. 칠과 딱지는 차마다 다르게 준다
import sharp from 'sharp';
import { plain } from './hella-textures.mjs';
import { lamp, paint, pane, rubber } from './maimai-textures.mjs';

const SIZE = 2048;
export const SHEET = {
  size: SIZE,
  roof: [0, 0, 900, 900], thorton: [920, 0, 900, 110], 'thorton-dark': [920, 120, 900, 110], emblem: [920, 240, 220, 220],
  plate: [1160, 240, 400, 210], ring: [1580, 240, 200, 200], display: [920, 480, 400, 80], tire: [0, 920, 1400, 130],
  corner: [1340, 480, 80, 80], arrow: [1440, 480, 160, 60], xs: [1620, 480, 200, 120], triangle: [1840, 240, 120, 110], meter: [920, 580, 400, 180],
  notice: [1340, 580, 260, 120], graffiti: [0, 1070, 700, 480], tag: [1840, 480, 160, 120],
};

/** 손톤의 넓적한 글자를 획으로 그린다. 한 글자는 가로 90, 세로 60 */
const GLYPHS = {
  T: 'M0 5 H90 M45 5 V60', H: 'M5 0 V60 M85 0 V60 M5 30 H85', O: 'M12 5 H78 Q85 5 85 12 V48 Q85 55 78 55 H12 Q5 55 5 48 V12 Q5 5 12 5Z',
  R: 'M5 60 V5 H78 Q85 5 85 12 V26 Q85 33 78 33 H5 M58 33 L85 60', N: 'M5 60 V5 H76 Q85 5 85 14 V60',
};
const thorton = (color) => `<g fill="none" stroke="${color}" stroke-width="10" transform="translate(20 24)">${[...'THORTON'].map((c, i) => `<path transform="translate(${i * 128} 0)" d="${GLYPHS[c]}"/>`).join('')}</g>`;

/** 앞 지붕의 흰 표시. 위쪽이 차의 앞이다 */
function roofArt() {
  const white = '#d5d0c6';
  const cross = (x, y) => `<g transform="translate(${x} ${y})"><circle r="38" fill="${white}"/><path d="M-46 0 H-14 M14 0 H46 M0 -46 V-14 M0 14 V46" stroke="#1d1a18" stroke-width="13"/><circle r="15" fill="#1d1a18"/></g>`;
  const bracket = (x, y, a, b) => `<path d="M${x} ${y + b * 60} V${y} H${x + a * 60}" fill="none" stroke="${white}" stroke-width="12"/>`;
  const code = Array.from({ length: 16 }, (_, i) => `<rect x="${330 + i * 15}" y="${650 + (i % 3) * 8}" width="${[8, 4, 10][i % 3]}" height="${56 - (i % 4) * 8}" fill="${white}"/>`).join('');
  return [cross(90, 130), cross(810, 130), cross(90, 780), cross(810, 780), bracket(270, 370, 1, 1), bracket(630, 370, -1, 1), bracket(270, 740, 1, -1), bracket(630, 740, -1, -1),
    `<path d="M330 420 H570 L540 610 H360Z" fill="none" stroke="${white}" stroke-width="11"/><text x="450" y="555" font-size="110" text-anchor="middle" fill="${white}">A8</text>`, code,
    ...[0, 1, 2, 3, 4, 5].map((i) => `<rect x="80" y="${300 + i * 62}" width="20" height="${i % 2 ? 14 : 30}" fill="${white}"/>`)].join('');
}

/** 뒤쪽 옆 유리에 휘갈긴 낙서. 새로 그린 그림이다 */
function graffiti() {
  const star = 'M350 30 L378 110 L460 112 L394 160 L418 240 L350 192 L282 240 L306 160 L240 112 L322 110Z';
  const word = 'M190 290 Q90 270 90 350 Q90 430 190 410 V355 H150 M290 285 Q230 285 230 350 Q230 415 290 415 Q350 415 350 350 Q350 285 290 285Z M390 415 V285 L480 415 V285 M530 285 V415 M620 285 L532 355 L625 415';
  const dash = 'M150 130 L210 160 M130 200 H200 M490 160 L560 125 M500 205 H575';
  const stroke = (d, color, width) => `<path d="${d}" stroke="${color}" stroke-width="${width}"/>`;
  return `<g fill="none" stroke-linejoin="round" stroke-linecap="round" transform="rotate(6 350 240)">${stroke(star + dash, '#0c0a10', 34)}${stroke(word, '#0c0a10', 50)}${stroke(star + dash, '#48b7a6', 15)}${stroke(word, '#d8447e', 26)}</g>`;
}

function drawDecals() {
  const at = (name, body) => `<g transform="translate(${SHEET[name][0]} ${SHEET[name][1]})">${body}</g>`;
  const white = '#d9d4ca';
  const code = Array.from({ length: 17 }, (_, i) => `<rect x="${40 + i * 19}" y="96" width="${[11, 5, 13, 7][(i * 7) % 4]}" height="${84 - ((i * 5) % 3) * 12}"/>`).join('');
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" font-family="DejaVu Sans, sans-serif" font-weight="bold">
    ${at('roof', roofArt())}${at('thorton', thorton('#d2ccc0'))}${at('thorton-dark', thorton('#8d8779'))}
    ${at('emblem', `<g fill="none" stroke="${white}" stroke-width="13"><path d="M72 74 A62 62 0 1 0 148 74"/><path d="M66 58 A62 62 0 0 1 154 58" opacity="0"/></g><path d="M8 52 H212 L196 76 H130 L122 190 L110 212 L98 190 L90 76 H24Z" fill="${white}"/>`)}
    ${at('plate', `<rect x="2" y="2" width="396" height="206" rx="12" fill="#d5e2e6"/><rect x="12" y="10" width="376" height="60" rx="6" fill="#eef4f4"/><text x="40" y="58" font-size="52" fill="#15232b">NC</text><text x="124" y="46" font-size="36" fill="#15232b">77</text><rect x="280" y="24" width="86" height="26" fill="#15232b"/><path d="M10 88 L30 78 L50 88 L70 78 L90 88 L110 78 L130 88 L150 78 L170 88 L190 78 L210 88 L230 78 L250 88 L270 78 L290 88 L310 78 L330 88 L350 78 L370 88 L390 78 V196 H10Z" fill="#b9d0d6"/><g fill="#0f1c24">${code}</g>`)}
    ${at('ring', `<circle cx="100" cy="100" r="72" fill="none" stroke="#c23a30" stroke-width="24"/><path d="M28 100 H52 M148 100 H172 M100 28 V52 M100 148 V172" stroke="#14110f" stroke-width="10"/><rect x="66" y="88" width="68" height="24" fill="#6d8fae"/><path d="M80 80 H120 M80 122 H120" stroke="${white}" stroke-width="7"/>`)}
    ${at('display', '<rect width="400" height="80" rx="10" fill="#0b120e"/><rect x="14" y="30" width="34" height="16" fill="#9ff0c2"/><rect x="352" y="30" width="34" height="16" fill="#9ff0c2"/><text x="200" y="58" font-size="50" letter-spacing="12" text-anchor="middle" fill="#6fcf98">R 3821</text>')}
    ${at('tire', '<g fill="#cfcbc2"><text x="20" y="104" font-size="120" font-weight="normal" textLength="690">ARCHER</text><text x="720" y="104" font-size="120">TIRES</text></g>')}
    ${at('corner', `<path d="M12 72 V12 H60" fill="none" stroke="${white}" stroke-width="13"/>`)}
    ${at('arrow', '<path d="M4 20 H104 A18 18 0 1 1 104 40 H4 L-8 30Z" fill="#e0ab1c"/>')}
    ${at('xs', `<g fill="none" stroke="${white}" stroke-width="6"><rect x="8" y="8" width="70" height="70"/><path d="M8 8 L78 78 M78 8 L8 78"/></g><rect x="8" y="92" width="70" height="20" fill="${white}"/><text x="150" y="60" font-size="54" text-anchor="middle" fill="${white}">X9</text>`)}
    ${at('triangle', `<path d="M10 12 H44 M76 12 H110 M10 12 L28 44 M110 12 L92 44 M44 76 L60 100 L76 76" fill="none" stroke="${white}" stroke-width="11"/>`)}
    ${at('meter', '<rect width="400" height="180" rx="14" fill="#08161a"/><g fill="#53d6c9"><text x="26" y="100" font-size="78">000</text><text x="230" y="100" font-size="34">KM/H</text><rect x="26" y="126" width="330" height="10"/><rect x="26" y="148" width="190" height="10" fill="#d9a441"/></g>')}
    ${at('notice', `<rect x="4" y="4" width="252" height="40" fill="${white}"/><rect x="4" y="56" width="180" height="16" fill="${white}"/><rect x="4" y="82" width="220" height="16" fill="${white}"/>`)}
    ${at('graffiti', graffiti())}
    ${at('tag', '<path d="M30 8 L56 54 H4Z" fill="#e0ab1c"/><rect x="66" y="14" width="86" height="12" fill="#cfc9bd"/><rect x="66" y="36" width="60" height="12" fill="#c8392c"/>')}
  </svg>`)).webp({ quality: 90, alphaQuality: 100 }).toBuffer();
}

/** 콜비 한 대의 질감. 차마다 다른 칠과 덧붙인 물건은 own 으로 받는다 */
export async function buildColbySurfaces(own) {
  const all = {
    trim: plain([0.03, 0.028, 0.026], 0.55, 0.2, 52, 0.12),
    black: plain([0.013, 0.012, 0.012], 0.6, 0.1, 53, 0.12),
    rack: plain([0.022, 0.021, 0.021], 0.42, 0.45, 54, 0.05),
    chrome: plain([0.52, 0.51, 0.49], 0.25, 0.92, 55, 0.03),
    seat: plain([0.17, 0.115, 0.08], 0.68, 0, 56, 0.25, 0.15),
    cloth: plain([0.035, 0.03, 0.028], 0.85, 0, 57, 0.3),
    tire: rubber(),
    amber: lamp([1, 0.24, 0.01], 0.12, 0.45), red: lamp([1, 0.035, 0.015], 0.35, 0.4), white: lamp([0.9, 0.94, 1], 0.12, 0.5),
    beam: lamp([0.86, 0.92, 1], 0.7, 0.5), yellow: lamp([1, 0.6, 0.1], 0.9, 0.5), signal: lamp([0.25, 0.75, 1], 0.9, 0.5),
    glass: pane([0.012, 0.017, 0.022]),
    ...own,
  };
  const [decal, ...values] = await Promise.all([drawDecals(), ...Object.values(all)]);
  const surfaces = Object.fromEntries(Object.keys(all).map((name, i) => [name, values[i]]));
  return { ...surfaces, glass: { ...surfaces.glass, opacity: 0.55 }, decal };
}

/** 기본 콜비: 남색 차체에 무광 검정 문과 앞 덮개 */
export function buildColbyTextures() {
  const matte = { under: [0.09, 0.085, 0.08], metal: 0.2, chips: 0.08, grime: 0.02, swell: 0 };
  return buildColbySurfaces({
    body: paint({ tint: [0.012, 0.02, 0.075], under: [0.045, 0.045, 0.055], rough: 0.32, metal: 0.45, chips: 0.12, grime: 0.03, swell: 0, seed: 61 }),
    door: paint({ ...matte, tint: [0.021, 0.02, 0.02], rough: 0.5, seed: 62 }),
    hood: paint({ ...matte, tint: [0.045, 0.041, 0.037], rough: 0.5, seed: 63 }),
    pillar: paint({ ...matte, tint: [0.034, 0.033, 0.036], rough: 0.45, metal: 0.4, seed: 64 }),
    roof: paint({ ...matte, tint: [0.026, 0.025, 0.026], rough: 0.55, seed: 65 }),
    nose: paint({ ...matte, tint: [0.1, 0.098, 0.094], rough: 0.34, metal: 0.75, seed: 66 }),
    ledge: paint({ ...matte, tint: [0.2, 0.21, 0.215], rough: 0.3, metal: 0.85, seed: 67 }),
    skirt: paint({ ...matte, tint: [0.03, 0.029, 0.028], rough: 0.58, grime: 0.05, seed: 68 }),
    spoke: plain([0.42, 0.41, 0.39], 0.3, 0.9, 69, 0.04, 0.5),
  });
}
