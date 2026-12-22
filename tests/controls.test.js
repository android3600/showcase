import { describe, it, expect } from 'vitest';
import { fitDistance, maxPolarFor } from '../src/controls.js';

const DEG = Math.PI / 180;

describe('fitDistance', () => {
  it('넓은 화면에서는 모델이 세로의 70% 를 차지한다', () => {
    const d = fitDistance(30, 16 / 9, 2);
    expect(2 / (2 * d * Math.tan(15 * DEG))).toBeCloseTo(0.7);
  });

  it('폰 세로 화면에서는 폭이 넓은 모델일수록 멀어진다', () => {
    const phone = 375 / 812;
    expect(fitDistance(30, phone, 2)).toBeGreaterThan(fitDistance(30, phone, 0.6));
    expect(2 / (2 * fitDistance(30, phone, 2) * Math.tan(15 * DEG) * phone)).toBeCloseTo(0.85);
  });
});

describe('maxPolarFor', () => {
  it('어느 거리에서도 카메라가 바닥 위에 있다', () => {
    for (const distance of [2, 5, 13]) {
      const polar = maxPolarFor(1, distance);
      expect(1 + distance * Math.cos(polar)).toBeGreaterThan(0);
      expect(polar).toBeLessThanOrEqual(110 * DEG);
    }
  });
});
