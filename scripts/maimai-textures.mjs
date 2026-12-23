// 마이마이의 표면 질감: 바랜 겨자색 칠, 갈색 플라스틱, 짙은 유리, 등화와 붙임 딱지
import sharp from 'sharp';
import { coated } from './electric-baton-textures.mjs';
import { bake, clamp, layered, mix, noise, scuffs, smooth } from './texture-tools.mjs';

const SIZE = 1024;

/**
 * 오래 굴린 차의 칠: 얼룩, 잔 긁힘, 군데군데 벗겨진 자리. tint 는 색, 또는 자리(0~1)마다 색을 돌려주는 함수.
 * swell 은 겉면의 완만한 굴곡. 매끈하게 번들거리는 칠은 0 으로 두어야 빛 받은 자리에 네모 얼룩이 없다
 */
export async function paint({ tint, under, rough, metal, chips, seed, grime = 0.3, swell = 0.2 }) {
  const scratch = await scuffs(SIZE, 46, seed);
  return bake(SIZE, SIZE, 0.8, (x, y) => {
    const [u, v] = [x / SIZE, y / SIZE];
    const cloud = (f, octaves, shift) => layered(u * f + seed + shift, v * f + shift, octaves, f, f);
    const [blotch, stain, fine] = [cloud(4, 5, 10), cloud(9, 4, 40), cloud(70, 2, 80)];
    const chip = chips * smooth(cloud(34, 4, 120) + 0.2 * (fine - 0.5), 0.775, 0.8);
    const line = scratch(x, y) * smooth(stain, 0.4, 0.6);
    const dirt = grime * smooth(stain, 0.52, 0.78);
    const base = typeof tint === 'function' ? tint(u, v) : tint;
    const tone = 0.86 + 0.28 * blotch + 0.05 * (fine - 0.5);
    return {
      color: base.map((c, k) => mix(mix(c * tone, under[k], Math.max(chip, 0.45 * line)), [0.13, 0.085, 0.05][k], dirt)),
      ao: 1,
      roughness: clamp(rough + 0.14 * (blotch - 0.5) + 0.35 * dirt + 0.2 * chip),
      metalness: metal * (1 - dirt),
      height: swell * blotch - 1.1 * chip - 0.35 * line + (swell ? 0.05 * fine : 0),
    };
  });
}

/** 벌집처럼 촘촘한 구멍이 난 검은 그릴 */
const mesh = () => bake(512, 512, 2.2, (x, y) => {
  const [u, v] = [(x / 512) * 16, (y / 512) * 32];
  const row = Math.floor(v);
  const gap = Math.hypot(((u + (row % 2) / 2) % 1) - 0.5, ((v % 1) - 0.5) * 0.55);
  const bar = smooth(gap, 0.24, 0.36);
  const dust = layered((x / 512) * 6, (y / 512) * 6, 3, 6, 6);
  return { color: [0.05, 0.045, 0.04].map((c) => mix(0.004, c * (0.6 + 0.9 * dust), bar)), ao: 1, roughness: 0.62, metalness: 0.3, height: 1.4 * bar };
});

/** 옆면에 잔 골이 난 타이어 고무 */
export const rubber = () => bake(512, 512, 1.4, (x, y) => {
  const [u, v] = [x / 512, y / 512];
  const dust = layered(u * 8, v * 8, 4, 8, 8);
  const grain = noise(u * 120, v * 120, 120, 120);
  return { color: [0.021, 0.02, 0.019].map((c, k) => mix(c, [0.09, 0.075, 0.06][k], 0.45 * smooth(dust, 0.45, 0.8))), ao: 1, roughness: 0.86, metalness: 0, height: 0.3 * grain };
});

/** 옅게 먼지가 앉은 유리 */
export const pane = (color = [0.012, 0.015, 0.018]) => bake(512, 512, 0, (x, y) => {
  const dust = layered((x / 512) * 3, (y / 512) * 3, 5, 3, 3);
  return { color, ao: 1, roughness: 0.07 + 0.14 * dust, metalness: 0, height: 0 };
});

