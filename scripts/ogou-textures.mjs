// 오고우의 표면 질감: 차오와 같은 몸체에 밧줄과 천, 구슬, 손잡이 자수를 더한다
import sharp from 'sharp';
import { buildChaoTextures } from './chao-textures.mjs';
import { bake, clamp, createRandom, layered, noise } from './texture-tools.mjs';

/** 실을 엮은 거친 표면 */
function woven(tint, threads, seed) {
  const size = 512;
  const wave = (t) => Math.sin(t * Math.PI) ** 2;
  return bake(size, size, 1.6, (x, y) => {
    const [u, v] = [x / size, y / size];
    const over = (Math.floor(u * threads) + Math.floor(v * threads)) % 2;
    const thread = over ? wave(u * threads) : wave(v * threads);
    const dirt = layered(u * 5 + seed, v * 5, 4, 5, 5);
    const fuzz = noise(u * 180, v * 180, 180, 180);
    const tone = 0.5 + 0.35 * thread + 0.3 * fuzz - 0.5 * clamp(dirt - 0.45);
    return { color: tint.map((c) => c * tone), ao: 0.7 + 0.3 * thread, roughness: 0.92, metalness: 0, height: thread + 0.5 * fuzz };
  });
}

// 그림에서 잰 자수 자리: 왼쪽 위 화소와 폭, 높이
export const STITCH = { left: 495, top: 318, width: 150, height: 190 };
export const DECALS = { size: 1024, stitch: [0, 0, 808, 1024] };

/** 손잡이에 바늘땀으로 놓은 문양. 가로줄마다 매듭이 있고 그 사이를 빗금 실이 지난다. 직접 그렸다 */
function stitches() {
  const random = createRandom(97);
  const rows = [
    [[563, 325], [580, 330], [612, 331], [626, 325]],
    [[549, 346], [572, 350], [604, 351], [612, 351], [633, 351]],
    [[538, 378], [563, 380], [577, 380], [588, 380], [601, 380], [625, 381]],
    [[524, 411], [550, 413], [565, 413], [577, 413], [591, 413], [617, 412]],
    [[515, 436], [541, 436], [555, 436], [571, 437], [581, 436], [606, 436]],
    [[503, 465], [534, 465], [550, 464], [563, 465], [596, 465]],
    [[500, 498], [526, 494], [560, 491], [575, 497]],
  ];
  const threads = [
    [[612, 351], [520, 463], [526, 494]], [[617, 383], [526, 494]], [[571, 338], [560, 352], [563, 413]], [[583, 330], [588, 380], [592, 436]],
    [[612, 331], [617, 352], [617, 383]], [[563, 392], [538, 418], [541, 440], [550, 462], [563, 491]], [[565, 420], [571, 437], [575, 460], [560, 491]],
    [[606, 398], [590, 440], [575, 462]],
  ];
  const at = ([x, y]) => `${x} ${y}`;
  const jitter = (v) => v + (random() - 0.5) * 1.4;
  const line = (points) => `<path d="M${points.map(at).join('L')}"/>`;
  const knot = ([x, y]) => `<ellipse cx="${jitter(x)}" cy="${jitter(y)}" rx="${2.6 + random() * 1.2}" ry="${3 + random() * 1.4}"/>`;
  const pattern = `<g fill="none" stroke-width="1.5" stroke-linejoin="round">${rows.map(line).join('')}</g>
    <g fill="none" stroke-width="2" stroke-linejoin="round" stroke-dasharray="9 1.6">${threads.map(line).join('')}</g>
    <g stroke="none">${rows.flat().map(knot).join('')}</g>`;
  const scale = DECALS.size / STITCH.height;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <g transform="scale(${scale}) translate(${-STITCH.left} ${-STITCH.top})">
      <g transform="translate(0.8 1.4)" stroke="#050606" fill="#050606" opacity="0.8">${pattern}</g>
      <g stroke="#d9dcd2" fill="#eceee6">${pattern}</g></g></svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildOgouTextures() {
  const [base, rope, cloth, bead, decal] = await Promise.all([
    buildChaoTextures(), woven([0.36, 0.34, 0.27], 64, 3), woven([0.33, 0.29, 0.17], 40, 7), woven([0.8, 0.79, 0.72], 8, 11), stitches(),
  ]);
  return { ...base, rope, cloth, bead, decal };
}
