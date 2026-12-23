import { describe, it, expect } from 'vitest';
import { DURATION, entranceAt, SETTLED } from '../src/entrance.js';

describe('entranceAt', () => {
  it('어둡고 옆으로 돌아선 상태에서 시작한다', () => {
    const { edge, main, beam, turn, zoom } = entranceAt(0);
    expect([edge, main, beam]).toEqual([0, 0, 0]);
    expect(turn).toBeLessThan(-1);
    expect(zoom).toBeGreaterThan(1);
  });

  it('윤곽이 주 조명보다 먼저 드러난다', () => {
    const { edge, main } = entranceAt(0.55);
    expect(edge).toBeGreaterThan(0.5);
    expect(main).toBe(0);
  });

  it('모든 조명이 켜지고 정면을 본 채 끝난다', () => {
    expect(SETTLED.edge).toBe(1);
    expect(SETTLED.main).toBe(1);
    expect(SETTLED.beam).toBe(1);
    expect(SETTLED.turn).toBeCloseTo(0);
    expect(SETTLED.zoom).toBe(1);
  });

  it('밝기는 언제나 0과 1 사이이고, 도는 방향이 바뀌지 않는다', () => {
    let before = -Infinity;
    for (let t = 0; t <= DURATION + 1; t += 0.02) {
      const { edge, main, beam, turn } = entranceAt(t);
      for (const level of [edge, main, beam]) {
        expect(level).toBeGreaterThanOrEqual(0);
        expect(level).toBeLessThanOrEqual(1);
      }
      expect(turn).toBeGreaterThanOrEqual(before);
      before = turn;
    }
  });
});