/** 켜진 등. 골이 진 렌즈 뒤에서 빛이 난다 */
export async function lamp(color, level, body = 0.5) {
  const base = await bake(256, 256, 1.6, (x, y) => ({
    color: color.map((c) => 0.04 + body * c), ao: 1, roughness: 0.2, metalness: 0,
    height: 0.6 * Math.abs(Math.sin((x / 256) * 16 * Math.PI)) + 0.2 * Math.abs(Math.sin((y / 256) * 8 * Math.PI)),
  }));
  const lit = await bake(256, 256, 1, (x) => ({
    color: color.map((c) => level * c * (0.65 + 0.35 * Math.abs(Math.sin((x / 256) * 16 * Math.PI)))), ao: 1, roughness: 1, metalness: 0, height: 0,
  }));
  return { ...base, glow: lit.color };
}

/** 이름표와 번호판, 스티커. 글자와 그림은 모두 새로 그렸다 */
export const SHEET = {
  size: 1024,
  logo: [0, 0, 256, 170], badge: [256, 0, 420, 110], plate: [0, 180, 400, 250], recycle: [700, 0, 150, 150],
  caution: [420, 180, 260, 150], stamp: [700, 180, 150, 210], small: [420, 350, 260, 60], meter: [0, 450, 400, 200],
};

