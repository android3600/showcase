// 오버추어 손잡이의 옆모습. 모양과 질감이 같은 자리에서 갈라지도록 함께 쓴다
import { clamp, mix, smooth } from './texture-tools.mjs';

/** 손잡이 질감이 덮는 범위 (그림의 화소) */
export const GRIP_SHEET = { left: 150, top: 380, width: 660, height: 660 };

/** [위치, 값] 목록 사이를 곧게 잇는다 */
export function along(points, at) {
  if (at <= points[0][0]) return points[0][1];
  const next = points.findIndex(([p]) => p >= at);
  if (next < 0) return points.at(-1)[1];
  const [[a, from], [b, to]] = [points[next - 1], points[next]];
  return mix(from, to, (at - a) / (b - a));
}

// 손가락 자리마다: 비스듬한 면의 위쪽과 아래쪽 모서리 [x, y], 그 아래 파인 곳의 뒤쪽 끝 [y, x]
const NOTCHES = [
  {
    top: [[428, 637], [579, 671]], bottom: [[428, 637], [463, 686], [493, 711], [529, 713], [549, 694], [579, 671]],
    rear: [[686, 463], [752, 434]],
  },
  {
    top: [[372, 751], [560, 775]], bottom: [[372, 751], [402, 807], [432, 828], [463, 829], [503, 797], [560, 800]],
    rear: [[800, 412], [880, 390]],
  },
  {
    top: [[335, 871], [514, 893]], bottom: [[335, 871], [362, 927], [382, 948], [407, 949], [443, 922], [514, 910]],
    rear: [[927, 362], [1004, 345]],
  },
];

/** 옆에서 본 한 점이 어느 면인지와, 그 자리가 파인 정도 (0~1) */
export function gripZone(px, py) {
  for (let i = 0; i < NOTCHES.length; i += 1) {
    const { top, bottom, rear } = NOTCHES[i];
    const [from, ridge] = [along(top, px), along(bottom, px)];
    if (px >= top[0][0] && py >= from && py < ridge) {
      return { zone: 'facet', depth: (1 - (py - from) / (ridge - from)) * smooth(px - top[0][0], 0, 75) * smooth(py - from, 0, 20) };
    }
    const end = i + 1 < NOTCHES.length ? along(NOTCHES[i + 1].top, px) : 1040;
    const inside = px - along(rear, py);
    if (py >= ridge && py < end && inside > 0) {
      return { zone: 'groove', depth: clamp((py - ridge) / (end - ridge)) * smooth(inside, 0, 20) };
    }
  }
  return { zone: 'body', depth: 0 };
}
