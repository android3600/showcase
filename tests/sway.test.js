import { describe, it, expect } from 'vitest';
import { swayAngle } from '../src/sway.js';

const DEG = Math.PI / 180;

describe('swayAngle', () => {
  it('정면에서 시작해 좌우 35도를 오간다', () => {
    expect(swayAngle(0)).toBeCloseTo(0);
    expect(swayAngle(3)).toBeCloseTo(35 * DEG);
    expect(swayAngle(9)).toBeCloseTo(-35 * DEG);
  });

  it('35도를 넘지 않는다', () => {
    for (let t = 0; t <= 24; t += 0.1) {
      expect(Math.abs(swayAngle(t))).toBeLessThanOrEqual(35 * DEG + 1e-9);
    }
  });
});
