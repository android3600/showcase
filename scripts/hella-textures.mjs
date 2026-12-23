// 아처 헬라의 표면 질감: 검은 칠, 잿빛 범퍼, 등화, 그리고 차체에 덧입히는 그림과 녹
import sharp from 'sharp';
import { coated } from './electric-baton-textures.mjs';
import { lamp, paint, pane, rubber, shrink } from './maimai-textures.mjs';
import { clamp, layered, noise, smooth } from './texture-tools.mjs';

/** 그림 한 장의 크기와, 차체 1미터에 해당하는 화소 */
const SIZE = 2048;
export const SCALE = SIZE / 5.5;
/** 옆면 그림의 맨 위 높이, 앞 덮개 그림의 맨 앞 자리(아래쪽 끝) */
const TOP = 1.36;
const NOSE = -2.5;

export const SHEET = {
  size: SIZE,
  left: [0, 0, 2048, 500], right: [0, 500, 2048, 500], hood: [0, 1000, 640, 700],
  plate: [660, 1010, 360, 190], meter: [1040, 1010, 360, 180], archer: [660, 1220, 420, 60], hella: [1100, 1220, 260, 60],
  warning: [660, 1300, 200, 60], bracket: [880, 1300, 110, 160], model: [1010, 1300, 200, 80],
  // V의 헬라에만 있는 그림
  roof: [1410, 1000, 620, 470], sign: [1680, 1480, 220, 70], badge: [1680, 1570, 200, 60],
  // 보야지에만 있는 그림
  'roof-mark': [660, 1480, 240, 290], target: [920, 1480, 100, 100], unit: [1040, 1480, 220, 70], 'plain-plate': [1280, 1480, 360, 190], 'wide-archer': [660, 1790, 1000, 60],
  // 인포서에만 있는 그림
  trunk: [1420, 1000, 620, 300], 'roof-code': [1670, 1320, 370, 340], police: [660, 1870, 360, 72], 'stand-clear': [1040, 1870, 260, 72], shield: [1320, 1870, 110, 130], caution: [1450, 1870, 160, 60], emblem: [1640, 1870, 150, 150],
};

/** 앞바퀴와 뒷바퀴 자리 (모델과 같은 값) */
export const WHEELS = [-1.65, 1.65];
export const AXLE = 0.355;
export const ARCH = 0.43;

/** 차체 위의 자리를 그림 좌표(0~1)로 바꾼다. 왼쪽 옆면, 오른쪽 옆면, 앞 덮개 */
export const LIVERY_UV = {
  left: (x, y) => [((x + 2.75) * SCALE) / SIZE, ((TOP - y) * SCALE) / SIZE],
  right: (x, y) => [((2.75 - x) * SCALE) / SIZE, (500 + (TOP - y) * SCALE) / SIZE],
  hood: (x, _y, z) => [((z + 0.86) * SCALE) / SIZE, (1700 - (x - NOSE) * SCALE) / SIZE],
  // 위에서 내려다본 지붕. 그림의 오른쪽이 뒤, 아래쪽이 왼쪽(운전석)이다
  roof: (x, _y, z) => [(SHEET.roof[0] + (x + 0.6) * SCALE) / SIZE, (SHEET.roof[1] + (z + 0.63) * SCALE) / SIZE],
};

/** 옆면에 그림을 놓는 도구. 길이는 미터이고, 오른쪽 면에서도 글자가 뒤집히지 않는다 */
function sidePen(side) {
  const X = (x) => (side * x + 2.75) * SCALE;
  const Y = (y) => (TOP - y) * SCALE;
  return {
    side, X, Y,
    /** 네모. x 는 가운데 */
    rect: (x, y, w, h, color, extra = '') => `<rect x="${X(x) - (w * SCALE) / 2}" y="${Y(y) - (h * SCALE) / 2}" width="${w * SCALE}" height="${h * SCALE}" fill="${color}" ${extra}/>`,
    /** 폭이 정해진 글자. ratio 는 글자 크기에 대한 한 글자의 폭 */
    text: (x, y, w, h, color, letters, extra = '') => {
      const size = (h * SCALE) / 0.73;
      return `<g transform="translate(${X(x)} ${Y(y - h / 2)}) scale(${(w * SCALE) / (letters.length * size * 0.74)} 1)"><text text-anchor="middle" font-size="${size}" fill="${color}" ${extra}>${letters}</text></g>`;
    },
    /** 화소 단위로 그린 그림을 옮겨 놓는다 */
    at: (x, y, body, turn = 0) => `<g transform="translate(${X(x)} ${Y(y)}) rotate(${turn})">${body}</g>`,
  };
}
/** 앞 덮개에 그림을 놓는 자리. x 는 앞뒤, z 는 좌우 */
export const onHood = (x, z, body) => `<g transform="translate(${(z + 0.86) * SCALE} ${700 - (x - NOSE) * SCALE})">${body}</g>`;

