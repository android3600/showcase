// 도살자의 클리버 표면 질감: 세로 골이 난 쇠에 마른 피가 튄 칼날, 잿빛 손잡이, 검은 받침
import sharp from 'sharp';
import { blood, cover, groundSteel } from './blade-tools.mjs';
import { coated } from './electric-baton-textures.mjs';
import { clamp, createRandom, mix, smooth } from './texture-tools.mjs';

const WIDTH = 2560;

/** 튄 피와 밝게 닳은 테두리를 그린 그림. 빨강이 피, 초록이 테두리다 */
async function drawMarks({ region, top, hole }) {
  const random = createRandom(77);
  const height = Math.round(((region.bottom - region.top) * WIDTH) / (region.right - region.left));
  const drop = (cx, cy, r) => {
    // 가장자리가 고르지 않은 방울
    const points = Array.from({ length: 22 }, (_, i) => {
      const [angle, reach] = [(i / 22) * 2 * Math.PI, r * (0.88 + 0.24 * random())];
      return `${cx + reach * Math.cos(angle)},${cy + reach * Math.sin(angle)}`;
    });
    return `<polygon points="${points.join(' ')}"/>`;
  };
  // 그림에서 눈에 띄는 방울과, 앞쪽 모서리 둘레에 흩뿌린 잔 방울
  const drops = [[302, 60.6, 2.6], [306, 60.2, 1.6], [310, 62, 1.9], [285.6, 72.4, 1.3], [290.6, 80, 1.7], [284.4, 86.6, 1.1], [281.4, 92, 1.5], [307, 96.6, 1.6], [320.4, 72, 1.3], [325, 89.4, 2.7], [325, 93.6, 2], [330.6, 80, 1], [335.6, 107.6, 1.4], [314.6, 97.4, 0.7]]
    .map((d) => drop(...d));
  for (let i = 0; i < 130; i += 1) {
    const [x, y] = [mix(278, 349, 1 - random() ** 1.7), mix(56, 138, random())];
    drops.push(drop(x, y, 0.15 + 0.6 * random() ** 4));
  }
  // 위에서 앞쪽 아래로 휘어 흐른 줄기
  const lines = [
    ['M309 50.5 C316 62 327 74 335 84 C340 96 343 104 349 113', 1.1], ['M314.6 53 C318 62 328 72 334.6 86', 1],
    ['M305 59 C313 64 318 66 319 70 C322 80 329 82 333 88', 0.8], ['M330 80 C329 92 332 98 331 104 C333 112 336 106 336.6 118', 1.3],
    ['M341 104 C337 112 340 122 336 130', 1.5], ['M289.6 58 L291.6 104', 0.45], ['M350 126 C344 134 336 136 326 141', 1.6],
  ].map(([d, width]) => `<path d="${d}" fill="none" stroke="#f00" stroke-width="${width}" stroke-linecap="round"/>`);
  const rim = `M${top.slice(1).map((p) => p.join(' ')).join(' L')}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="${region.left} ${region.top} ${region.right - region.left} ${region.bottom - region.top}">
    <rect x="0" y="0" width="400" height="200" fill="#000"/>
    <g fill="none" stroke="#0f0" style="mix-blend-mode:normal"><path d="${rim}" stroke-width="1.9"/><path d="M149.6 84 L149.6 140" stroke-width="2.2"/><circle cx="${hole[0]}" cy="${hole[1]}" r="${hole[2]}" stroke-width="1.7"/></g>
    <g fill="#f00">${drops.join('')}${lines.join('')}</g></svg>`;
  const { data, info } = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const at = (px, py, channel) => {
    const x = clamp(Math.floor(((px - region.left) / (region.right - region.left)) * info.width), 0, info.width - 1);
    const y = clamp(Math.floor(((py - region.top) / (region.bottom - region.top)) * info.height), 0, info.height - 1);
    return data[(y * info.width + x) * info.channels + channel] / 255;
  };
  return { splash: (px, py) => at(px, py, 0), rim: (px, py) => at(px, py, 1) };
}

