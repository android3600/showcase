// 칼날 있는 근접무기를 만드는 공용 도구: 면이 꺾인 칼날, 펴 바르는 질감 좌표, 갈아 낸 쇠
import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bake, clamp, drawScratches, layered, mix, smooth } from './texture-tools.mjs';

/** [화소 x, 값] 표를 직선으로 잇는다. 표 밖은 끝 값을 쓴다 */
export function lineThrough(table) {
  return (px) => {
    if (px <= table[0][0]) return table[0][1];
    const next = table.findIndex(([at]) => at >= px);
    if (next < 0) return table.at(-1)[1];
    const [[x0, v0], [x1, v1]] = [table[next - 1], table[next]];
    return mix(v0, v1, (px - x0) / (x1 - x0));
  };
}

/** 넓은 면을 잘게 나눈다. 듬성하면 틈새 그림자가 얼룩처럼 번진다 */
export const refine = (g) => new TessellateModifier(0.045, 8).modify(g.index ? g.toNonIndexed() : g);

/** 얇은 칼날은 제 몸에 가려진 것처럼 얼룩진다. 틈새 그림자를 손잡이 가까이(x 가 from 보다 작은 곳)에만 남긴다 */
export function clearShade(g, from, to) {
  const [p, color] = [g.getAttribute('position'), g.getAttribute('color')];
  for (let i = 0; i < p.count; i += 1) {
    const shade = mix(color.getX(i), 1, smooth(p.getX(i), from, to));
    color.setXYZ(i, shade, shade, shade);
  }
}

/** left 에서 right 까지 step 간격의 화소 x 목록. extra 는 꼭 들어가야 하는 자리 */
export function columnsBetween(left, right, step, extra = []) {
  const count = Math.ceil((right - left) / step);
  const even = Array.from({ length: count + 1 }, (_, i) => mix(left, right, i / count));
  return [...new Set([...even, ...extra.filter((px) => px > left && px < right)])].sort((a, b) => a - b);
}

/**
 * 칼날에 쓰는 도구
 * @param {(px: number) => number} X 화소 x 를 모델 좌표로 바꾼다
 * @param {(py: number) => number} Y 화소 y 를 모델 좌표로 바꾼다
 * @param {{ left: number, right: number, top: number, bottom: number }} region 칼날 질감 한 장이 덮는 범위 (화소)
 */