const TRIANGLE = 'M0 -10 L11 9 L4 9 L-1 -1 L-5 6 L1 6 L1 9 L-11 9Z';

/** 모든 헬라에 붙어 있는 작은 표시. maker 가 아니면 아처의 이름과 세모 표시를 뺀다 */
function sideMarks(pen, maker) {
  const corner = (sx, sy) => `<path d="M${sx * 20} ${sy * 9} L${sx * 20} ${sy * 20} L${sx * 9} ${sy * 20}" fill="none" stroke="#c9c6bf" stroke-width="3"/>`;
  return [
    pen.at(-2.2, 0.6, `${[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => corner(a, b)).join('')}<path d="M-9 -9 H9 V9 H-9Z M-9 -9 L9 9 M9 -9 L-9 9" fill="none" stroke="#c9c6bf" stroke-width="2"/>`),
    pen.at(-2.235, 0.505, '<path d="M-22 -4 H8 A9 9 0 1 1 8 4 H-22 L-26 0Z" fill="#e0ab1c"/><circle cx="14" cy="0" r="4" fill="#3a3024"/>'),
    pen.at(-2.225, 0.825, `<path d="M${pen.side * -9} 13 V-9 H${pen.side * 11}" fill="none" stroke="#e8e4da" stroke-width="5"/>`),
    maker ? pen.text(-1.2, 0.652, 0.12, 0.016, '#b9b2a6', 'ARCHER') : '',
    pen.at(-1.18, 0.405, '<path d="M-8 -8 H8 V8 H-8Z" fill="#c23a30"/><path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="#efe6dc" stroke-width="2"/><rect x="12" y="-2" width="10" height="3" fill="#cfc9bd"/>'),
    ...[-0.72, 0.72].map((x) => pen.at(x, 0.235, '<path d="M-13 5 H10" stroke="#e0ab1c" stroke-width="4"/><path d="M-3 0 L2 4 L12 -8" fill="none" stroke="#cfc9bd" stroke-width="2"/>')),
    maker ? pen.at(1.115, 1.03, `<path d="${TRIANGLE}" fill="#e6e2d8" transform="scale(0.8)"/>`) : '',
  ].join('');
}

/** 그림 한 장에서 name 자리에 그린다 */
export const at = (name, body) => `<g transform="translate(${SHEET[name][0]} ${SHEET[name][1]})">${body}</g>`;

/** 어느 헬라에나 있는 번호판, 계기판, 이름표. 글자와 그림은 모두 새로 그렸다 */
function commonArt() {
  const code = Array.from({ length: 20 }, (_, i) => `<rect x="${36 + i * 14}" y="84" width="${[7, 4, 9, 5][(i * 7) % 4]}" height="${70 + ((i * 5) % 3) * 9}"/>`).join('');
  const corner = (x, y, dx, dy) => `<path d="M${x} ${y + dy * 26} V${y} H${x + dx * 26}"/>`;
  return [
    at('plate', `<rect x="2" y="2" width="356" height="186" rx="12" fill="#cfe0e4"/><rect x="2" y="2" width="356" height="54" rx="12" fill="#2f86a8"/><rect x="2" y="160" width="356" height="28" rx="12" fill="#2f86a8"/><text x="18" y="42" font-size="38" fill="#eef6f6">NC77</text><rect x="196" y="16" width="140" height="22" fill="#eef6f6" opacity="0.8"/><g fill="#12242e">${code}</g>`),
    at('meter', '<rect width="360" height="180" rx="14" fill="#08161a"/><g fill="#53d6c9"><text x="26" y="100" font-size="78">000</text><text x="210" y="100" font-size="32">KM/H</text><rect x="26" y="126" width="300" height="10"/><rect x="26" y="148" width="170" height="10" fill="#d9a441"/></g>'),
    at('archer', '<text x="210" y="46" font-size="44" letter-spacing="22" text-anchor="middle" fill="#cfcac0">ARCHER</text>'),
    at('hella', '<text x="130" y="46" font-size="44" letter-spacing="8" text-anchor="middle" fill="#b9b4aa">HELLA</text>'),
    at('warning', '<path d="M30 6 L56 52 H4Z" fill="#c8392c"/><rect x="66" y="14" width="124" height="12" fill="#cfc9bd"/><rect x="66" y="34" width="84" height="12" fill="#c8392c"/>'),
    at('bracket', `<g fill="none" stroke="#d6d1c6" stroke-width="7">${corner(8, 8, 1, 1)}${corner(102, 8, -1, 1)}${corner(8, 152, 1, -1)}${corner(102, 152, -1, -1)}<rect x="34" y="36" width="42" height="88" rx="8"/></g>`),
    at('model', '<rect x="2" y="2" width="196" height="76" rx="8" fill="#23271f"/><text x="100" y="54" font-size="42" text-anchor="middle" fill="#7fae7c">i360</text>'),
  ].join('');
}

