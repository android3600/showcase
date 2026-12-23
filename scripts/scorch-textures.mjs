// 연소의 표면 질감: 오돌토돌한 가죽, 감아 묶은 천, 회녹색 강철, 금빛 장식, 직접 그린 카드 그림
import sharp from 'sharp';
import { pebbles } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, createRandom, layered } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 탄창을 동여맨 굵은 천. 올이 비스듬히 엇갈리고 군데군데 바랬다 */
function cloth() {
  const size = 512;
  const threads = 32;
  return bake(size, size, 1.8, (x, y) => {
    const [u, v] = [x / size, y / size];
    const warp = Math.abs(Math.sin((u + v) * threads * Math.PI));
    const weft = Math.abs(Math.sin((u - v) * threads * Math.PI));
    const over = Math.max(warp * 0.9, weft);
    const cloud = layered(u * 6, v * 6, 4, 6, 6);
    const fuzz = layered(u * 90, v * 90, 2, 90, 90);
    const base = 0.034 + 0.036 * over + 0.035 * (cloud - 0.5) + 0.03 * (fuzz - 0.5);
    return { color: [base, base * 1.02, base * 1.03], ao: 0.7 + 0.3 * over, roughness: 0.92, metalness: 0, height: 2.2 * over + 0.7 * fuzz };
  });
}

/** 닳은 금빛 장식 */
function gold() {
  const size = 512;
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const worn = layered(u * 7, v * 7, 5, 7, 7);
    const tone = 0.6 + 0.75 * worn;
    return { color: [0.6 * tone, 0.4 * tone, 0.12 * tone], ao: 1, roughness: clamp(0.56 - 0.3 * worn), metalness: 0.95, height: 0.5 * worn };
  });
}

/** 몸체 그림이 덮는 범위 (원본 그림의 화소) */
export const ART = { left: 137, top: 59.6, width: 195, height: 45 };
/** 탄창 카드가 덮는 범위 (탄창 좌표의 폭과 길이) */
export const CARD = { width: 48, height: 92 };

/** 각인 모음에서 각 그림의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 2048, art: [0, 0, 2048, 473], card: [0, 500, 740, 1511], mark: [780, 500, 400, 480], digits: [780, 1000, 400, 170],
  plate: [780, 1190, 560, 160], label: [780, 1370, 400, 140],
};

/** 덩굴 모양의 금빛 테두리 무늬 */
function vines(random, count, [left, top, width, height]) {
  return Array.from({ length: count }, () => {
    const [x, y, r] = [left + random() * width, top + random() * height, 2 + random() * 2.6];
    const s = random() < 0.5 ? -1 : 1;
    return `<path d="M${x - 2 * r * s} ${y + r} C${x - r * s} ${y - r} ${x + r * s} ${y - 1.6 * r} ${x + r * s} ${y} S${x - 0.4 * r * s} ${y + r} ${x} ${y}"/>`;
  }).join('');
}

