// 카타나를 만드는 공용 도구: 완만하게 휜 칼날, 무늬가 돋은 손잡이, 앞뒤 그림이 따로인 칼날 질감
import sharp from 'sharp';
import * as THREE from 'three';
import { clearShade, columnsBetween, cover, createBlade, groundSteel, lineThrough } from './blade-tools.mjs';
import { createShapes, finish } from './model-tools.mjs';
import { bake, clamp, mix, smooth } from './texture-tools.mjs';

const SCALE = 100; // 100화소를 길이 1 로 본다
export const TILE = 0.5; // 손잡이 질감 한 장이 덮는 길이

/** 네 점을 지나는 매끄러운 삼차 곡선 */
export const curveThrough = (points) => (px) => points.reduce((sum, [xi, yi], i) =>
  sum + points.reduce((product, [xj], j) => (i === j ? product : (product * (px - xj)) / (xi - xj)), yi), 0);

/**
 * 카타나 칼날의 윤곽
 * @param {{ left: number, right: number, back: number[][], belly: number[][], point?: number, ridge?: number }} shape (화소)
 *   back 은 칼등, belly 는 날 쪽 곡선 위의 네 점, point 는 칼끝이 굽기 시작하는 자리, ridge 는 능선이 칼등에서 내려온 비율
 */
export function bladeLines({ left, right, back, belly, point = right - 13, ridge = 0.32 }) {
  const [top, under] = [curveThrough(back), curveThrough(belly)];
  const close = (px) => clamp((px - point) / (right - point));
  const edge = (px) => mix(top(px), under(px), 1 - close(px) ** 2.6);
  return { left, right, point, close, top, edge, ridge: (px) => mix(top(px), edge(px), ridge) };
}

/**
 * 그림의 화소 위치로 카타나 부품을 만드는 도구
 * @param {number} centerX 그림 가운데의 화소 x
 * @param {number} centerY 그림 가운데의 화소 y
 */
export function createSword(centerX = 192, centerY = 96) {
  const X = (px) => (px - centerX) / SCALE;
  const Y = (py) => (centerY - py) / SCALE;
  const shapes = createShapes(X, Y);

  /**
   * 앞뒤 굵기가 바뀌는 통. 단면은 square 가 클수록 네모에 가깝다
   * @param {number[][]} stations [화소 x, 위 y, 아래 y, 두께 절반, square]
   */
  function rings(stations, columns, sides, bump) {
    const [top, bottom, half, square] = [1, 2, 3, 4].map((n) => lineThrough(stations.map((s) => [s[0], s[n] ?? 2])));
    return columns.map((px) => Array.from({ length: sides + 1 }, (_, k) => {
      const turn = (k % sides) / sides;
      const angle = turn * 2 * Math.PI;
      const bow = (v) => Math.sign(v) * Math.abs(v) ** (2 / square(px));
      const [y, z] = [bow(Math.sin(angle)), bow(Math.cos(angle))];
      const lift = bump ? bump(px, turn) : 0;
      return [X(px), Y((top(px) + bottom(px)) / 2) + (y * ((bottom(px) - top(px)) / 2 + lift)) / SCALE, (z * (half(px) + lift)) / SCALE];
    }));
  }

  /** 통의 앞뒤를 막는다 */
  function lids(grid, sides) {
    return [[grid[0], true], [grid.at(-1), false]].flatMap(([ring, flip]) => {
      const center = [ring[0][0], ring.slice(0, sides).reduce((sum, p) => sum + p[1], 0) / sides, 0];
      return Array.from({ length: sides }, (_, k) => [center, ...(flip ? [ring[k], ring[k + 1]] : [ring[k + 1], ring[k]])]).flat();
    });
  }

  /** 매끈한 통. 모서리마다 각이 산다 */
  function loft(stations, sides = 56) {
    const grid = rings(stations, stations.map(([px]) => px), sides);
    const points = lids(grid, sides);
    for (let i = 0; i + 1 < grid.length; i += 1) {
      for (let k = 0; k < sides; k += 1) points.push(grid[i][k], grid[i + 1][k], grid[i][k + 1], grid[i][k + 1], grid[i + 1][k], grid[i + 1][k + 1]);
    }
    return finish(new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p))), TILE);
  }

  /**
   * 끈이나 가죽을 감아 겉이 울퉁불퉁한 손잡이. 질감 한 장이 가로로 길이, 세로로 한 바퀴를 덮는다
   * @param {(px: number, turn: number) => number} bump 겉에서 돋은 높이 (화소). turn 은 옆면 가운데에서 시작한 바퀴 수(0~1)
   */
  function wrapped(stations, { step, sides, bump }) {
    const [left, right] = [stations[0][0], stations.at(-1)[0]];
    const columns = columnsBetween(left, right, step);
    const grid = rings(stations, columns, sides, bump);
    const smoothed = new THREE.BufferGeometry();
    smoothed.setAttribute('position', new THREE.Float32BufferAttribute(grid.flatMap((ring) => ring.slice(0, sides)).flat(), 3));
    const index = [];
    const corners = []; // 질감 좌표는 한 바퀴를 넘는 자리에서 끊기므로 따로 적는다
    for (let i = 0; i + 1 < grid.length; i += 1) {
      for (let k = 0; k < sides; k += 1) {
        for (const [di, dk] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) {
          index.push((i + di) * sides + ((k + dk) % sides));
          corners.push((columns[i + di] - left) / (right - left), (k + dk) / sides);
        }
      }
    }
    smoothed.setIndex(index);
    smoothed.computeVertexNormals();
    const g = smoothed.toNonIndexed();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(corners, 2));
    return g;
  }

  /**
   * 능선이 선 칼날. 질감의 위 절반은 앞면, 아래 절반은 뒷면이다
   * @param {ReturnType<typeof bladeLines>} lines
   * @param {{ left: number, right: number, top: number, bottom: number }} region 질감 반 장이 덮는 범위 (화소)
   * @param {number} half 가장 두꺼운 자리의 두께 절반 (화소)
   */
  function blade(lines, region, half) {
    const { left, right, point, close } = lines;
    const thick = (px) => half * mix(1, 0.72, (px - left) / (right - left)) * (1 - close(px) ** 3);
    const columns = [...columnsBetween(left, point, 3), ...columnsBetween(point, right, 0.6).slice(1)];
    return halves(createBlade(X, Y, region).facets(columns, [
      (px) => [lines.top(px), 0.5 * thick(px)],
      (px) => [lines.ridge(px), thick(px)],
      (px) => [lines.edge(px), 0.05 * (1 - close(px))],
    ]));
  }

  return { X, Y, ...shapes, loft, wrapped, blade };
}

