// 말로리안 암즈 3516 의 표면 질감: 거울 같은 은빛 덮개, 검은 몸체, 속이 비치는 듯한 붉은 손잡이, 각인
import sharp from 'sharp';
import { matte } from './nue-textures.mjs';
import { bake, clamp, layered, mix, scuffs } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 손잡이 그림이 덮는 범위 (그림의 화소): 왼쪽 위 모서리와 한 변의 길이 */
export const GRIP_SHEET = { left: 130, top: 200, size: 1000 };

/** 거울에 가깝게 닦은 은빛 강철 */
export async function polished() {
  const size = 1024;
  const scratch = await scuffs(size, 60, 35);
  return bake(size, size, 1, (x, y) => {
    const [u, v] = [x / size, y / size];
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const brushed = layered(u * 3, v * 160, 3, 3, 160);
    const s = scratch(x, y);
    const base = 0.92 + 0.06 * (cloud - 0.5) - 0.12 * s;
    return {
      color: [base, base * 0.995, base],
      ao: 1,
      roughness: clamp(0.2 + 0.12 * (cloud - 0.5) + 0.06 * (brushed - 0.5) + 0.1 * s),
      metalness: 0.78, // 어두운 무대에서도 희게 보이도록 조금 낮춘다
      height: 0.06 * brushed - 0.3 * s,
    };
  });
}

/** 가장자리는 붉고 안쪽은 검게 가라앉은 손잡이. 옆모습 윤곽을 따라 칠한다 */
async function lacquer(outline, holes) {
  const size = 1024;
  const path = (list) => `M${list.map((point) => point.join(' ')).join('L')}Z`;
  const { left, top, size: span } = GRIP_SHEET;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${left} ${top} ${span} ${span}">
    <defs>
      <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="13"/></filter>
      <filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="20"/></filter>
    </defs>
    <rect x="${left}" y="${top}" width="${span}" height="${span}" fill="#fff"/>
    <path d="${[outline, ...holes].map(path).join('')}" fill="#000" stroke="#fff" stroke-width="14" fill-rule="evenodd" filter="url(#soft)"/>
    <g filter="url(#glow)" fill="#fff">
      <ellipse cx="545" cy="418" rx="42" ry="34" opacity="0.8"/><ellipse cx="650" cy="400" rx="38" ry="70" opacity="0.75"/>
      <ellipse cx="560" cy="520" rx="110" ry="26" opacity="0.4"/><ellipse cx="500" cy="750" rx="34" ry="52" opacity="0.8"/>
    </g></svg>`;
  const { data, info } = await sharp(Buffer.from(svg)).greyscale().raw().toBuffer({ resolveWithObject: true });
  const scratch = await scuffs(size, 50, 51);
  return bake(size, size, 1, (x, y) => {
    const red = data[(y * info.width + x) * info.channels] / 255;
    const cloud = layered((x / size) * 9, (y / size) * 9, 4, 9, 9);
    const s = scratch(x, y);
    const glow = red * (0.85 + 0.3 * cloud);
    return {
      color: [mix(0.018, 0.3, glow) + 0.05 * s, mix(0.004, 0.008, glow) + 0.02 * s, mix(0.005, 0.014, glow) + 0.02 * s],
      ao: 1,
      roughness: clamp(0.3 + 0.14 * (cloud - 0.5) + 0.08 * s),
      metalness: 0.35,
      height: 0.12 * cloud - 0.3 * s,
    };
  });
}

/** 각인 모음에서 각 각인의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  size: 1024, maker: [0, 0, 1024, 128], model: [0, 128, 1024, 96], magazine: [0, 224, 1024, 128], seal: [0, 384, 256, 256],
  marks: [256, 384, 256, 128],
};

// 폭 60, 높이 80 칸에 그린 각진 글자
const LETTERS = {
  A: 'M0 80V0H60V80M0 46H60', I: 'M30 0V80', L: 'M0 0V80H60', M: 'M0 80V0H60V80M30 0V50', N: 'M0 80V0H60V80',
  O: 'M0 0H60V80H0Z', R: 'M0 80V0H60V44H0M32 44L60 80', S: 'M60 0H0V40H60V80H0',
  1: 'M14 0H32V80', 3: 'M0 0H60V80H0M12 40H60', 5: 'M60 0H0V38H60V80H0', 6: 'M60 0H0V80H60V38H0',
};

/** 글자를 획으로 그린다. 글꼴 파일을 쓰지 않으므로 어느 컴퓨터에서나 같게 나온다 */
export const write = (text, x, y, scale, width) => `<g transform="translate(${x} ${y}) scale(${scale})" stroke-width="${width}">${
  [...text].map((letter, i) => (LETTERS[letter] ? `<path transform="translate(${i * 88} 0)" d="${LETTERS[letter]}"/>` : '')).join('')}</g>`;

/** 덮개와 탄창의 각인. 모두 직접 그렸고 게임 이미지는 쓰지 않는다 */
function decals() {
  const dots = Array.from({ length: 12 }, (_, i) => {
    const [column, row] = [i % 4, Math.floor(i / 4)];
    return `<path d="M${18 + column * 44 + row * 8} ${32 + row * 30}h28"/>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECALS.size}" height="${DECALS.size}">
    <g fill="none" stroke-linejoin="miter" stroke-linecap="butt">
      <g stroke="#2b2024"><g stroke-width="14">${dots}</g>${write('MALORIAN', 226, 22, 1.08, 15)}</g>
      <g stroke="#5a5a60">${write('MALORIAN ARMS', 14, 144, 0.56, 13)}${write('3516', 760, 144, 0.56, 13)}</g>
      <g stroke="#8d9591">${write('MALORIAN', 20, 246, 1.05, 12)}</g>
      <g stroke="#7d868c"><circle cx="128" cy="512" r="112" stroke-width="12"/><circle cx="128" cy="512" r="82" stroke-width="5"/>
        <path d="M78 552V472L128 530L178 472V552" stroke-width="13"/></g>
      <g stroke="#6f7880" stroke-width="16"><path d="M276 420h84M276 456h84M400 420h84M400 456h84"/></g>
    </g></svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().webp({ quality: 90 }).toBuffer();
}

/** @param {number[][]} outline 손잡이 옆모습의 윤곽 @param {number[][][]} holes 손잡이에 뚫린 자리 */
export async function buildMalorianTextures(outline, holes) {
  const [chrome, frame, steel, dark, rail, grip, spur, decal] = await Promise.all([
    polished(), matte([0.075, 0.082, 0.094], 0.7, 23), matte([0.3, 0.35, 0.39], 0.95, 14),
    plainMetal([0.022, 0.022, 0.025], 0.4, 6), plainMetal([0.34, 0.36, 0.38], 0.28, 9),
    lacquer(outline, holes), plainMetal([0.72, 0.13, 0.12], 0.24, 17), decals(),
  ]);
  return { chrome, frame, steel, dark, rail, grip, spur, decal };
}
