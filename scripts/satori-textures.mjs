// 사토리의 표면 질감: 물결 담금질 무늬가 있는 칼날, 가오리 가죽 위에 엇갈려 감은 회색 끈
import { cover } from './blade-tools.mjs';
import { katanaSteel } from './katana-tools.mjs';
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, smooth } from './texture-tools.mjs';

const PITCH = 6.2; // 끈이 엇갈리는 간격 (화소)
const WIDTH = 0.66; // 간격에서 끈이 차지하는 비율

/**
 * 손잡이의 한 자리에 감긴 끈
 * @param {number} px 화소 x
 * @param {number} turn 옆면 가운데에서 시작한 바퀴 수 (0~1)
 * @returns {{ height: number, across: number }} height 는 가죽에서 돋은 높이(0~1), across 는 끈 가운데에서 떨어진 정도(-1~1)
 */
export function cordAt(px, turn) {
  const cords = [-2, 2].map((lean) => {
    const at = px / PITCH + lean * turn;
    const across = (2 * (at - Math.round(at))) / WIDTH;
    return { across, flat: clamp(1 - Math.abs(across) ** 5), over: Math.round(at) };
  });
  // 끈 두 가닥이 번갈아 위로 올라온다
  const first = ((cords[0].over % 2) + 2) % 2 === 0;
  const lifted = cords.map((cord, i) => ({ ...cord, height: cord.flat * ((i === 0) === first ? 1 : 0.68) }));
  return lifted[0].height >= lifted[1].height ? lifted[0] : lifted[1];
}

/** 손잡이 한 바퀴를 펴 놓은 질감 */
function buildGrip({ left, right }) {
  const [w, h] = [2048, 1024];
  return bake(w, h, 1.6, (x, y) => {
    const [px, turn] = [mix(left, right, (x + 0.5) / w), (y + 0.5) / h];
    const { height, across } = cordAt(px, turn);
    const cloud = layered(px / 9, turn * 6, 4, 0, 6);
    if (height > 0.12) {
      const strand = 0.5 + 0.5 * Math.cos(across * Math.PI * 6); // 끈을 이루는 가는 올
      const weave = noise(px * 9, turn * 420, 0, 420);
      const tone = (0.62 + 0.5 * cloud) * (0.72 + 0.28 * strand) * mix(0.45, 1, smooth(height, 0.1, 0.75)) * (0.85 + 0.3 * weave);
      return { color: [0.115, 0.117, 0.119].map((c) => c * tone), ao: 1, roughness: 0.82, metalness: 0, height: 0.5 * strand + 0.4 * weave };
    }
    const bead = smooth(noise(px * 4.2, turn * 130, 0, 130), 0.3, 0.75); // 가오리 가죽의 알갱이
    return { color: [0.27, 0.27, 0.255].map((c) => c * (0.35 + 0.6 * bead)), ao: 1, roughness: 0.5, metalness: 0, height: 0.9 * bead };
  });
}

/** 날을 따라 물결치는 담금질 무늬의 높이 (날 끝에서 화소) */
const wave = (px) => 2.5 + 0.75 * Math.sin(px * 0.47) + 0.5 * Math.sin(px * 0.83 + 1.3) + 1.1 * (noise(px * 0.21 + 7, 3) - 0.5);

function temper(s, { px, far, cloud }) {
  const line = far - wave(px) - 0.7 * (cloud(1.3, 3, 60) - 0.5);
  const white = 1 - smooth(line, -0.5, 0.35);
  const rim = 1 - smooth(Math.abs(line), 0.05, 0.4);
  const hardened = cover(s, 0.55 * white, { color: [0.72, 0.72, 0.71], roughness: 0.4, metalness: 0.9 });
  return cover(hardened, 0.5 * rim, { color: [0.86, 0.86, 0.85], roughness: 0.34, metalness: 0.92 });
}

export async function buildSatoriTextures({ lines, region, grip }) {
  const [blade, cords, black, silver, collar] = await Promise.all([
    katanaSteel(lines, region, { tint: [0.36, 0.365, 0.365], rough: 0.24, metal: 0.95, seed: 9, scratches: 30, calm: 0.5, keen: [0.8, 0.8, 0.79], hone: 0.5, temper }),
    buildGrip(grip), satin([0.022, 0.023, 0.024], 0.6, 0.42, 71), satin([0.6, 0.6, 0.58], 1, 0.28, 72), satin([0.075, 0.072, 0.045], 0.8, 0.42, 73),
  ]);
  return { blade, grip: cords, black, silver, collar };
}