/** 번진 피가 덮은 정도. 앞쪽은 짙고 손잡이 쪽은 흐리다 */
function smear(px, py, cloud) {
  const ragged = 26 * (cloud(15, 4, 8) - 0.5) + 15 * (cloud(3.4, 3, 33) - 0.5);
  const upper = mix(98, 113, smooth(px, 205, 300)) + ragged; // 얼룩의 윗선
  const main = smooth(px + ragged, 196, 226) * smooth(py, upper, upper + 1.6) * (1 - 0.75 * smooth(py + 0.6 * ragged, 136, 143));
  // 앞쪽 모서리에 피가 묻지 않고 남은 자리
  const bare = smooth(cloud(9, 3, 70), 0.55, 0.61) * smooth(px, 296, 312);
  // 손잡이 쪽의 흐릿한 붓자국
  const lick = smooth(px + 0.55 * (py - 100), 166, 180) * (1 - smooth(px - 0.4 * (py - 100), 186, 206)) * smooth(py + ragged, 96, 106) * (1 - smooth(py, 126, 138));
  return { main: main * (1 - bare), lick: lick * smooth(cloud(7, 3, 50), 0.4, 0.62) };
}

const buildBlade = ({ region, grind, edge }, marks) => groundSteel(region, { width: WIDTH, seed: 9, tint: [0.31, 0.33, 0.31], rough: 0.36, scratches: 210 }, ({ px, py, cloud, scratch }, base) => {
  const fine = cloud(1.8, 3, 90);
  const far = edge(px) - py; // 날 끝에서 올라온 거리
  const flat = 1 - smooth(py - grind(px), -0.2, 0.2);
  // 세로로 촘촘히 난 골
  const groove = flat * (0.5 - 0.5 * Math.cos((px / 1.9) * 2 * Math.PI)) ** 3;
  let s = { ...base, color: base.color.map((c) => c * (1 - 0.4 * groove)), height: base.height - 0.55 * groove, roughness: clamp(base.roughness + 0.12 * groove) };
  // 손잡이 쪽은 검푸른 막이 남아 어둡다
  const film = 1 - smooth(px + 30 * (cloud(24, 3) - 0.5), 205, 318);
  s = cover(s, clamp(0.72 * film * flat - 0.35 * scratch), { color: [0.05, 0.06, 0.055].map((c) => c * (1 - 0.35 * groove)), roughness: 0.46, metalness: 0.75, height: 0 });
  // 날 면에 남은 검은 칠. 앞으로 갈수록 벗겨진다
  const paint = (1 - flat) * (1 - smooth(px + 34 * (fine - 0.5) + 22 * (cloud(6, 3) - 0.5), 200, 236)) * (1 - 0.8 * scratch);
  s = cover(s, 0.95 * paint, { color: [0.012, 0.013, 0.013], roughness: 0.5, metalness: 0.2, height: 0.3 });
  // 모서리와 날 끝은 닳아서 밝다
  const worn = Math.max(0.6 * marks.rim(px, py) * smooth(fine, 0.25, 0.55), 0.7 * (1 - smooth(far + 1.6 * (fine - 0.5), 0.5, 1.5)));
  s = cover(s, worn, { color: [0.55, 0.57, 0.54], roughness: 0.3, metalness: 0.95 });

  const { main, lick } = smear(px, py, cloud);
  const front = smooth(px, 230, 320);
  s = cover(s, 0.42 * lick, blood(0.05));
  s = cover(s, main * mix(0.6, 0.88, front) * (1 - 0.25 * groove), blood(mix(0.25, 0.75, front) + 0.3 * (fine - 0.5)));
  return cover(s, 0.94 * marks.splash(px, py) * smooth(fine + 0.4 * cloud(5, 2, 21), 0.36, 0.52), blood(0.85));
});

export async function buildCleaverTextures(layout) {
  const marks = await drawMarks(layout);
  const [blade, grip, inlay, steel, black] = await Promise.all([
    buildBlade(layout, marks),
    coated({ tint: [0.07, 0.078, 0.076], rough: 0.55, metal: 0.1, grain: 0.25, wear: 0.4, seed: 15 }),
    coated({ tint: [0.036, 0.041, 0.04], rough: 0.62, metal: 0.05, grain: 0.35, wear: 0.3, seed: 27 }),
    coated({ tint: [0.42, 0.44, 0.42], rough: 0.3, metal: 0.93, grain: 0.04, wear: 0.6, seed: 39 }),
    coated({ tint: [0.011, 0.012, 0.012], rough: 0.42, metal: 0.3, grain: 0.1, wear: 0.35, seed: 47 }),
  ]);
  return { blade, grip, inlay, steel, black };
}
