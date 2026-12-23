// V의 헬라 표면 질감: 무광 갈색 칠, 금색 줄, 벗겨진 연두색 관, 지붕의 표시와 뒤집힌 말 딱지
import { at, buildHellaSurfaces, plain, SCALE } from './hella-textures.mjs';
import { paint } from './maimai-textures.mjs';
import { layered, mix, smooth } from './texture-tools.mjs';

const GOLD = '#9a6a16';
const WHITE = '#dcd8ce';

/** 앞발로 서서 뒷발을 차올린 말. 가로 약 70 화소이고 새로 그렸다 */
const HORSE = [
  '<g stroke="#2a1a10" stroke-width="1.6" stroke-linejoin="round">',
  '<path d="M-20 -34 Q-34 -44 -30 -52 Q-26 -46 -14 -42Z" fill="#5a3720"/>',
  '<path d="M-14 -42 Q2 -48 8 -32 L10 -12 Q12 0 6 10 L4 30 H-1 L-1 12 L-6 30 H-11 L-9 8 Q-14 -8 -10 -22 L-20 -12 L-22 2 L-26 1 L-25 -14 L-16 -28Z" fill="#a8743f"/>',
  '<path d="M8 -6 L22 0 L30 14 Q31 22 24 22 L18 10 L6 8Z" fill="#b5814a"/>',
  '<path d="M10 -8 Q18 -10 24 -2 L20 0Z M22 -2 L25 -8 L27 0Z" fill="#4a2c18"/>',
  '<path d="M-10 -22 L10 -26 L11 -12 L-10 -8Z" fill="#ddd3bd"/><path d="M2 -24 L10 -26 L12 -12 L5 -11Z" fill="#8c3f22"/></g>',
  '<circle cx="24" cy="8" r="2.4" fill="#fff"/><circle cx="24.6" cy="8.6" r="1" fill="#111"/>',
  '<path d="M-30 32 L-20 29 L-8 31 L6 28 L20 31 L32 29 V46 H-30Z" fill="#0f0d0c"/><text y="43" font-size="12" text-anchor="middle" fill="#e6e2d8">ROACH</text>',
].join('');

/** 옆면: 문을 지나 뒤까지 이어지는 금색 줄. 앞쪽 끝은 막대로 흩어진다 */
function marks(pen) {
  const [middle, height] = [0.571, 0.186];
  const band = (from, to) => pen.rect((from + to) / 2, middle, to - from, height, GOLD);
  const bars = Array.from({ length: 9 }, (_, i) => band(-0.57 - i * 0.041, -0.545 - i * 0.041 + 0.004 * (i < 3 ? 1 : 0)));
  const round = `<circle r="17" fill="none" stroke="${WHITE}" stroke-width="4"/><g fill="${WHITE}">${[0, 120, 240].map((a) => `<path d="M-4 -5 L0 -12 L4 -5Z" transform="rotate(${a})"/>`).join('')}</g>`;
  return [
    band(-0.53, 2.5), ...bars,
    // 오른쪽에만 있는 동그란 표시와 말
    ...(pen.side < 0 ? [pen.at(1.5, 1.0, round), pen.at(2.2, 0.79, `<g transform="scale(0.72)">${HORSE}</g>`)] : []),
  ].join('');
}

/** 지붕의 흰 표시. 가로가 앞뒤 방향이고 오른쪽이 뒤다 */
function roofArt() {
  const X = (x) => (x + 0.6) * SCALE;
  const Y = (z) => (z + 0.63) * SCALE;
  const put = (x, z, body, turn = 0) => `<g transform="translate(${X(x)} ${Y(z)}) rotate(${turn})">${body}</g>`;
  const cross = `<circle r="15" fill="${WHITE}"/><path d="M-19 0 H-6 M6 0 H19 M0 -19 V-6 M0 6 V19" stroke="#2b2220" stroke-width="5"/><circle r="6" fill="#2b2220"/>`;
  const corner = `<path d="M0 26 V0 H26" fill="none" stroke="${WHITE}" stroke-width="6"/>`;
  const seam = (x, z, w, h) => `<rect x="${X(x) - 1.5}" y="${Y(z) - 1.5}" width="${w * SCALE + 3}" height="${h * SCALE + 3}" fill="#0c0908"/>`;
  const code = Array.from({ length: 22 }, (_, i) => `<rect x="${i * 5}" y="0" width="${[3, 1.5, 4, 2][(i * 7) % 4]}" height="${16 + ((i * 5) % 3) * 4}" fill="${WHITE}"/>`).join('');
  const arrow = `<path d="M-10 0 H8 M2 -6 L9 0 L2 6 M-6 -7 V7" fill="none" stroke="${WHITE}" stroke-width="2.5"/>`;
  return [
    ...[-0.24, 0.24].map((z) => seam(-0.6, z, 1.6, 0)), ...[-0.18, 0.52].flatMap((x) => [seam(x, -0.63, 0, 0.39), seam(x, 0.24, 0, 0.39)]),
    ...[-0.08, 0.78].flatMap((x) => [put(x, 0.44, cross), put(x, -0.44, cross)]),
    put(0.1, 0.35, corner, -90), put(0.5, 0.35, corner, 180), put(0.1, -0.35, corner), put(0.5, -0.35, corner, 90),
    // 사다리꼴 안의 숫자
    put(0.3, 0.02, `<path d="M-46 -26 H46 L26 30 H-26Z" fill="none" stroke="${WHITE}" stroke-width="6"/><g fill="${WHITE}" font-size="25" text-anchor="middle"><text transform="translate(-6 0) rotate(-90)">A8</text><text transform="translate(20 0) rotate(-90)">23</text></g>`),
    put(0.16, -0.14, code), put(0.62, 0.05, `<path d="M0 -22 V22" stroke="${WHITE}" stroke-width="6" stroke-dasharray="26 6"/>`),
    put(0.12, 0.44, arrow, 180), put(0.62, 0.44, arrow, 180), ...[0.24, 0.32, 0.4, 0.5].map((x) => put(x, 0.44, `<rect x="-4" y="-4" width="8" height="8" fill="none" stroke="${WHITE}" stroke-width="2.5"/>`)),
  ].join('');
}