function drawDecals() {
  const mark = (color) => `<g fill="${color}"><path d="M20 150 L98 20 L124 20 L60 150Z"/><path d="M74 150 L122 62 L134 62 L182 150 L150 150 L128 104 L104 150Z"/><path d="M132 20 L158 20 L236 150 L196 150Z"/></g>`;
  const at = ([left, top], body) => `<g transform="translate(${left} ${top})">${body}</g>`;
  const arrow = '<path d="M75 14 L104 62 L88 62 L88 70 L62 70 L62 62 L46 62Z"/>';
  const bars = Array.from({ length: 22 }, (_, i) => `<rect x="${60 + i * 13}" y="112" width="${[7, 4, 9, 5][(i * 7) % 4]}" height="${84 + ((i * 5) % 3) * 8}"/>`).join('');
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" font-family="DejaVu Sans, sans-serif" font-weight="bold">
    ${at(SHEET.logo, mark('#a89a86'))}
    ${at(SHEET.badge, '<rect x="4" y="4" width="412" height="102" rx="10" fill="#0c0b0a"/><text x="210" y="78" font-size="66" letter-spacing="6" text-anchor="middle" fill="#d8d3c4">MAIMAI</text>')}
    ${at(SHEET.plate, `<rect x="2" y="2" width="396" height="246" rx="14" fill="#d9e4e6"/><rect x="2" y="2" width="396" height="74" rx="14" fill="#2f86a8"/><rect x="2" y="50" width="396" height="30" fill="#d9e4e6"/><rect x="2" y="214" width="396" height="34" rx="12" fill="#2f86a8"/>
      <text x="24" y="50" font-size="46" fill="#eef6f6">NC</text><rect x="250" y="18" width="120" height="22" fill="#eef6f6" opacity="0.8"/>
      <text x="200" y="104" font-size="26" text-anchor="middle" fill="#1d3a48">NIGHT CITY</text><g fill="#10222c">${bars}</g><g fill="#6b5a45" opacity="0.35"><circle cx="90" cy="150" r="46"/><circle cx="330" cy="205" r="40"/></g>`)}
    ${at(SHEET.recycle, `<g fill="#e4dcc4" opacity="0.85"><g transform="translate(19 0) scale(0.75)">${arrow}</g><g transform="translate(-8 74) scale(0.7)">${arrow}</g><g transform="translate(54 74) scale(0.7)">${arrow}</g></g>`)}
    ${at(SHEET.caution, '<rect width="260" height="150" rx="16" fill="#b9331f"/><text x="130" y="66" font-size="44" text-anchor="middle" fill="#f4e9dc">DANGER</text><rect x="24" y="88" width="212" height="12" fill="#f4e9dc"/><rect x="24" y="114" width="150" height="12" fill="#f4e9dc"/>')}
    ${at(SHEET.stamp, '<g fill="#dcd9d0"><text x="75" y="78" font-size="84" text-anchor="middle">IE</text><rect x="12" y="96" width="126" height="10"/><rect x="12" y="116" width="58" height="80"/><rect x="82" y="116" width="56" height="34"/><rect x="82" y="160" width="56" height="36"/></g>')}
    ${at(SHEET.small, '<text x="4" y="44" font-size="38" letter-spacing="4" fill="#d6cdbb">MAKIGAI</text>')}
    ${at(SHEET.meter, '<rect width="400" height="200" rx="14" fill="#08161a"/><g fill="#53d6c9"><text x="30" y="110" font-size="84">000</text><text x="230" y="110" font-size="34">KM/H</text><rect x="30" y="140" width="330" height="10"/><rect x="30" y="164" width="190" height="10" fill="#d9a441"/></g>')}
  </svg>`)).webp({ quality: 92 }).toBuffer();
}

/** 작은 부품의 질감은 줄여서 파일 크기를 아낀다 */
export async function shrink(images) {
  const small = Object.entries(images).map(async ([name, image]) => [name, await sharp(image).resize(448, 448).webp({ quality: 86, smartSubsample: true }).toBuffer()]);
  return Object.fromEntries(await Promise.all(small));
}

export async function buildMaimaiTextures() {
  const plain = async (tint, rough, metal, seed, grain = 0.08, wear = 0.35) => shrink(await coated({ tint, rough, metal, grain, wear, seed }));
  const [yellow, brown, trim, black, white, brass, rim, chrome, seat, cloth, copper, wire, blue, grille, tire, amber, red, clear, glass, decal] = await Promise.all([
    paint({ tint: [0.5, 0.33, 0.06], under: [0.2, 0.15, 0.1], rough: 0.5, metal: 0.08, chips: 0.75, seed: 3 }),
    paint({ tint: [0.15, 0.105, 0.077], under: [0.055, 0.042, 0.035], rough: 0.42, metal: 0.45, chips: 0.6, seed: 8 }),
    plain([0.05, 0.039, 0.037], 0.5, 0.1, 11, 0.1),
    plain([0.018, 0.017, 0.017], 0.52, 0.15, 12, 0.12),
    plain([0.62, 0.59, 0.52], 0.42, 0.05, 13),
    plain([0.42, 0.3, 0.15], 0.27, 0.92, 14, 0.04, 0.5),
    plain([0.095, 0.072, 0.058], 0.34, 0.8, 15, 0.05, 0.5),
    plain([0.4, 0.4, 0.4], 0.28, 0.9, 16, 0.04),
    plain([0.11, 0.075, 0.05], 0.75, 0, 17, 0.3),
    plain([0.045, 0.042, 0.04], 0.9, 0, 18, 0.35),
    plain([0.42, 0.13, 0.06], 0.35, 0.85, 19),
    plain([0.42, 0.03, 0.018], 0.5, 0, 20),
    plain([0.12, 0.17, 0.23], 0.36, 0.3, 21, 0.05),
    mesh(), rubber(),
    lamp([1, 0.42, 0.04], 0.75), lamp([1, 0.03, 0.02], 0.8), lamp([0.8, 0.86, 0.9], 0.08, 0.2),
    pane(),
    drawDecals(),
  ]);
  return { yellow, brown, trim, black, white, brass, rim, chrome, seat, cloth, copper, wire, blue, grille, tire, amber, red, clear, glass: { ...glass, opacity: 0.78 }, decal };
}
