// 겐지로의 표면 질감: 묵직한 금빛, 비스듬한 결이 든 흰 몸체, 검은 금빛 탄창. 나머지는 유키무라와 같다
import { bake, clamp, layered } from './texture-tools.mjs';
import { satin } from './tamayura-textures.mjs';
import { plainMetal } from './unity-textures.mjs';
import { buildYukimuraTextures, decals } from './yukimura-textures.mjs';

/** 뒤 위에서 앞 아래로 비스듬한 결이 난 흰 껍데기 */
function striped() {
  const size = 1024;
  const lines = 26;
  return bake(size, size, 1.4, (x, y) => {
    const [u, v] = [x / size, y / size];
    const ridge = 0.5 + 0.5 * Math.sin((u - v) * lines * 2 * Math.PI);
    const cloud = layered(u * 5, v * 5, 4, 5, 5);
    const base = 0.4 + 0.07 * ridge + 0.05 * (cloud - 0.5);
    return { color: [base, base * 1.005, base * 1.03], ao: 0.86 + 0.14 * ridge, roughness: clamp(0.4 + 0.12 * (cloud - 0.5)), metalness: 0.15, height: 0.5 * ridge };
  });
}

export async function buildGenjirohTextures() {
  const [{ red, grip, neck, dark, lens, edge }, gold, white, brass, bronze, black, steel, decal] = await Promise.all([
    buildYukimuraTextures(), satin([0.2, 0.172, 0.055], 0.85, 0.36, 111), striped(), plainMetal([0.72, 0.6, 0.27], 0.26, 112),
    satin([0.035, 0.03, 0.008], 0.9, 0.24, 113), satin([0.034, 0.036, 0.037], 0.6, 0.42, 114), satin([0.3, 0.305, 0.32], 0.9, 0.3, 115),
    decals({ line: '#2b260c', shine: '#c9bd6c', letter: '#f4f6f6', shadow: '#777c80' }),
  ]);
  return { gold, white, brass, bronze, black, steel, red, grip, neck, dark, lens, edge, decal };
}
