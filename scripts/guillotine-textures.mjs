// 기요틴의 표면 질감: 손때 묻은 노란 플라스틱, 검은 고무 손잡이, 회색 강철, 직접 그린 연두색 딱지
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/**
 * 싸구려 플라스틱: 얼룩덜룩한 손때와 잔 긁힘이 있다
 * @param {number[]} tint 바탕색
 * @param {number[]} grime 때가 낀 곳의 색
 * @param {number} seed
 * @param {number} [flecks] 칠이 점점이 벗겨진 정도 (0 이면 없음)
 */
export async function plastic(tint, grime, seed, flecks = 0) {
  const size = 1024;
  const scratch = await scuffs(size, 110, seed);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 4 + seed, v * 4, 4, 4, 4);
    const dirt = smooth(layered(u * 7, v * 7 + seed, 5, 7, 7), 0.36, 0.86) * 0.62;
    const grain = noise(u * 256, v * 256, 256, 256);
    const area = smooth(layered(u * 6 + 3, v * 6, 3, 6, 6), 0.3, 0.6);
    const fleck = flecks * area * smooth(layered(u * 90, v * 90, 3, 90, 90), 0.66, 0.74);
    const s = scratch(x, y);
    return {
      color: tint.map((c, i) => mix(mix(c * (0.84 + 0.32 * cloud), grime[i], dirt), 0.02, fleck) + c * 0.3 * s),
      ao: 1,
      roughness: clamp(0.4 + 0.2 * (cloud - 0.5) + 0.14 * dirt + 0.05 * grain + 0.2 * fleck),
      metalness: 0,
      height: 0.1 * grain - 0.35 * s - 0.7 * fleck,
    };
  });
}

/** 딱지 모음에서 각 딱지의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1024, label: [0, 0, 200, 1024] };

/** 탄창 옆에 붙은 세로 딱지. 글자와 표식을 직접 그렸고 게임 이미지는 쓰지 않는다 */
export function decals(paper = '#a9c52c') {
  const bars = [6, 12, 5, 9, 16, 5, 7, 13, 6, 10].reduce(({ x, body }, w, i) => ({
    x: x + w + 7, body: `${body}<rect x="${x}" y="${i % 3 ? 104 : 96}" width="${w}" height="${i % 3 ? 46 : 54}"/>`,
  }), { x: 640, body: '' }).body;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <rect x="3" y="3" width="194" height="1018" rx="10" fill="${paper}"/>
    <rect x="16" y="16" width="168" height="992" rx="5" fill="none" stroke="#1d2608" stroke-width="4" opacity="0.6"/>
    <g fill="#141a06">
      <path d="M42 62H128L160 94V122L142 138L160 154V190L128 220H42ZM76 94V124H118L126 116V102L118 94ZM76 152V188H118L126 180V160L118 152Z" fill-rule="evenodd"/>
      <g transform="translate(200 0) rotate(90)" font-family="Liberation Sans, Arial, sans-serif" font-weight="700">
        <text transform="translate(262 88) scale(1.1 1)" font-size="66" letter-spacing="3">BUDGET ARMS</text>
        <text transform="translate(262 146) scale(1.15 1)" font-size="38" letter-spacing="5">GUILLOTINE</text>
        <g transform="translate(120 0)">${bars}</g>
      </g>
    </g></svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

/** 변형 모델도 함께 쓰는 강철과 검은 부품 */
export async function commonTextures() {
  const [grip, steel, rods, bright, dark, base] = await Promise.all([
    matte([0.03, 0.032, 0.034], 0.15, 92), satin([0.33, 0.335, 0.345], 0.9, 0.36, 93), satin([0.66, 0.66, 0.68], 0.45, 0.28, 90), plainMetal([0.68, 0.68, 0.68], 0.22, 94),
    plainMetal([0.022, 0.023, 0.025], 0.42, 95), matte([0.026, 0.026, 0.029], 0.3, 96),
  ]);
  return { grip, steel, rods, bright, dark, base };
}

export async function buildGuillotineTextures() {
  const [common, shell, decal] = await Promise.all([
    commonTextures(), plastic([0.34, 0.19, 0.014], [0.085, 0.048, 0.008], 91), decals(),
  ]);
  return { ...common, shell, decal };
}