/** 몸체 옆면: 덩굴무늬, 밤하늘 카드, 흰 나무 카드. 좌표는 원본 그림의 화소 */
function artwork() {
  const random = createRandom(2077);
  const stars = Array.from({ length: 70 }, () =>
    `<circle cx="${212 + random() * 70}" cy="${60 + random() * 40}" r="${0.12 + random() * 0.28}" fill="#cfc4d6" opacity="${0.25 + random() * 0.6}"/>`).join('');
  const leaves = Array.from({ length: 58 }, () => {
    const [a, d] = [random() * 2 * Math.PI, Math.sqrt(random())];
    const shade = ['#e4ead9', '#c3cdb9', '#9eab98', '#f3f4e6'][Math.floor(random() * 4)];
    return `<circle cx="${297 + Math.cos(a) * d * 9.5}" cy="${79 + Math.sin(a) * d * 9}" r="${0.9 + random() * 1.5}" fill="${shade}"/>`;
  }).join('');
  const divider = (x) => `<path d="M${x} 59 h7.5 l12 47 h-7.5 z" fill="#6f6238"/>
    <path d="M${x + 1.3} 59 l12 47 M${x + 6.2} 59 l12 47" stroke="#b39c5a" stroke-width="0.7"/>
    <path d="M${x + 3.8} 59 l12 47" stroke="#352c17" stroke-width="1.1" stroke-dasharray="2.2 1.4"/>`;
  return `<svg x="0" y="0" width="2048" height="473" viewBox="${ART.left} ${ART.top} ${ART.width} ${ART.height}" preserveAspectRatio="none">
    <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d19a2c"/><stop offset="0.36" stop-color="#b98425"/>
      <stop offset="0.44" stop-color="#8a7c68"/><stop offset="1" stop-color="#5a4a3b"/></linearGradient>
      <clipPath id="body"><path d="M138 60.4H326.8L328.2 63.5L330.6 78L331.6 88L330.8 95.4L328.6 101.2L324.6 103.8H196V77L184 75.2H138Z"/></clipPath></defs>
    <g clip-path="url(#body)" fill="none" stroke-linecap="round">
      <path d="M130 59h80v47h-80z" fill="#1d1b16"/>
      <g stroke="#565138" stroke-width="1.3">${vines(random, 30, [138, 60, 70, 16])}${vines(random, 12, [198, 60, 16, 44])}</g>
      <g stroke="#8b8054" stroke-width="0.35">${vines(random, 22, [138, 60, 72, 16])}</g>
      <path d="M205 59h75l12 47h-75z" fill="#17131c"/>
      <path d="M208 106C226 92 246 98 262 84S282 70 286 64V106Z" fill="#231b2a"/>${stars}
      ${divider(205)}
      <path d="M279 59h60v47h-48z" fill="url(#sky)"/>
      <g stroke="#2b1d12" stroke-width="1.5"><path d="M279 61C288 66 296 60 304 63S318 70 332 68M306 59C306 66 311 65 310 59M318 59C321 65 327 66 333 65"/></g>
      <g stroke="#3e2413" stroke-width="2.2"><path d="M298 105C299 98 295 95 297 88M297 94C291 92 290 88 288 84M298 95C304 92 304 88 306 83"/>
        <path d="M331 104C322 100 316 97 314 89S318 74 326 76S332 88 326 90S318 86 321 82"/><path d="M302 105C307 97 311 102 312 97S306 91 303 96"/></g>
      <g stroke="#a98a62" stroke-width="0.5"><path d="M330 102C322 99 317 96 315.2 89S319 75.5 325.5 77.2"/><path d="M303 104.500C308 97 311 101 311.3 97.5"/></g>
      ${leaves}
      ${divider(271)}
      <path d="M137 60.7H331" stroke="#8d8262" stroke-width="0.6"/>
      <path d="M200 99.3H330.2v1.9H200z" fill="#cbb277"/><path d="M200 101.2H330v3.5H200z" fill="#0c0a0a"/>
    </g></svg>`;
}

/** 뒷발로 선 사자. 굵은 획으로 직접 그렸다. 폭 100, 높이 150 칸 */
const LION = `
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M52 50C64 60 54 76 62 94" stroke-width="25"/><path d="M48 54L28 54L18 42M52 66L30 74L18 68" stroke-width="9"/>
    <path d="M58 92L38 104L38 122L24 127M66 92L76 114L62 132L48 140" stroke-width="11"/>
    <path d="M70 94C98 98 98 74 84 66S80 40 94 36" stroke-width="5.5"/>
    <path d="M18 42l-6-5M18 42l-8 1M18 42l-1-9M18 68l-8-3M18 68l-8 4M18 68l-3-8M24 127l-9-3M24 127l-9 4M24 127l-4 8M48 140l-9-3M48 140l-9 5M48 140l-2 7" stroke-width="4"/>
  </g>
  <path stroke="none" d="M94 28L100 40L90 46L84 36ZM66 62L78 58L68 48L78 40L66 36L72 22L58 25L56 12L46 20L36 12L36 23L25 25L22 34L14 38L20 44L32 45L34 54Z"/>`;