const labels = [
  at('sign', '<rect width="220" height="70" rx="8" fill="#0a0f0e"/><text x="102" y="52" font-size="46" text-anchor="middle" fill="#a8f2dc">U5208</text><rect x="22" y="6" width="34" height="6" fill="#2fb3a4"/>'),
  at('badge', '<path d="M14 0 H200 L186 60 H0Z" fill="#1d7fb4"/><path d="M100 6 H190 L180 54 H90Z" fill="#101820"/><text x="98" y="46" font-size="44" text-anchor="middle" fill="#e8f1f4">ATAK</text>'),
].join('');

/** 군데군데 벗겨져 쇠가 드러난 연두색 칠 */
const chipped = (u, v) => {
  const bare = smooth(layered(u * 14, v * 14, 4, 14, 14), 0.565, 0.585);
  return [0.33, 0.47, 0.012].map((c, k) => mix(c, [0.36, 0.42, 0.46][k], bare));
};

export function buildVTextures() {
  const brown = { tint: [0.047, 0.039, 0.033], under: [0.15, 0.13, 0.11], rough: 0.6, metal: 0.15, chips: 0.12, grime: 0.12, swell: 0 };
  return buildHellaSurfaces({
    body: paint({ ...brown, seed: 71 }),
    roof: paint({ ...brown, tint: [0.05, 0.033, 0.032], grime: 0.22, seed: 72 }),
    flare: paint({ ...brown, tint: [0.052, 0.042, 0.034], under: [0.17, 0.145, 0.12], chips: 0.4, seed: 73 }),
    skirt: paint({ tint: [0.045, 0.037, 0.031], under: [0.13, 0.11, 0.09], rough: 0.5, metal: 0.3, chips: 0.45, seed: 74, grime: 0.2 }),
    face: paint({ tint: [0.34, 0.25, 0.155], under: [0.5, 0.46, 0.4], rough: 0.4, metal: 0.5, chips: 0.5, seed: 75, grime: 0.12, swell: 0 }),
    lime: paint({ tint: chipped, under: [0.38, 0.43, 0.46], rough: 0.36, metal: 0.25, chips: 0.3, seed: 76, grime: 0.12, swell: 0 }),
    frame: plain([0.6, 0.55, 0.47], 0.42, 0.25, 77, 0.04, 0.5), handle: plain([0.55, 0.5, 0.42], 0.34, 0.7, 78, 0.04), line: plain([0.46, 0.44, 0.41], 0.34, 0.7, 79, 0.05, 0.5),
    mirror: plain([0.5, 0.465, 0.4], 0.36, 0.2, 80, 0.04, 0.4),
    dish: plain([0.62, 0.6, 0.57], 0.2, 0.95, 81, 0.03, 0.4), hub: plain([0.03, 0.027, 0.024], 0.45, 0.35, 82, 0.06), nut: plain([0.62, 0.36, 0.07], 0.3, 0.85, 83, 0.04), cap: plain([0.5, 0.025, 0.02], 0.3, 0.4, 84, 0.04),
    orange: plain([0.85, 0.12, 0.01], 0.45, 0, 85, 0.05, 0.4), green: plain([0.01, 0.2, 0.055], 0.4, 0.05, 86, 0.06), leather: plain([0.075, 0.048, 0.03], 0.62, 0.05, 87, 0.4, 0.3),
    steel: plain([0.42, 0.41, 0.4], 0.38, 0.85, 88, 0.12, 0.7), panel: plain([0.012, 0.016, 0.02], 0.12, 0.3, 89, 0.01, 0.2),
    seat: plain([0.17, 0.05, 0.025], 0.62, 0, 90, 0.25, 0.2),
  }, { rust: { amount: 0.2, specks: 0.1, colors: [[92, 80, 68], [130, 114, 96]], seed: 31 }, side: marks, roof: roofArt(), badges: labels, maker: false, fade: 0.16 });
}
