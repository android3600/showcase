// 마이마이 P126 의 표면 질감: 붉은 금속빛 칠, 밝은 가죽, 켜진 전조등, 붙임 딱지
import sharp from 'sharp';
import { coated } from './electric-baton-textures.mjs';
import { lamp, paint, pane, rubber, shrink } from './maimai-textures.mjs';
import { bake, smooth } from './texture-tools.mjs';

/** 전조등을 감싼 은빛 그물 */
const silverMesh = () => bake(256, 256, 2, (x, y) => {
  const [u, v] = [(x / 256) * 8, (y / 256) * 8];
  const wire = Math.max(smooth(Math.abs(((u + v) % 1) - 0.5), 0.24, 0.36), smooth(Math.abs(((u - v + 8) % 1) - 0.5), 0.24, 0.36));
  return { color: [0.5, 0.48, 0.45].map((c) => 0.05 + c * wire), ao: 1, roughness: 0.3, metalness: 0.85, height: 1.2 * wire };
});

/** 로고, 이름표, 번호판, 스티커. 글자와 그림은 모두 새로 그렸다 */
export const SHEET = {
  size: 1024,
  logo: [0, 0, 300, 160], name: [310, 0, 460, 80], ring: [780, 0, 220, 220], hatch: [0, 170, 460, 60], bars: [310, 90, 260, 50],
  recycle: [580, 90, 150, 150], stamp: [470, 170, 100, 150], tire: [0, 330, 640, 640], plate: [650, 330, 360, 220], arrows: [650, 560, 80, 100],
  hub: [750, 560, 100, 100], meter: [650, 680, 360, 180],
};

/** 타이어 옆면을 따라 둥글게 놓인 글자 */
function around(text, from, radius) {
  return [...text].map((letter, i) => `<text transform="rotate(${from + i * 5.6}) translate(0 ${-radius})" text-anchor="middle">${letter}</text>`).join('');
}

