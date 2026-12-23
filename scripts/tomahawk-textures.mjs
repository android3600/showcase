// 토마호크 계열의 표면 질감: 빗금이 든 검은 손잡이, 검게 물들인 쇠 머리와 갈아 낸 날
import sharp from 'sharp';
import { blend, drawMask, polygon } from './axe-tools.mjs';
import { blood, cover, groundSteel } from './blade-tools.mjs';
import { coated } from './electric-baton-textures.mjs';
import { bake, clamp, layered, noise, smooth } from './texture-tools.mjs';

/** 비스듬한 골이 나란히 난 손잡이. paint 는 손잡이 위에 흰 칠로 그릴 SVG 조각 */
async function ribbed({ gripRegion: region, grip }, { seed, paint = '' }) {
  const WIDTH = 2560;
  const scale = WIDTH / (region.right - region.left);
  const height = Math.round((region.bottom - region.top) * scale);
  const [rim, white] = await Promise.all([
    drawMask(region, WIDTH, polygon(grip, 'fill="none" stroke="#fff" stroke-width="4"'), 0.5),
    drawMask(region, WIDTH, paint, 0.12),
  ]);
  return bake(WIDTH, height, 1.3, (x, y) => {
    const [px, py] = [region.left + (x + 0.5) / scale, region.top + (y + 0.5) / scale];
    const cloud = (size, octaves, shift = 0) => layered(px / size + seed + shift, py / size + shift, octaves);
    const [blotch, fine] = [cloud(20, 4, 20), cloud(1.6, 3, 60)];
    const edge = rim(px, py);
    // 오른쪽 위로 올라가는 골. 사이마다 가는 실이 지난다
    const across = (px + py * 1.05) / 6.2 + 0.05 * (blotch - 0.5);
    const wave = 0.5 + 0.5 * Math.sin(across * 2 * Math.PI);
    const ridge = smooth(wave, 0.34, 0.72) * (1 - 0.85 * edge);
    const thread = 0.5 + 0.5 * Math.sin((px - py) * 7.5);
    const bead = noise(px * 9, py * 9);
    const wear = ridge * smooth(cloud(7, 4, 90), 0.5, 0.75);
    const tone = 0.7 + 0.45 * blotch + 0.18 * (fine - 0.5);
    const drawn = white(px, py) * smooth(fine + 0.55 * (blotch - 0.3), 0.18, 0.36);
    const color = blend([0.019, 0.022, 0.021], [0.052, 0.061, 0.056], 0.75 * ridge + 0.25 * wear).map((c) => c * tone * (0.9 + 0.2 * thread * ridge));
    return {
      color: blend(color, [0.62, 0.62, 0.58], 0.92 * drawn),
      ao: 1,
      roughness: clamp(0.62 - 0.14 * ridge - 0.08 * wear + 0.16 * (blotch - 0.5) + 0.06 * bead),
      metalness: 0.06 * (1 - drawn),
      height: ridge + 0.16 * thread * ridge + 0.14 * bead + 0.25 * drawn,
    };
  });
}

/**
 * 머리의 쇠. 깎은 면마다 밝기와 결이 다르다
 * @param {{ steel: number[], ground: number[], front: number[], rust: number, blood: number, seed: number }} look
 *   steel 은 몸통, ground 는 아래 날, front 는 앞쪽 날의 색, rust 는 녹, blood 는 날에 묻은 피의 양
 */
async function headSteel({ headRegion: region, crease, edge }, look) {
  const facet = (name) => drawMask(region, 1024, polygon([...crease[name], ...edge[name].toReversed()], 'fill="#fff"'));
  const [bottom, front, back, keen] = await Promise.all([facet('bottom'), facet('front'), facet('back'),
    drawMask(region, 1024, `<polyline points="${edge.bottom.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="2.4"/>`, 0.4)]);
  return groundSteel(region, { width: 1536, seed: look.seed, tint: look.steel, rough: 0.46, scratches: 150 }, ({ px, py, cloud, scratch }, base) => {
    const [fine, patch] = [cloud(1.8, 3, 60), cloud(11, 4, 100)];
    const metal = (color, roughness) => ({ color, roughness, metalness: 0.93 });
    let s = { ...base, metalness: 0.7 };
    const lower = bottom(px, py);
    s = cover(s, lower, metal(look.ground.map((c) => c * (0.75 + 0.5 * patch)), 0.36 + 0.12 * fine));
    s = cover(s, 0.9 * front(px, py), metal(look.front.map((c) => c * (0.8 + 0.35 * patch)), 0.26));
    // 녹은 갈지 않은 면에 많다
    const rust = clamp(look.rust * (0.6 + 0.7 * smooth(patch, 0.35, 0.65)) * (1 - 0.7 * front(px, py)) + 0.3 * look.rust * (fine - 0.5));
    s = cover(s, rust, { color: [0.105, 0.046, 0.033], roughness: 0.66, metalness: 0.25, height: 0.2 });
    s = cover(s, 0.75 * back(px, py), metal([0.05, 0.052, 0.045], 0.42));
    // 날에 묻은 피는 끝으로 갈수록 짙고 군데군데 끊긴다
    const wet = lower * look.blood * smooth(patch + 0.5 * (fine - 0.5) + 0.45 * (look.blood - 0.5) + 0.012 * (py - 146), 0.44, 0.62);
    s = cover(s, clamp(wet), blood(0.25 + 0.5 * fine));
    s = cover(s, clamp(0.85 * keen(px, py) * (0.5 + fine) - 0.3 * wet), metal([0.6, 0.57, 0.53], 0.24));
    return cover(s, 0.35 * scratch, metal([0.4, 0.4, 0.38], 0.32));
  });
}

/** 머리 옆면에 세로로 흐리게 새긴 글자 */
function drawMark({ size, mark: [left, top, width, height] }) {
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <g fill="#c9cbc4" fill-opacity="0.5" font-family="DejaVu Sans, sans-serif" font-weight="bold">
      <text x="${left + 14}" y="${top + height * 0.46}" font-size="42" letter-spacing="9">TOMAHAWK</text>
      <rect x="${left + 14}" y="${top + height * 0.58}" width="${width - 150}" height="4"/>
      <text x="${left + 14}" y="${top + height * 0.9}" font-size="22" letter-spacing="6">BREACHING TOOL</text></g></svg>`)).webp({ quality: 90 }).toBuffer();
}

/** look 은 `headSteel` 의 값에 tang(통쇠 색)과 paint(손잡이의 흰 칠)를 더한 것 */
export async function buildTomahawkTextures(layout, look) {
  const { seed } = look;
  const [grip, tang, head, black, steel, screw, decal] = await Promise.all([
    ribbed(layout, look),
    coated({ tint: look.tang ?? [0.088, 0.09, 0.086], rough: 0.48, metal: 0.6, grain: 0.08, wear: 0.4, seed: seed + 1 }),
    headSteel(layout, look),
    coated({ tint: [0.032, 0.034, 0.033], rough: 0.5, metal: 0.25, grain: 0.14, wear: 0.4, seed: seed + 2 }),
    coated({ tint: [0.4, 0.4, 0.38], rough: 0.32, metal: 0.92, grain: 0.05, wear: 0.4, seed: seed + 3 }),
    coated({ tint: [0.16, 0.165, 0.155], rough: 0.4, metal: 0.85, grain: 0.05, wear: 0.5, seed: seed + 4 }),
    drawMark(layout.sheet),
  ]);
  return { grip, tang, head, black, steel, screw, decal };
}