/** 녹이 스는 정도(0~1): 바퀴 자리 둘레, 앞 등 옆, 문 아래쪽이 가장 심하다 */
function exposure(x, y) {
  const arch = Math.max(...WHEELS.map((w, i) => (i ? 0.75 : 1) * (1 - (Math.hypot(x - w, y - AXLE) - ARCH) / 0.17)));
  const lampSide = 1 - Math.hypot((x + 2.27) * 1.1, (y - 0.74) * 0.75) / 0.15;
  const front = x < -2 ? 1 - (y - 0.5) / 0.12 : 0;
  const door = Math.abs(x) < 1.2 ? 0.75 - Math.min(Math.abs(x + 1.13), Math.abs(x - 0.17), Math.abs(x - 1.21)) / 0.07 : 0;
  const low = Math.abs(x) < 1.2 ? 0.62 - (y - 0.47) / 0.12 : 0;
  return y < 0.46 ? 0 : clamp(Math.max(arch, lampSide, front, door, low));
}

/** 옆면과 앞 덮개에 녹과 벗겨진 칠을 찍는다 */
function rustLayer({ amount, specks, colors, seed }) {
  const data = Buffer.alloc(SIZE * SIZE * 4);
  const put = (px, py, x, y, exposed, shift) => {
    const cloud = layered(x * 9 + seed + shift, y * 9 + seed, 5);
    const fine = layered(x * 46 + seed + shift, y * 46, 3);
    const patch = smooth(amount * exposed * 0.62 + (cloud - 0.5) * 0.9 + (fine - 0.5) * 0.35, 0.36, 0.4);
    const speck = specks * smooth(layered(x * 95 + seed + shift, y * 95, 2) + 0.6 * (cloud - 0.5), 0.83, 0.87);
    const alpha = Math.max(patch * (exposed > 0 ? 1 : 0), speck);
    if (alpha < 0.02) return;
    const tone = clamp(layered(x * 20 + 7, y * 20 + shift, 3) * 1.8 - 0.4);
    const i = (py * SIZE + px) * 4;
    for (let k = 0; k < 3; k += 1) data[i + k] = colors[0][k] + (colors[1][k] - colors[0][k]) * tone;
    data[i + 3] = Math.round(alpha * 235);
  };
  for (let py = 0; py < 500; py += 1) {
    for (let px = 0; px < SIZE; px += 1) {
      const [u, y] = [px / SCALE - 2.75, TOP - py / SCALE];
      put(px, py, u, y, exposure(u, y), 0);
      put(px, 500 + py, -u, y, exposure(-u, y), 30);
    }
  }
  for (let py = 0; py < 700; py += 1) {
    for (let px = 0; px < 640; px += 1) {
      const [z, x] = [px / SCALE - 0.86, NOSE + (700 - py) / SCALE];
      put(px, 1000 + py, x, z, 0.8 * clamp(1 - (x + 2.27) / 0.09), 60);
    }
  }
  return data;
}

/** 오래된 그림처럼 군데군데 지워 낸다 */
async function distress(svg, amount) {
  const { data } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    if (!data[i * 4 + 3]) continue;
    const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
    const keep = 1 - amount * smooth(0.5 * layered(x / 24, y / 24, 3) + 0.5 * noise(x / 3, y / 3), 0.52, 0.62);
    data[i * 4 + 3] *= keep;
  }
  return data;
}

/**
 * 차체에 덧입힐 그림 한 장
 * @param {{ rust: { amount: number, specks: number, colors: number[][], seed: number }, side?: (pen: ReturnType<typeof sidePen>) => string, hood?: string, roof?: string, fade?: number, badges?: string, maker?: boolean }} look
 *   side 는 옆면 그림, hood 는 앞 덮개 그림, roof 는 지붕 그림, fade 는 그림이 지워진 정도, badges 는 그 차에만 있는 이름표, maker 는 옆면에 아처 표시를 넣을지
 */
