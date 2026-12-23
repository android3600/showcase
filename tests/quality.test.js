import { describe, it, expect } from 'vitest';
import { createResolutionGuard, pickQualityTier } from '../src/quality.js';

describe('pickQualityTier', () => {
  it.each([
    [1280, false, 'high'],
    [390, true, 'low'],
    [600, false, 'low'],
    [1280, true, 'low'],
  ])('폭 %i, 터치 %s → %s', (width, coarsePointer, tier) => {
    expect(pickQualityTier({ width, coarsePointer })).toBe(tier);
  });
});

describe('createResolutionGuard', () => {
  /** 해상도 배율에 따라 걸리는 시간을 흉내 내며 여러 장면을 그린다 */
  function run(frameTime, frames = 600) {
    const scales = [];
    let scale = 1;
    const guard = createResolutionGuard((value) => scales.push(scale = value));
    for (let i = 0; i < frames; i += 1) guard(frameTime(scale, i));
    return scales;
  }

  it('부드러우면 그대로 두고, 가끔 멈칫하는 것은 넘긴다', () => {
    expect(run((_, i) => (i % 20 === 0 ? 0.3 : 1 / 60))).toEqual([]);
  });

  it('부드러워질 때까지만 낮춘다', () => {
    expect(run((scale) => (scale < 1 ? 1 / 50 : 1 / 30))).toEqual([0.8]);
    expect(run((scale) => scale ** 2 / 15)).toEqual([0.8, 0.65]);
  });

  it('낮춰도 빨라지지 않으면 원래 화질로 되돌리고 그만둔다', () => {
    expect(run(() => 1 / 30)).toEqual([0.8, 1]);
  });
});
