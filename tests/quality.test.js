import { describe, it, expect } from 'vitest';
import { pickQualityTier } from '../src/quality.js';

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
