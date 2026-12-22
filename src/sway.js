// 자동 전시: 가만히 둘 때 좌우로 천천히 왕복하는 각도

export const AMPLITUDE = (35 * Math.PI) / 180;
export const PERIOD = 12;

/** 시작 후 지난 시간(초)에 해당하는 좌우 각도(라디안) */
export function swayAngle(seconds) {
  return AMPLITUDE * Math.sin((2 * Math.PI * seconds) / PERIOD);
}
