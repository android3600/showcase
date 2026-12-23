import { describe, it, expect } from 'vitest';
import { buildXmod2Parts } from '../scripts/make-lexington-xmod2.mjs';
import { buildRaygunParts } from '../scripts/make-raygun.mjs';
import { buildRookParts } from '../scripts/make-rook.mjs';
import { buildRaygunTextures } from '../scripts/raygun-textures.mjs';
import { buildRookTextures } from '../scripts/rook-textures.mjs';
import { buildXmod2Textures } from '../scripts/xmod2-textures.mjs';

describe.each([
  ['렉싱턴 X-MOD2', buildXmod2Parts, buildXmod2Textures],
  ['룩', buildRookParts, buildRookTextures],
  ['AR 레이건 슈프림 9000', buildRaygunParts, buildRaygunTextures],
])('%s', (_, build, buildTextures) => {
  const parts = build();

  it('부품마다 칠할 질감이 있다', async () => {
    const surfaces = new Set(parts.map((p) => p.material.surface));
    surfaces.delete('void'); // 구멍 속은 질감 없이 검정이다
    expect(Object.keys(await buildTextures())).toEqual(expect.arrayContaining([...surfaces]));
  }, 60000);

  it('값이 정상이고 면 수가 지나치게 많지 않다', () => {
    for (const { geometry } of parts) {
      for (const key of ['position', 'normal', 'uv']) {
        expect([...geometry.getAttribute(key).array].every(Number.isFinite)).toBe(true);
      }
    }
    const triangles = parts.reduce((sum, p) => sum + p.geometry.getAttribute('position').count / 3, 0);
    expect(triangles).toBeLessThan(100000);
  });
});
