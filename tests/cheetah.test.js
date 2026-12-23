import { describe, it, expect } from 'vitest';
import { buildCheetahParts } from '../scripts/make-cheetah.mjs';

const parts = buildCheetahParts();

describe('buildCheetahParts', () => {
  it('몸체와 슬라이드가 표범 무늬를 함께 쓴다', () => {
    const painted = parts.filter((p) => p.material.surface === 'paint').map((p) => p.name);
    expect(painted).toEqual(['frame', 'slide']);
  });

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    let triangles = 0;
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) {
        expect([...geometry.getAttribute(key).array].every(Number.isFinite)).toBe(true);
      }
      triangles += geometry.getAttribute('position').count / 3;
    }
    expect(triangles).toBeLessThan(100000);
  });
});
