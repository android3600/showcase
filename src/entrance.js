// 등장 연출: 어둠 속에서 윤곽이 먼저 드러나고, 조명이 켜지며 무기가 돌아 나온다

export const DURATION = 2.8; // 초
const START_ANGLE = (-65 * Math.PI) / 180; // 옆으로 돌아선 각도에서 시작한다
export const LAMP_ON = 0.6; // 조명이 켜지는 때. 글도 이때부터 떠오른다

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));

/** 켜질 때 한 번 깜빡이고 서서히 밝아지는 조명 (0~1) */
function lamp(t) {
  const blink = 0.45 * smooth(t / 0.06) * (1 - smooth((t - 0.08) / 0.1));
  return Math.max(blink, smooth((t - 0.2) / 1.1));
}

/**
 * @param {number} t 시작한 뒤 지난 시간(초)
 * @returns {{ edge: number, main: number, beam: number, turn: number, zoom: number }}
 *   edge 테두리 조명, main 주 조명, beam 빛기둥의 밝기 (0~1), turn 정면에서 벗어난 각도, zoom 거리 배율
 */
export function entranceAt(t) {
  const left = (1 - clamp(t / DURATION)) ** 2;
  return {
    edge: smooth(t / 0.8),
    main: lamp(t - LAMP_ON - 0.05),
    beam: lamp(t - LAMP_ON),
    turn: left * START_ANGLE,
    zoom: 1 + 0.16 * left,
  };
}

/** 연출이 끝난 평소 상태 */
export const SETTLED = entranceAt(DURATION);