/** 탄창 옆면의 카드: 남색 바탕의 금빛 사자와 아래쪽 덩굴무늬. 좌표는 탄창의 화소 */
function card() {
  const random = createRandom(9);
  const { width, height } = CARD;
  return `<svg x="0" y="500" width="740" height="1511" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
    <defs><linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101c30"/><stop offset="0.55" stop-color="#1d2f52"/><stop offset="1" stop-color="#0a1222"/></linearGradient></defs>
    <rect width="${width}" height="${height}" fill="#5d5230"/><rect x="2.6" y="2.6" width="${width - 5.2}" height="71" fill="url(#night)"/>
    <rect x="2.6" y="2.6" width="${width - 5.2}" height="71" fill="none" stroke="#a58e52" stroke-width="0.6"/>
    <g transform="translate(6.5 9) scale(0.36 0.41)" fill="#7a4413" stroke="#7a4413"><g transform="translate(2.5 3)">${LION}</g></g>
    <g transform="translate(6.5 9) scale(0.36 0.41)" fill="#dc9c3e" stroke="#dc9c3e">${LION}</g>
    <g transform="translate(6.5 9) scale(0.36 0.41)" fill="none" stroke="#7a4413" stroke-width="2.2" stroke-linecap="round">
      <path d="M31 31l5 1M24 42l8-2M46 26c6 6 4 14 10 20M56 24c4 6 4 12 10 16M54 72c4 6 6 12 6 20"/></g>
    <rect x="2.6" y="76" width="${width - 5.2}" height="14" fill="#1f1812"/>
    <g fill="none" stroke="#8b7b4c" stroke-width="1" stroke-linecap="round">${vines(random, 12, [6, 78, 36, 10])}</g>
    <path d="M36 77h9.4v13H33.6z" fill="#6b1a1c" opacity="0.75"/></svg>`;
}

/** 손잡이의 돋을무늬, 탄창의 숫자판과 글자. 모두 직접 그렸고 게임 이미지는 쓰지 않는다 */
function decals() {
  const { size } = DECALS;
  const mark = (color, shift) => `<g transform="translate(780 ${500 + shift})" fill="none" stroke="${color}" stroke-width="20" stroke-linejoin="round">
    <path d="M110 440L60 290L260 210L300 330M150 170L330 120M170 110V30L340 30M250 30V110"/></g>`;
  const digit = (x) => `<path d="M${x} 28h54M${x} 85h54M${x} 142h54M${x} 28v114M${x + 54} 28v114"/>`;
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    ${artwork()}${card()}${mark('#3a403e', 7)}${mark('#070808', 0)}
    <g transform="translate(780 1000)"><rect width="400" height="170" fill="#0a0203"/>
      <g fill="none" stroke="#ff2a2a" stroke-width="15">${[36, 126, 216, 306].map(digit).join('')}</g></g>
    <g transform="translate(780 1190)"><rect width="560" height="160" rx="20" fill="#dcdcd4"/>
      <path d="M40 110C90 20 120 140 170 60S240 130 290 60S360 120 410 50S480 90 520 50" fill="none" stroke="#3b3d3c" stroke-width="13"/></g>
    <g transform="translate(780 1370)" fill="none" stroke="#c9b321" stroke-width="18"><path d="M20 30H380M20 110H380M60 30V110M130 30L190 110M190 30L130 110M260 30V110M330 30V110"/></g>
  </svg>`)).ensureAlpha().webp({ quality: 88 }).toBuffer();
}

export async function buildScorchTextures() {
  const [housing, black, wrap, cover, grip, olive, steel, yellow, dark, strap, brass, decal] = await Promise.all([
    satin([0.085, 0.078, 0.084], 0.6, 0.4, 81), satin([0.022, 0.022, 0.025], 0.7, 0.3, 82), pebbles(0.4), pebbles(1.25), pebbles(0.62),
    satin([0.052, 0.062, 0.057], 0.6, 0.42, 83), plainMetal([0.62, 0.63, 0.64], 0.28, 84), plainMetal([0.46, 0.5, 0.05], 0.5, 85),
    plainMetal([0.035, 0.036, 0.038], 0.45, 86), cloth(), gold(), decals(),
  ]);
  return { housing, black, wrap, cover, grip, olive, steel, yellow, dark, strap, brass, decal };
}