/** 앞면은 질감의 위 절반을, 뒷면은 아래 절반을 쓰게 한다 */
export function halves(g) {
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < p.count; i += 3) {
    const back = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2) < 0;
    for (let k = i; k < i + 3; k += 1) uv.setY(k, (clamp(uv.getY(k)) + (back ? 1 : 0)) / 2);
  }
  return g;
}

/** 칼날에 생긴 그림자 얼룩을 지운다. 손잡이와 닿는 자리만 어둡게 남긴다 */
export const cleanBlade = (g, X, left) => clearShade(g, X(left), X(left + 5));

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** 칼날에 찍을 그림 한 장. draw(back) 은 화소 좌표로 그린 SVG 조각을 준다 */
async function stencil(region, width, back, draw) {
  const [w, h] = [region.right - region.left, region.bottom - region.top];
  const height = Math.round((width * h) / w);
  const raw = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${region.left} ${region.top} ${w} ${h}">${draw(back)}</svg>`))
    .ensureAlpha().raw().toBuffer();
  return (px, py) => {
    const x = Math.min(width - 1, Math.max(0, Math.floor(((px - region.left) / w) * width)));
    const y = Math.min(height - 1, Math.max(0, Math.floor(((py - region.top) / h) * height)));
    const i = (y * width + x) * 4;
    return { color: [0, 1, 2].map((c) => toLinear(raw[i + c] / 255)), alpha: raw[i + 3] / 255 };
  };
}

/** 뒷면에서도 바로 읽히도록 가운데(px)를 축으로 뒤집는다 */
export const facing = (back, center, body) => (back ? `<g transform="translate(${2 * center} 0) scale(-1 1)">${body}</g>` : body);

/**
 * 카타나 칼날의 질감
 * @param {ReturnType<typeof bladeLines>} lines
 * @param {{ left: number, right: number, top: number, bottom: number }} region (화소)
 * @param {{ tint: number[], rough: number, metal?: number, seed: number, scratches?: number, keen: number[], hone?: number, calm?: number, temper?: Function, draw?: Function, light?: Function }} look
 *   keen 은 날 끝의 색, hone 은 날을 세운 폭(화소), calm 은 숫돌 결을 가리는 칠의 정도(0~1), temper 는 담금질 무늬처럼 자리마다 덧칠하는 함수, draw 는 찍을 그림, light 는 그 자리가 스스로 내는 빛
 */
export async function katanaSteel(lines, region, look) {
  const width = 3072;
  const { tint, rough, metal = 0.9, seed, scratches = 60, keen, hone = 0.7, calm = 0, temper, draw, light } = look;
  const high = region.bottom - region.top;
  const prints = draw ? await Promise.all([false, true].map((back) => stencil(region, width, back, draw))) : null;
  const base = await groundSteel({ ...region, bottom: region.bottom + high }, { width, seed, tint, rough, scratches }, ({ px, py: sheetY, cloud }, ground) => {
    const back = sheetY > region.bottom;
    const py = back ? sheetY - high : sheetY;
    const far = lines.edge(px) - py; // 날 끝에서 올라온 거리
    let s = { ...ground, metalness: metal };
    s = cover(s, calm, { color: tint, roughness: rough, metalness: metal });
    if (temper) s = temper(s, { px, py, far, cloud });
    // 칼끝이 꺾이는 자리의 가는 선
    const yokote = 1 - smooth(Math.abs(px - lines.point - 0.25 * (py - lines.ridge(px))), 0.1, 0.3);
    if (py > lines.ridge(px)) s = cover(s, 0.35 * yokote, { color: keen, roughness: rough, metalness: metal });
    const sharpened = 1 - smooth(far + 0.25 * (cloud(2, 2, 90) - 0.5), 0.5 * hone, hone);
    s = cover(s, 0.85 * sharpened, { color: keen, roughness: 0.24, metalness: 0.95 });
    if (!prints) return s;
    const { color, alpha } = prints[back ? 1 : 0](px, py);
    return cover(s, alpha, { color, roughness: 0.45, metalness: 0.1 });
  });
  if (!light) return base;
  const [w, h] = [width / 2, Math.round((width * high) / (region.right - region.left))];
  const lit = await bake(w, h, 0, (x, y) => {
    const [px, sheetY] = [mix(region.left, region.right, (x + 0.5) / w), region.top + (2 * high * (y + 0.5)) / h];
    const back = sheetY > region.bottom;
    const py = back ? sheetY - high : sheetY;
    return { color: light({ px, py, far: lines.edge(px) - py, print: prints?.[back ? 1 : 0](px, py) }), ao: 1, roughness: 1, metalness: 0, height: 0 };
  });
  return { ...base, glow: lit.color };
}
