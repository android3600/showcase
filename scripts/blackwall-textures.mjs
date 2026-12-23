// 블랙월 건의 표면 질감: 초록 도장, 얼룩진 구리, 그을린 강철, 고무 전선, 직접 그린 표시
import sharp from 'sharp';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 얼룩덜룩하게 변색된 구리 */
async function copper() {
  const size = 512;
  const scratch = await scuffs(size, 60, 91);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const stain = smooth(layered(u * 9, v * 3, 4, 9, 3), 0.36, 0.66);
    const s = scratch(x, y);
    const shade = (dark, bright) => mix(dark, bright, stain) + 0.08 * s;
    return {
      color: [shade(0.16, 0.6), shade(0.07, 0.34), shade(0.025, 0.13)],
      ao: 1, roughness: clamp(0.5 - 0.2 * stain), metalness: 0.92, height: 0.3 * stain - 0.3 * s,
    };
  });
}

/** 열을 받아 붉은 기가 도는 강철 */
function burnt() {
  const size = 512;
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const heat = smooth(layered(u * 4, v * 4, 4, 4, 4), 0.42, 0.7);
    const grain = noise(u * 128, v * 128, 128, 128);
    return {
      color: [mix(0.13, 0.18, heat), mix(0.125, 0.125, heat), mix(0.145, 0.13, heat)],
      ao: 1, roughness: clamp(0.34 + 0.14 * heat + 0.05 * grain), metalness: 0.92, height: 0.12 * grain,
    };
  });
}

/** 빛을 거의 되쏘지 않는 고무와 플라스틱 */
export function rubber(tone, seed) {
  const size = 256;
  return bake(size, size, 1, (x, y) => {
    const grain = noise(x / 2 + seed * 128, y / 2, 0, 128);
    const cloud = layered((x / size) * 4, (y / size) * 4, 3, 4, 4);
    const base = tone * (0.85 + 0.3 * cloud);
    return { color: [base, base * 1.02, base * 1.03], ao: 1, roughness: 0.62 + 0.12 * grain, metalness: 0.1, height: 0.35 * grain };
  });
}

/** 표시 모음에서 각 그림의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024, caution: [0, 0, 620, 280], hazard: [660, 0, 260, 300], gauge: [0, 320, 180, 660], panel: [220, 320, 780, 310],
  maker: [220, 660, 480, 110], serial: [220, 800, 480, 90], arrow: [740, 660, 120, 120],
  logo: [220, 910, 480, 110], stamp: [720, 900, 300, 90], // 변형 모델이 쓰는 자리
};

/** 노란 경고 딱지, 눈금, 뚜껑 선, 작은 글자. 모두 직접 그렸고 게임 이미지는 쓰지 않는다. ink 는 몸체에 찍힌 표시의 색, line 은 뚜껑 선 옆의 밝은 색, marks 는 더 그릴 도형 */
export function decals({ ink = '#b9d3c4', serial = '#8fb3a1', line = '#7fa391', groove = '#0c1a14', marks = '' } = {}) {
  const { size } = DECALS;
  const font = 'font-family="Liberation Sans, Arial, sans-serif" font-weight="700"';
  const ticks = Array.from({ length: 21 }, (_, i) =>
    `<path d="M${i % 5 ? 96 : 56} ${40 + i * 29}H164" stroke-width="${i % 5 ? 7 : 11}"/>`).join('');
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <rect width="620" height="280" rx="14" fill="#cdbb1f"/>
    <path d="M100 34L176 164H24Z" fill="none" stroke="#17170f" stroke-width="16" stroke-linejoin="round"/><path d="M100 76V122M100 138V150" stroke="#17170f" stroke-width="14"/>
    <rect x="216" y="30" width="376" height="86" fill="#17170f"/><text x="404" y="96" ${font} font-size="66" text-anchor="middle" fill="#cdbb1f">CAUTION</text>
    <g stroke="#17170f" stroke-width="11"><path d="M216 146H580M216 176H540M30 212H590M30 242H470"/></g>
    <g transform="translate(660 0)" fill="none" stroke="${ink}" stroke-width="13" stroke-linejoin="round"><path d="M130 24L226 190H34Z"/><path d="M130 84V136M130 154V168"/>
      <path d="M30 232H230M60 270H200" stroke-width="15"/></g>
    <g transform="translate(0 320)" stroke="#24302b">${ticks}</g>
    <g transform="translate(220 320)" fill="none" stroke-width="9"><rect x="14" y="20" width="752" height="282" rx="16" stroke="${line}" opacity="0.6"/>
      <rect x="10" y="10" width="752" height="282" rx="16" stroke="${groove}"/></g>
    <g transform="translate(220 660)" fill="#c3c8c6"><path d="M10 14h80v80h-80zM30 34v40h40v-40z" fill-rule="evenodd"/>
      <path d="M130 34h70v14h-70zM130 62h50v14h-50zM220 34h90v42h-90zM332 34h30v42h-30zM382 34h80v14h-80zM382 62h60v14h-60z"/></g>
    <g transform="translate(220 800)" fill="${serial}"><path d="M10 20h60v50h-60zM90 20h30v50h-30zM140 20h70v20h-70zM140 52h50v18h-50zM240 20h100v14h-100zM240 48h70v14h-70z"/></g>
    <path d="M848 676V764L756 720Z" fill="#c3c8c6"/>${marks}
  </svg>`)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

export async function buildBlackwallTextures() {
  const [paint, tube, muzzle, polymer, cable, silver, dark, decal] = await Promise.all([
    satin([0.046, 0.094, 0.071], 0.3, 0.44, 92), copper(), burnt(), rubber(0.03, 1), rubber(0.02, 2),
    satin([0.62, 0.63, 0.64], 0.9, 0.3, 93), plainMetal([0.04, 0.041, 0.044], 0.42, 94), decals(),
  ]);
  return { paint, copper: tube, burnt: muzzle, polymer, cable, silver, dark, decal };
}
