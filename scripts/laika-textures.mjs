// 라이카의 표면 질감: 주황 칠, 네모 돌기가 줄지은 주황 손잡이, 닳은 쇠
import { bakelite, chippedPaint, common, wornMetal } from './burya-textures.mjs';
import { matte } from './nue-textures.mjs';
import { smooth } from './texture-tools.mjs';

const ORANGE = [0.36, 0.075, 0.022];

/** 가로세로로 줄지은 낮은 네모 돌기 */
function studs(u, v) {
  const edge = (t) => 0.5 - Math.abs((((t % 1) + 1) % 1) - 0.5);
  return smooth(Math.min(edge(u * 18), edge(v * 14)), 0.12, 0.24) * 0.7;
}

export async function buildLaikaTextures() {
  const [grip, shell, strap, body, drum, frame, rest] = await Promise.all([
    bakelite(ORANGE.map((c) => c * 0.9), studs), chippedPaint(ORANGE, 144), chippedPaint([0.42, 0.13, 0.06], 145), wornMetal([0.17, 0.178, 0.185], 146),
    wornMetal([0.15, 0.172, 0.168], 147, 0.8), matte([0.045, 0.049, 0.052], 0.65, 148), common(),
  ]);
  return { grip, shell, strap, body, drum, frame, ...rest };
}