function drawDecals() {
  const at = (name, body) => `<g transform="translate(${SHEET[name][0]} ${SHEET[name][1]})">${body}</g>`;
  const cells = Array.from({ length: 3 * 34 }, (_, i) => {
    const [column, row] = [i % 34, Math.floor(i / 34)];
    return `<rect x="${8 + column * 13 + row * 4}" y="${8 + row * 16}" width="9" height="11" opacity="${column > 28 ? 0.5 : 0.95}"/>`;
  }).join('');
  const arrow = '<path d="M75 14 L104 62 L88 62 L75 40 L62 62 L46 62Z"/>';
  const code = Array.from({ length: 20 }, (_, i) => `<rect x="${36 + i * 14}" y="96" width="${[7, 4, 9, 5][(i * 7) % 4]}" height="${84 + ((i * 5) % 3) * 9}"/>`).join('');
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" font-family="DejaVu Sans, sans-serif" font-weight="bold">
    ${at('logo', '<g fill="#8fa3b0"><path d="M4 150 L136 10 L206 10 L206 150 L160 150 L160 112 L118 112 L142 84 L160 84 L160 56 L74 150Z"/><path d="M226 10 L272 10 L286 150 L238 150Z"/></g>')}
    ${at('name', '<text transform="translate(230 62) scale(1.2 1)" text-anchor="middle" font-size="58" letter-spacing="4" fill="#cfcac0">MAKIGAI</text>')}
    ${at('ring', '<circle cx="110" cy="110" r="84" fill="none" stroke="#efeae2" stroke-width="24"/><rect x="12" y="84" width="196" height="52" fill="#a3160d"/><rect x="62" y="96" width="42" height="28" fill="#efeae2"/><rect x="114" y="96" width="44" height="7" fill="#efeae2"/><rect x="114" y="110" width="30" height="7" fill="#efeae2"/>')}
    ${at('hatch', `<g fill="#e6ded6">${cells}</g>`)}
    ${at('bars', '<rect width="260" height="50" fill="#e9e4dc"/><g fill="#2a1512"><rect x="70" y="8" width="8" height="34"/><rect x="88" y="8" width="20" height="34"/><rect x="118" y="8" width="8" height="34"/><rect x="138" y="8" width="26" height="34"/><rect x="176" y="8" width="10" height="34"/><rect x="198" y="8" width="16" height="34"/><rect x="226" y="8" width="8" height="34"/></g>')}
    ${at('recycle', `<g fill="#efeae2"><g transform="translate(19 0) scale(0.75)">${arrow}</g><g transform="translate(24 146) rotate(-120 26 0) scale(0.7)">${arrow}</g><g transform="translate(126 146) rotate(120 -26 0) scale(0.7) translate(-150 0)">${arrow}</g></g>`)}
    ${at('stamp', '<g fill="#e4ded4"><text x="50" y="48" font-size="52" text-anchor="middle">IE</text><rect x="8" y="64" width="84" height="8"/><rect x="8" y="82" width="40" height="58"/><rect x="56" y="82" width="36" height="24"/><rect x="56" y="114" width="36" height="26"/></g>')}
    ${at('tire', `<g transform="translate(320 320)" font-size="30" fill="#b9b4aa">${around('ADVANCED RADIAL', -39, 280)}${around('NC TIRES', 160, 280)}</g>`)}
    ${at('plate', `<rect x="2" y="2" width="356" height="216" rx="12" fill="#cfd6d6"/><rect x="2" y="2" width="356" height="62" rx="12" fill="#e7ecec"/><text x="18" y="46" font-size="40" fill="#26323a">NC77</text><rect x="196" y="18" width="140" height="26" fill="#8d9aa0"/><rect x="2" y="70" width="356" height="6" fill="#26323a"/><g fill="#1b2328">${code}</g>`)}
    ${at('arrows', '<g fill="#efeae2"><path d="M8 20 L48 20 L48 10 L72 28 L48 46 L48 36 L8 36Z"/><path d="M8 64 L48 64 L48 54 L72 72 L48 90 L48 80 L8 80Z"/></g>')}
    ${at('hub', '<path d="M50 16 L84 78 L16 78Z M50 40 L36 66 L64 66Z" fill="#c9c4ba" fill-rule="evenodd"/>')}
    ${at('meter', '<rect width="360" height="180" rx="14" fill="#08161a"/><g fill="#53d6c9"><text x="26" y="100" font-size="78">000</text><text x="210" y="100" font-size="32">KM/H</text><rect x="26" y="126" width="300" height="10"/><rect x="26" y="148" width="170" height="10" fill="#d9a441"/></g>')}
  </svg>`)).webp({ quality: 92 }).toBuffer();
}

export async function buildMaimaiP126Textures() {
  const plain = async (tint, rough, metal, seed, grain = 0.08, wear = 0.3) => shrink(await coated({ tint, rough, metal, grain, wear, seed }));
  const [red, trim, black, silver, alloy, dish, leather, cloth, mesh, tire, beam, amber, tail, signal, glass, decal] = await Promise.all([
    paint({ tint: [0.5, 0.014, 0.009], under: [0.13, 0.03, 0.025], rough: 0.33, metal: 0.3, chips: 0.12, seed: 5, grime: 0.09 }),
    plain([0.062, 0.056, 0.053], 0.5, 0.15, 31, 0.1),
    plain([0.02, 0.019, 0.019], 0.5, 0.15, 32, 0.12),
    plain([0.52, 0.5, 0.47], 0.26, 0.92, 33, 0.04, 0.4),
    plain([0.24, 0.235, 0.23], 0.32, 0.8, 34, 0.04),
    plain([0.36, 0.01, 0.008], 0.35, 0.4, 35, 0.04),
    plain([0.47, 0.29, 0.165], 0.62, 0, 36, 0.2, 0.15),
    plain([0.04, 0.038, 0.038], 0.85, 0, 37, 0.3),
    silverMesh(), rubber(),
    lamp([1, 0.96, 0.88], 0.95), lamp([1, 0.42, 0.04], 0.5), lamp([1, 0.03, 0.02], 0.8), lamp([0.55, 1, 0.75], 0.8),
    pane([0.02, 0.024, 0.027]),
    drawDecals(),
  ]);
  return { red, trim, black, silver, alloy, dish, leather, cloth, mesh, tire, beam, amber, tail, signal, glass: { ...glass, opacity: 0.4 }, decal };
}
