// 센코 LX 의 표면 질감: 직물 결 위에 둥근 무늬를 찍은 가죽, 검은 옻칠, 은빛 모서리
import { satin } from './tamayura-textures.mjs';
import { bake, clamp, layered, mix, noise, smooth } from './texture-tools.mjs';
import { plainMetal } from './unity-textures.mjs';

/** 무늬 한 장이 덮는 길이(화소). 무늬는 가로 4번, 세로 7번 되풀이되어 이음매가 없다 */
export const MONOGRAM_TILE = 150;
const [COLUMNS, ROWS] = [4, 7];

/** 원 안에 굵은 기둥과 가는 기둥을 세운 무늬. 직접 그렸고 게임 이미지는 쓰지 않는다. 잉크가 묻은 정도(0~1) */
function emblem(dx, dy) {
  const line = (distance, half) => 1 - smooth(Math.abs(distance), half - 0.12, half + 0.18);
  const r = Math.hypot(dx, dy);
  const bars = Math.max(line(dx - 0.9, 1.35), line(dx + 2, 0.4)) * (1 - smooth(r, 5, 5.5));
  return Math.max(line(r - 5.6, 0.5), bars);
}

/** 명품 가방처럼 무늬를 찍은 가죽. cloth 는 바탕색, ink 는 무늬색 */
export function monogram({ cloth, ink }) {
  const size = 1024;
  const [w, h] = [MONOGRAM_TILE / COLUMNS, MONOGRAM_TILE / ROWS];
  // 가장 가까운 무늬 중심까지의 거리. 한 줄 걸러 반 칸씩 어긋난다
  const offset = (v, period) => ((((v + period / 2) % period) + period) % period) - period / 2;
  const print = (px, py) => Math.max(
    emblem(offset(px - 8.5, w), offset(py - 17.2, h)),
    emblem(offset(px - 8.5 - w / 2, w), offset(py - 17.2 - h / 2, h)),
  );
  return bake(size, size, 1.5, (x, y) => {
    const [u, v] = [x / size, y / size];
    // 비스듬히 엮인 실
    const [a, b] = [u * 44 + v * 72, u * 44 - v * 72];
    const weave = Math.abs(Math.sin(a * Math.PI) * Math.sin(b * Math.PI));
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const grain = noise(u * 256, v * 256, 256, 256);
    const mark = print(u * MONOGRAM_TILE, v * MONOGRAM_TILE);
    const tone = (0.62 + 0.62 * weave) * (0.88 + 0.24 * cloud);
    return {
      color: cloth.map((c, i) => mix(c * tone, ink[i] * (0.8 + 0.3 * weave), 0.92 * mark)),
      ao: 1,
      roughness: clamp(0.56 - 0.1 * weave + 0.08 * (cloud - 0.5) - 0.06 * mark),
      metalness: 0.05,
      height: 1.5 * weave + 0.15 * grain - 0.9 * mark,
    };
  });
}

export async function buildSenkoTextures() {
  const [leather, lacquer, frame, dark, edge, bright, red] = await Promise.all([
    monogram({ cloth: [0.088, 0.09, 0.076], ink: [0.01, 0.012, 0.007] }),
    satin([0.03, 0.031, 0.029], 0.55, 0.2, 81),
    satin([0.05, 0.051, 0.052], 0.6, 0.36, 82),
    plainMetal([0.014, 0.014, 0.015], 0.42, 83),
    plainMetal([0.13, 0.13, 0.127], 0.3, 84),
    plainMetal([0.62, 0.62, 0.59], 0.24, 85),
    plainMetal([0.5, 0.018, 0.04], 0.2, 86),
  ]);
  return { leather, lacquer, frame, dark, edge, bright, red };
}
