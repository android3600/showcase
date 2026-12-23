// 질감을 그리는 공용 도구: 잡음, 긁힘, 텍스처 굽기
import sharp from 'sharp';

/** 항상 같은 결과가 나오도록 씨앗이 있는 난수를 쓴다 */
export function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (v, a, b) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const toSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function hash(i, j) {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 부드러운 잡음 (0~1). px, py 를 주면 그 간격으로 반복되어 이음매가 없다 */
export function noise(x, y, px = 0, py = 0) {
  const wrap = (v, p) => (p ? ((v % p) + p) % p : v);
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = smooth(x - i, 0, 1);
  const v = smooth(y - j, 0, 1);
  const at = (a, b) => hash(wrap(a, px), wrap(b, py));
  return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
}

/** 여러 크기의 잡음을 겹친다 (0~1) */
export function layered(x, y, octaves, px = 0, py = 0) {
  let sum = 0;
  let total = 0;
  for (let o = 0; o < octaves; o += 1) {
    const f = 2 ** o;
    sum += noise(x * f + o * 17, y * f + o * 31, px * f, py * f) / f;
    total += 1 / f;
  }
  return sum / total;
}

/** 가는 긁힘을 선으로 그려 밝기 배열로 받는다 (0~1) */
export async function drawScratches(width, height, count, seed, makeLine) {
  const random = createRandom(seed);
  const lines = Array.from({ length: count }, () => {
    const { x, y, dx, dy, thickness, opacity } = makeLine(random);
    return `<line x1="${x}" y1="${y}" x2="${x + dx}" y2="${y + dy}" stroke="#fff" stroke-width="${thickness}" stroke-opacity="${opacity}"/>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#000"/>${lines.join('')}</svg>`;
  const raw = await sharp(Buffer.from(svg)).greyscale().raw().toBuffer();
  return (x, y) => raw[y * width + x] / 255;
}

/** 여러 방향으로 난 잔 긁힘 */
export const scuffs = (size, count, seed) => drawScratches(size, size, count, seed, (random) => {
  const angle = random() * Math.PI;
  const length = 12 + random() * 90;
  return {
    x: random() * size, y: random() * size,
    dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
    thickness: 0.6 + random() * 1.1, opacity: 0.15 + random() * 0.6,
  };
});

/**
 * 화소마다 표면을 계산해 텍스처 세 장으로 만든다
 * @param {(x: number, y: number) => { color: number[], ao: number, roughness: number, metalness: number, height: number }} surface
 */
export async function bake(width, height, bump, surface) {
  const color = Buffer.alloc(width * height * 3);
  const orm = Buffer.alloc(width * height * 3);
  const heights = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const s = surface(x, y);
      const i = y * width + x;
      for (let c = 0; c < 3; c += 1) color[i * 3 + c] = Math.round(toSrgb(clamp(s.color[c])) * 255);
      orm[i * 3] = Math.round(clamp(s.ao) * 255);
      orm[i * 3 + 1] = Math.round(clamp(s.roughness, 0.05, 1) * 255);
      orm[i * 3 + 2] = Math.round(clamp(s.metalness) * 255);
      heights[i] = s.height;
    }
  }

  // 높이 차이를 기울기로 바꿔 노멀맵을 만든다
  const normal = Buffer.alloc(width * height * 3);
  const at = (x, y) => heights[((y + height) % height) * width + ((x + width) % width)];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * bump;
      const ny = (at(x, y + 1) - at(x, y - 1)) * bump;
      const length = Math.hypot(nx, ny, 1);
      const i = (y * width + x) * 3;
      normal[i] = Math.round((nx / length / 2 + 0.5) * 255);
      normal[i + 1] = Math.round((ny / length / 2 + 0.5) * 255);
      normal[i + 2] = Math.round((1 / length / 2 + 0.5) * 255);
    }
  }

  const encode = (data, quality) =>
    sharp(data, { raw: { width, height, channels: 3 } }).webp({ quality, smartSubsample: true }).toBuffer();
  const [colorImage, ormImage, normalImage] = await Promise.all([
    encode(color, 88), encode(orm, 88), encode(normal, 92),
  ]);
  return { color: colorImage, orm: ormImage, normal: normalImage };
}
