// 둠 둠의 표면 질감: 핏빛으로 물든 고무, 그을린 검은 총열, 붉은 방아쇠, 가시 돋친 갱단 글씨
import { DECALS, decals, wornSteel } from './nova-textures.mjs';
import { matte, pebbles } from './nue-textures.mjs';
import { createRandom } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 노바의 각인 아래에 붉은 글씨를 더한 모음 */
export const DOOM_DECALS = { ...DECALS, gang: [0, 256, 1024, 640] };

// 폭 100, 높이 100 칸에 그린 뾰족한 글자
const LETTERS = {
  M: 'M6 108L14 4L48 62L82 -6L94 112', A: 'M2 112L46 -8L92 108M20 66H84', E: 'M88 2L16 10L10 96L94 104M12 52L72 46', L: 'M18 -14L10 98L92 108',
  S: 'M90 -4L24 14L18 44L82 60L78 92L4 110', T: 'M-6 12L104 2M50 -30L46 128', R: 'M10 114L16 4L84 18L78 48L18 58L94 118', O: 'M48 -6L88 50L50 108L10 52Z',
};

/** 한쪽 끝이 바늘처럼 가늘어지는 가시 */
const thorn = (x, y, dx, dy, width) => {
  const length = Math.hypot(dx, dy);
  const [nx, ny] = [(-dy / length) * width, (dx / length) * width];
  return `M${x + nx} ${y + ny}L${x + dx} ${y + dy}L${x - nx} ${y - ny}Z`;
};

/** 거친 붓으로 휘갈긴 갱단 이름. 글자마다 위아래로 가시와 흘러내린 자국이 돋는다. 직접 그렸고 게임 이미지는 쓰지 않는다 */
function gangScrawl() {
  const random = createRandom(666);
  const pitch = 106;
  const letters = [...'MAELSTROM'].map((letter, i) => {
    const tall = 1 + 0.16 * Math.abs(i - 4) / 4; // 양끝 글자가 조금 크다
    return `<path transform="translate(${40 + i * pitch} ${280 - 14 * tall}) scale(0.92 ${(1.35 * tall).toFixed(3)})" d="${LETTERS[letter]}"/>`;
  }).join('');
  const thorns = [];
  for (let i = 0; i < 64; i += 1) {
    const x = 30 + random() * 964;
    const middle = 1 - Math.abs(x - 512) / 512;
    const up = random() < 0.45;
    const reach = 40 + random() * (up ? 50 + 110 * middle : 130);
    thorns.push(thorn(x, up ? 300 : 390, (random() - 0.5) * 60, up ? -reach : reach, 3 + random() * 5));
  }
  // 가운데 솟은 거꾸로 선 십자 모양과 양옆 가시
  thorns.push(
    thorn(512, 330, 0, -318, 11), thorn(512, 330, 0, 262, 10), thorn(512, 150, -78, 22, 8), thorn(512, 150, 78, 22, 8), thorn(512, 210, -130, -44, 9), thorn(512, 210, 130, -44, 9),
    thorn(60, 420, -52, 150, 10), thorn(964, 420, 52, 150, 10), thorn(70, 270, -60, -96, 9), thorn(954, 270, 60, -96, 9),
  );
  return `<g transform="translate(0 ${DOOM_DECALS.gang[1]})"><g fill="none" stroke="#a3141c" stroke-width="15" stroke-linejoin="miter" stroke-miterlimit="8">${letters}</g>
    <path fill="#a3141c" d="${thorns.join('')}"/></g>`;
}

export async function buildDoomDoomTextures() {
  const [rubber, panel, frame, drum, steel, barrel, red, blood, dark, decal] = await Promise.all([
    pebbles(1.7), matte([0.062, 0.074, 0.073], 0.65, 81), matte([0.034, 0.031, 0.03], 0.7, 87), wornSteel(), plainMetal([0.44, 0.45, 0.47], 0.28, 88),
    plainMetal([0.075, 0.07, 0.075], 0.34, 89), plainMetal([0.42, 0.1, 0.13], 0.34, 84), plainMetal([0.19, 0.008, 0.01], 0.5, 90),
    plainMetal([0.035, 0.036, 0.04], 0.42, 86), decals(DOOM_DECALS.size, gangScrawl()),
  ]);
  return { rubber, panel, frame, drum, steel, barrel, red, blood, dark, decal };
}