export async function drawLivery({ rust, side = () => '', hood = '', roof = '', fade = 0.6, badges = '', maker = true }) {
  const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" font-family="DejaVu Sans, sans-serif" font-weight="bold">${body}</svg>`;
  const place = ([left, top, width, height], body) => `<svg x="${left}" y="${top}" width="${width}" height="${height}">${body}</svg>`;
  const both = (draw) => [1, -1].map((s) => place(s > 0 ? SHEET.left : SHEET.right, draw(sidePen(s)))).join('');
  const raw = { width: SIZE, height: SIZE, channels: 4 };
  const art = await distress(wrap(both(side) + place(SHEET.hood, hood) + place(SHEET.roof, roof)), fade);
  return sharp(art, { raw }).composite([
    { input: rustLayer(rust), raw }, { input: Buffer.from(wrap(both((pen) => sideMarks(pen, maker)) + commonArt() + badges)) },
  ]).webp({ quality: 88, alphaQuality: 100 }).toBuffer();
}

/** 단색 부품 질감 한 벌 */
export const plain = async (tint, rough, metal, seed, grain = 0.08, wear = 0.3) => shrink(await coated({ tint, rough, metal, grain, wear, seed }));

/** 네 대가 함께 쓰는 표면: 범퍼, 유리, 타이어, 등화, 실내 */
async function commonTextures() {
  const names = {
    skirt: paint({ tint: [0.1, 0.092, 0.084], under: [0.05, 0.045, 0.04], rough: 0.55, metal: 0.25, chips: 0.25, seed: 21, grime: 0.22 }),
    line: plain([0.33, 0.315, 0.3], 0.36, 0.6, 22, 0.05),
    black: plain([0.018, 0.017, 0.016], 0.55, 0.15, 23, 0.12),
    grille: plain([0.055, 0.052, 0.049], 0.5, 0.3, 24, 0.08),
    chrome: plain([0.5, 0.49, 0.47], 0.24, 0.92, 25, 0.03, 0.35),
    fin: plain([0.13, 0.12, 0.105], 0.36, 0.75, 26, 0.04),
    seat: plain([0.085, 0.08, 0.082], 0.7, 0, 27, 0.25, 0.15),
    cloth: plain([0.032, 0.031, 0.033], 0.85, 0, 28, 0.3),
    tire: rubber(),
    amber: lamp([1, 0.19, 0.008], 0.07, 0.4), red: lamp([1, 0.02, 0.012], 0.28, 0.4), white: lamp([0.9, 0.94, 1], 0.5, 0.5),
    beam: lamp([0.86, 0.92, 1], 0.08, 0.4),
    glass: pane([0.012, 0.017, 0.022]), lens: pane([0.1, 0.11, 0.12]),
  };
  const values = await Promise.all(Object.values(names));
  const common = Object.fromEntries(Object.keys(names).map((name, i) => [name, values[i]]));
  return { ...common, glass: { ...common.glass, opacity: 0.62 }, lens: { ...common.lens, opacity: 0.3 } };
}

/**
 * 헬라 한 대의 질감. 차마다 다른 칠은 own 으로 받는다
 * @param {Record<string, Promise<object>>} own body, hood, roof, doors, rear-doors, face, frame, handle, 휠 표면
 * @param {Parameters<typeof drawLivery>[0]} livery
 */
export async function buildHellaSurfaces(own, livery) {
  const [common, decal, ...values] = await Promise.all([commonTextures(), drawLivery(livery), ...Object.values(own)]);
  return { ...common, ...Object.fromEntries(Object.keys(own).map((name, i) => [name, values[i]])), decal };
}

export function buildHellaTextures() {
  const black = { tint: [0.03, 0.026, 0.023], under: [0.09, 0.08, 0.07], rough: 0.3, metal: 0.45, chips: 0.1, grime: 0.05, swell: 0 };
  return buildHellaSurfaces({
    body: paint({ ...black, seed: 31 }),
    face: plain([0.17, 0.16, 0.15], 0.38, 0.7, 32, 0.05),
    frame: plain([0.5, 0.49, 0.47], 0.24, 0.92, 33, 0.03),
    handle: plain([0.5, 0.49, 0.47], 0.26, 0.92, 34, 0.03),
    'hub-front': plain([0.035, 0.27, 0.29], 0.42, 0.2, 35, 0.05, 0.5),
    'hub-rear': plain([0.06, 0.056, 0.052], 0.36, 0.6, 36, 0.04),
    cap: plain([0.3, 0.29, 0.28], 0.4, 0.6, 37, 0.05),
  }, { rust: { amount: 0.25, specks: 0.05, colors: [[52, 42, 34], [96, 74, 56]], seed: 4 },
    // 앞 옆면의 은빛 줄
    side: (pen) => pen.rect(-2.135, 0.675, 0.21, 0.011, '#b5b0a6'), fade: 0.1,
  });
}
