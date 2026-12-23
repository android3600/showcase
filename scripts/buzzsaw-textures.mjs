// 버즈소의 표면 질감: 청록 바탕에 황토색 얼룩무늬. 모양과 나머지 질감은 펄서와 같다
import sharp from 'sharp';
import { buildPulsarTextures, PAINT_TILE } from './pulsar-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

// 황토색 얼룩의 자리 [화소 x, 화소 y]. 원본 그림에서 읽었다
const OCHRE = [
  '112 42 157 42 157 50 112 50', '158 42 173 42 173 47 164 46 158 47', '82 43.6 92 43.6 90 47 84 47',
  '110 63 131 63 127 67.6 112 67.6', '143 63 158 63 158 74 150 73.4 147 69',
  '147 72 153 74 153 81 162 85 162 97 156 112 151 134 137 134 137 127 140 120 138 113 142 107 142 100 134 100 130 108 124 113 120 111 138 79',
  '170 30 178 29 178 38 174 40 173 45 170 45', '188 51 200 51 200 59.4 188 59.4', '177 72 185 72 185 79 177 79',
  '235 47 247 47 247 52 243 57 235 57', '235 63 247 63 244 70 235.6 70', '220 88 231 81 237 83 222 95 218 92', '195 91 204 90 203 99 195 99', '208 92 213 91 212 94.6',
  '272 38 277 36 277 48 271.6 48', '267 50 277 50 277 62 267 62', '250 76.4 262 76.4 266 72 273 72 273 80 250 80', '257 71 262 73 260 75.4',
  '274 70 284 70 283 77 276 81.6', '289 69 296 69 296 79 289 79', '285 80 292 80 292 94 284.6 94', '274 93 280 98 288 106 295 107 295 120 283 120',
  // 옆에서 보이지 않는 윗면, 아랫면, 앞뒤 면에 걸리는 얼룩
  '66 86 79 84 82 97 70 104', '96 90 112 86 119 101 101 108', '168 88 184 85 187 100 172 106', '242 86 259 84 262 99 246 107', '180 108 196 104 200 122 184 126',
];

/** 얼룩무늬 칠. 질감의 한 점이 원본 그림의 어느 화소인지 맞춰 얼룩을 놓는다 */
async function camouflage() {
  const size = 1536;
  const span = PAINT_TILE * 80; // 질감 한 장이 덮는 원본 화소
  // 질감의 원점은 원본의 (192, 96) 이다. 가운데로 옮겨 그린 뒤 되짚어 읽는다
  const shapes = OCHRE.map((points) => `<polygon points="${points}"/>`).join('');
  const mask = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${192 - span / 2} ${96 - span / 2} ${span} ${span}">
    <rect x="-999" y="-999" width="3000" height="3000" fill="#000"/><g fill="#fff">${shapes}</g></svg>`)).greyscale().raw().toBuffer();
  const scratch = await scuffs(size, 90, 151);
  const wrap = (i) => ((Math.round(i) % size) + size) % size;
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    // 가장자리를 들쭉날쭉하게 흔든다
    const shift = (seed) => (layered(u * 70 + seed, v * 70, 2) - 0.5) * 11 + (noise(u * 230 + seed, v * 230) - 0.5) * 5;
    const ochre = mask[wrap(y + size / 2 + shift(31)) * size + wrap(x + size / 2 + shift(7))] / 255;
    const cloud = layered(u * 14, v * 14, 4, 14, 14);
    const grey = smooth(layered(u * 40 + 5, v * 40, 3), 0.56, 0.64); // 청록 속에 섞인 푸른 회색
    const grain = noise(u * 700, v * 700, 700, 700);
    const s = scratch(x, y);
    const chip = smooth(layered(u * 110, v * 110, 3), 0.84, 0.87);
    const teal = [0.066, 0.108, 0.1].map((c, i) => mix(c, [0.075, 0.095, 0.115][i], grey));
    return {
      color: teal.map((c, i) => mix(mix(c, [0.32, 0.165, 0.014][i], ochre) * (0.82 + 0.36 * cloud) + 0.05 * s, 0.05, chip * 0.8)),
      ao: 1,
      roughness: clamp(0.42 + 0.16 * (cloud - 0.5) + 0.05 * grain - 0.05 * s),
      metalness: mix(0.25, 0.6, chip),
      height: 0.1 * grain - 0.3 * s - 0.35 * chip,
    };
  });
}

export async function buildBuzzsawTextures() {
  const [base, camo, cover, magazine] = await Promise.all([
    buildPulsarTextures(), camouflage(), satin([0.13, 0.13, 0.128], 0.8, 0.37, 152), satin([0.066, 0.068, 0.067], 0.6, 0.4, 153),
  ]);
  const { stock, body, grip, ...rest } = base; // 얼룩무늬가 대신하는 표면은 뺀다
  return { ...rest, camo, cover, magazine };
}