export function createBlade(X, Y, region) {
  const unit = X(1) - X(0);
  const [width, height] = [region.right - region.left, region.bottom - region.top];
  const [invertX, invertY] = [(x) => (x - X(0)) / unit, (y) => (Y(0) - y) / unit];

  /** 옆에서 본 그대로 질감을 펴 바른다 */
  function sheet(g) {
    const [p, uv] = [g.getAttribute('position'), new Float32Array(g.getAttribute('position').count * 2)];
    for (let i = 0; i < p.count; i += 1) uv.set([(invertX(p.getX(i)) - region.left) / width, (invertY(p.getY(i)) - region.top) / height], i * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  }

  /** 점들의 격자를 매끄러운 면 하나로 만든다. flip 은 면이 향하는 쪽을 뒤집는다 */
  function patch(grid, flip) {
    const across = grid[0].length;
    const index = [];
    const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());
    const add = (i, j, k) => {
      [a, b, c].forEach((v, n) => v.set(...grid[Math.floor([i, j, k][n] / across)][[i, j, k][n] % across]));
      if (b.sub(a).cross(c.sub(a)).length() < 1e-10) return; // 넓이가 없는 면은 뺀다
      index.push(...(flip ? [i, k, j] : [i, j, k]));
    };
    for (let i = 0; i < grid.length - 1; i += 1) {
      for (let k = 0; k < across - 1; k += 1) {
        const at = i * across + k;
        add(at, at + 1, at + across + 1);
        add(at, at + across + 1, at + across);
      }
    }
    if (index.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(grid.flat(2), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g.toNonIndexed();
  }

  /**
   * 위에서 아래로 능선(rows)을 이은 칼날. 능선마다 각이 살고, 능선 사이는 매끄럽다
   * @param {number[]} columns 화소 x 목록
   * @param {((px: number) => [number, number])[]} rows 화소 x 에서 [화소 y, 두께의 절반(화소)] 을 준다
   */
  function facets(columns, rows) {
    const lines = columns.map((px) => rows.map((row) => row(px)));
    const point = (i, [py, half], side) => [X(columns[i]), Y(py), side * half * unit];
    const pieces = [];
    for (const side of [1, -1]) {
      for (let r = 0; r < rows.length - 1; r += 1) {
        const tallest = Math.max(...lines.map((line) => line[r + 1][0] - line[r][0]));
        const steps = Math.max(1, Math.ceil(tallest / 4));
        const between = (line, k) => [0, 1].map((n) => mix(line[r][n], line[r + 1][n], k / steps));
        pieces.push(patch(lines.map((line, i) => Array.from({ length: steps + 1 }, (_, k) => point(i, between(line, k), side))), side < 0));
      }
    }
    // 등과 날 끝, 앞뒤 끝을 막는다
    pieces.push(patch(lines.map((line, i) => [point(i, line[0], -1), point(i, line[0], 1)]), false));
    pieces.push(patch(lines.map((line, i) => [point(i, line.at(-1), -1), point(i, line.at(-1), 1)]), true));
    for (const i of [0, columns.length - 1]) pieces.push(patch(lines[i].map((spot) => [point(i, spot, 1), point(i, spot, -1)]), i === 0));
    return sheet(mergeGeometries(pieces.filter(Boolean)));
  }

  return { sheet, facets };
}

/**
 * 갈아 낸 쇠 질감 한 장. 세로로 가는 결이 있고, paint 로 자리마다 얼룩과 날을 덧그린다
 * @param {{ left: number, right: number, top: number, bottom: number }} region (화소)
 * @param {{ width: number, seed: number, tint: number[], rough: number, scratches: number }} look
 * @param {(spot: { px: number, py: number, cloud: Function, scratch: number }, base: object) => object} paint
 */
export async function groundSteel(region, { width, seed, tint, rough, scratches }, paint) {
  const scale = width / (region.right - region.left); // 화소 하나가 차지하는 질감 칸
  const height = Math.round((region.bottom - region.top) * scale);
  const scratchAt = await drawScratches(width, height, scratches, seed, (random) => {
    const angle = random() < 0.6 ? (random() - 0.5) * 0.7 : random() * Math.PI;
    const length = 10 + random() ** 2 * 190;
    return {
      x: random() * width, y: random() * height, dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
      thickness: 0.6 + random() * 1.2, opacity: 0.15 + random() * 0.6,
    };
  });
  return bake(width, height, 1.1, (x, y) => {
    const [px, py] = [region.left + (x + 0.5) / scale, region.top + (y + 0.5) / scale];
    const cloud = (size, octaves, shift = 0) => layered(px / size + seed + shift, py / size + shift, octaves);
    const blotch = cloud(26, 4, 40);
    const grain = layered(px * 5.5 + seed, py / 9, 2); // 숫돌이 지나간 세로 결
    const scratch = scratchAt(x, y);
    const tone = 0.78 + 0.32 * blotch + 0.22 * (grain - 0.5) + 0.35 * scratch;
    return paint({ px, py, cloud, scratch }, {
      color: tint.map((c) => c * tone),
      ao: 1,
      roughness: clamp(rough + 0.2 * (blotch - 0.5) + 0.14 * (grain - 0.5) - 0.08 * scratch),
      metalness: 0.92,
      height: 0.16 * grain + 0.15 * blotch - 0.2 * scratch,
    });
  });
}

/** 표면 위에 다른 색을 amount(0~1) 만큼 덮는다 */
export function cover(base, amount, { color, roughness, metalness, height = 0 }) {
  return {
    color: base.color.map((c, i) => mix(c, color[i], amount)),
    ao: base.ao,
    roughness: mix(base.roughness, roughness, amount),
    metalness: mix(base.metalness, metalness, amount),
    height: base.height + height * amount,
  };
}

/** 마른 피: 얇은 곳은 붉고 두꺼운 곳은 검붉다 */
export const blood = (thick) => ({
  color: [mix(0.075, 0.016, thick), mix(0.006, 0.003, thick), mix(0.008, 0.004, thick)],
  roughness: mix(0.3, 0.42, smooth(thick, 0.2, 0.9)), metalness: 0.1, height: 0.25,
});
