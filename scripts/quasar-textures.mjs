// DR-12 퀘이사의 표면 질감: 결이 난 회색 총열 덮개, 무광 몸체, 닳은 원반 탄창, 붉은 방아쇠, 직접 그린 각인과 딱지
import sharp from 'sharp';
import { matte, pebbles } from './nue-textures.mjs';
import { bake, clamp, layered, mix, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 앞뒤로 결을 낸 회색 강철. 군데군데 그을려 어둡다 */
async function brushedSteel(tone, seed) {
  const size = 1024;
  const scratch = await scuffs(size, 70, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const brushed = layered(u * 4, v * 190, 3, 4, 190);
    const soot = smooth(layered(u * 4 + 1, v * 4, 4, 4, 4), 0.52, 0.8);
    const s = scratch(x, y);
    const base = tone * mix(1, 0.62, soot) + 0.04 * (brushed - 0.5) + 0.12 * s;
    return {
      color: [base, base * 1.005, base * 1.01],
      ao: 1,
      roughness: clamp(0.33 + 0.12 * (brushed - 0.5) + 0.16 * soot),
      metalness: 0.95,
      height: 0.16 * brushed - 0.4 * s,
    };
  });
}

/** 각인 모음에서 각 그림의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024, label: [0, 0, 768, 260], maker: [0, 280, 768, 150], logo: [784, 0, 240, 240],
  plate: [0, 450, 768, 110], mode: [0, 580, 400, 90], line: [784, 260, 40, 200],
};

const text = (x, y, size, value, fill, more = '') =>
  `<text x="${x}" y="${y}" font-family="Liberation Sans, Arial, sans-serif" font-weight="700" font-size="${size}" fill="${fill}" ${more}>${value}</text>`;

/** 노란 경고 딱지와 제조사 글자. 원본에서 읽히지 않는 부분은 지어냈다. more 는 변형 모델이 덧붙일 그림 */
export function decals(size = DECALS.size, more = '') {
  const ink = '#15150c';
  const label = `<rect x="4" y="4" width="760" height="252" rx="10" fill="#c3b81c"/>
    <rect x="24" y="24" width="26" height="212" fill="${ink}"/>
    ${text(78, 92, 66, 'HIGH VOLTAGE', ink, 'textLength="440"')}
    <g fill="${ink}" opacity="0.85"><rect x="78" y="118" width="410" height="12"/><rect x="78" y="144" width="340" height="12"/><rect x="78" y="170" width="380" height="12"/></g>
    ${text(78, 232, 42, 'DR-12', '#8d3a12')}
    <g fill="none" stroke="${ink}" stroke-width="20"><path d="M566 50L726 210M726 50L566 210"/><path stroke-width="14" d="M646 34V226"/></g>
    <g fill="#c3b81c" opacity="0.5"><circle cx="180" cy="150" r="20"/><circle cx="420" cy="60" r="13"/><circle cx="610" cy="210" r="16"/></g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${label}
    <g transform="translate(0 280)">${text(20, 112, 104, 'QUASAR', '#8b9090', 'letter-spacing="22"')}</g>
    <g transform="translate(784 0)" fill="none" stroke="#868b8b" stroke-width="7" opacity="0.7"><path d="M30 200L150 40H210L120 160H60M100 200L190 90"/></g>
    <g transform="translate(0 450)">${text(14, 84, 82, 'DARRA POLYTECHNIC', '#2a2d2d', 'transform="scale(0.86 1)"')}</g>
    <g transform="translate(0 580)">${text(12, 68, 66, 'CHARGE', '#8b9090', 'letter-spacing="8"')}</g>
    <rect x="790" y="266" width="28" height="188" rx="6" fill="#dfe3e2"/>${more}</svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildQuasarTextures() {
  const [slide, frame, rubber, drum, steel, dark, mag, red, brass, copper, decal] = await Promise.all([
    brushedSteel(0.24, 121), matte([0.074, 0.079, 0.08], 0.6, 122), pebbles(0.95), brushedSteel(0.19, 123),
    plainMetal([0.62, 0.64, 0.65], 0.28, 124), plainMetal([0.035, 0.037, 0.042], 0.45, 125), matte([0.07, 0.074, 0.1], 0.5, 126),
    plainMetal([0.4, 0.03, 0.035], 0.36, 127), plainMetal([0.2, 0.12, 0.06], 0.45, 128), plainMetal([0.62, 0.27, 0.12], 0.3, 129), decals(),
  ]);
  return { slide, frame, rubber, drum, steel, dark, mag, red, brass, copper, decal };
}
