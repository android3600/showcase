// 헬라 보야지의 표면 질감: 갈색이 도는 검은 칠, 태양광 판, 붉은 의자, 지붕의 흰 표시
import { at, buildHellaSurfaces, plain } from './hella-textures.mjs';
import { paint, shrink } from './maimai-textures.mjs';
import { bake, layered, mix, smooth } from './texture-tools.mjs';

/** 태양광 전지 한 칸. 판에 칸 수만큼 되풀이해 깐다 */
async function solarCell() {
  const size = 256;
  return shrink(await bake(size, size, 0.6, (x, y) => {
    const [u, v] = [(x + 0.5) / size, (y + 0.5) / size];
    const border = 1 - smooth(Math.min(u, v, 1 - u, 1 - v), 0.03, 0.045);
    const wire = 1 - smooth(Math.min(Math.abs(u - 0.33), Math.abs(u - 0.67)), 0.008, 0.016);
    const grain = layered(u * 6, v * 6, 3, 6, 6);
    const line = Math.max(border, 0.45 * wire);
    return { color: [0.012, 0.035, 0.15].map((c, k) => mix(c * (0.7 + 0.6 * grain), [0.42, 0.5, 0.58][k], line)), ao: 1, roughness: 0.16 + 0.2 * line, metalness: 0.2, height: 0.3 * line };
  }));
}

/** 앞뒤의 표시창에 뜨는 번호 */
export const UNIT = at('unit', '<rect width="220" height="70" rx="12" fill="#0b1210"/><rect x="30" y="8" width="26" height="5" fill="#3f9bb0"/><text x="110" y="54" font-size="42" text-anchor="middle" fill="#86e6b4">U5208</text>');

/** 지붕, 앞뒤에 붙는 글자. 번호판과 표시는 새로 그렸다 */
function badges() {
  const bars = Array.from({ length: 21 }, (_, i) => `<rect x="170" y="${84 + i * 9}" width="${[44, 58, 36, 62, 50][(i * 3) % 5]}" height="${[3, 6, 4][i % 3]}"/>`).join('');
  const quarter = [0, 90, 180, 270].map((turn) => `<path d="M44 7 A43 43 0 0 0 7 44 H24 A27 27 0 0 1 44 24Z" transform="rotate(${turn} 50 50)"/>`).join('');
  const code = Array.from({ length: 22 }, (_, i) => `<rect x="${26 + i * 14}" y="96" width="${[8, 4, 10, 5][(i * 7) % 4]}" height="${58 + ((i * 5) % 3) * 9}"/>`).join('');
  return [
    at('roof-mark', `<g fill="#d9d7d0"><path d="M150 4 L10 62 V228 L150 286" fill="none" stroke="#d9d7d0" stroke-width="9"/><g font-size="66" text-anchor="middle"><text x="88" y="132">A8</text><text x="88" y="206">23</text></g>${bars}</g>`),
    at('target', `<g fill="#c9ccca" opacity="0.8">${quarter}</g>`),
    UNIT,
    at('plain-plate', `<rect x="2" y="2" width="356" height="186" rx="12" fill="#dfe6e6"/><text x="38" y="62" font-size="54" fill="#1a2226">NC.77</text><rect x="256" y="20" width="76" height="34" fill="#1a2226"/><path d="M294 28 L299 40 L289 40Z" fill="#dfe6e6"/><path d="M14 76 H346" stroke="#1a2226" stroke-width="6"/><g fill="#1a2226">${code}</g>`),
    at('wide-archer', `<g font-size="46" text-anchor="middle" fill="#d9dadb">${[...'ARCHER'].map((letter, i) => `<text transform="translate(${60 + i * 176} 47) scale(1.35 1)">${letter}</text>`).join('')}</g>`),
  ].join('');
}

export function buildVoyageTextures() {
  return buildHellaSurfaces({
    body: paint({ tint: [0.031, 0.028, 0.026], under: [0.08, 0.07, 0.06], rough: 0.36, metal: 0.35, chips: 0.06, seed: 81, grime: 0.04, swell: 0 }),
    face: plain([0.15, 0.165, 0.18], 0.32, 0.8, 82, 0.05, 0.6),
    frame: plain([0.36, 0.35, 0.33], 0.28, 0.9, 83, 0.03),
    handle: plain([0.5, 0.49, 0.47], 0.26, 0.92, 84, 0.03),
    'hub-front': plain([0.045, 0.21, 0.22], 0.45, 0.2, 85, 0.05, 0.5),
    'hub-rear': plain([0.045, 0.04, 0.036], 0.4, 0.55, 86, 0.04),
    cap: plain([0.3, 0.29, 0.28], 0.4, 0.6, 87, 0.05),
    tail: plain([0.05, 0.057, 0.064], 0.2, 0.75, 88, 0.02),
    seat: plain([0.11, 0.01, 0.01], 0.55, 0, 89, 0.3, 0.1),
    casing: plain([0.56, 0.54, 0.5], 0.5, 0.05, 90, 0.08, 0.5),
    solar: solarCell(),
  }, { rust: { amount: 0.08, specks: 0.02, colors: [[52, 42, 34], [96, 74, 56]], seed: 31 },
    side: (pen) => pen.rect(-2.135, 0.675, 0.21, 0.011, '#b5b0a6'), fade: 0.1, badges: badges(),
  });
}
