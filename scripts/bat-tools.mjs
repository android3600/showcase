// 방망이를 만드는 공용 도구: 축을 따라 굵기가 변하는 몸통과, 몸통에 박힌 볼트
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { skin } from './make-electric-baton.mjs';
import { finish } from './model-tools.mjs';
import { clamp, mix } from './texture-tools.mjs';

const SCALE = 100; // 100화소를 길이 1 로 본다

/**
 * 듬성듬성 적은 윤곽을 매끄럽게 이어 촘촘한 자리로 나눈다
 * @param {[number, number][]} outline [화소 x, 반지름(화소)]
 * @returns {{ px: number, r: number, u: number }[]} u 는 윤곽을 따라 잰 길이의 비율
 */
export function stationsOf(outline, step = 2.4) {
  const curve = new THREE.CatmullRomCurve3(outline.map(([px, r]) => new THREE.Vector3(px, r, 0)), false, 'centripetal');
  const points = outline.slice(1).flatMap(([px, r], i) => {
    const count = Math.ceil(Math.hypot(px - outline[i][0], r - outline[i][1]) / step);
    return Array.from({ length: count }, (_, k) => curve.getPoint((i + k / count) / (outline.length - 1)));
  }).concat(curve.getPoint(1));
  let along = 0;
  const lengths = points.map((p, i) => (along += i ? p.distanceTo(points[i - 1]) : 0));
  return points.map(({ x, y }, i) => ({ px: x, r: Math.max(y, 0), u: lengths[i] / along }));
}

/** 윤곽을 따라 잰 비율 u 자리의 화소 x 와 반지름 */
export function stationAt(stations, u) {
  const i = clamp(stations.findIndex((s) => s.u >= u), 1, stations.length - 1);
  const [a, b] = [stations[i - 1], stations[i]];
  const t = clamp((u - a.u) / (b.u - a.u));
  return { px: mix(a.px, b.px, t), r: mix(a.r, b.r, t) };
}

/**
 * 축 둘레로 두른 몸통. 질감 한 장이 전체를 덮는다. 가로는 길이, 세로는 둘레이고 angle 0 은 +Z, 90도는 위다
 * @param {(px: number) => number} X 화소 x 를 모델 좌표로 바꾼다
 * @param {(station: { px: number, r: number }, angle: number) => number} [shape] 방향마다의 반지름(화소). 없으면 둥글다
 */
export function wrapBody(stations, X, sides = 72, shape = ({ r }) => r) {
  return skin(stations.map((station) => Array.from({ length: sides + 1 }, (_, k) => {
    const angle = (k / sides) * 2 * Math.PI;
    const r = shape(station, angle) / SCALE;
    return { p: [X(station.px), r * Math.sin(angle), r * Math.cos(angle)], uv: [clamp(station.u, 0.001, 0.999), k / sides] };
  })));
}

/** 볼트 하나를 세워 만든다. 바닥이 y=0 이다 (화소) */
function standingBolt({ nut, height, rod = 0, rodRadius = 2, washer = 0, twist = 0 }) {
  const lathe = (points) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  const pieces = [];
  if (washer) pieces.push(lathe([[washer, -2.5], [washer, 0.6], [washer - 0.3, 0.9], [0, 0.9]]));
  const base = washer ? 0.9 : 0;
  // 육각 너트: 위아래 모서리를 깎는다
  const hex = [[nut, -2.5], [nut, height - 0.7], [nut * 0.87, height], [0, height]].map(([r, y]) => new THREE.Vector2(r, y + base));
  pieces.push(new THREE.LatheGeometry(hex, 6).rotateY(twist));
  if (rod) {
    const [from, turns] = [base + height - 0.2, Math.max(2, Math.round((rod - 1) / 0.85))];
    const pitch = (rod - 0.7) / turns;
    const threads = Array.from({ length: turns }, (_, i) => [[rodRadius - 0.35, from + i * pitch], [rodRadius, from + (i + 0.5) * pitch]]).flat();
    pieces.push(lathe([...threads, [rodRadius - 0.35, from + rod - 0.7], [rodRadius - 0.7, from + rod], [0, from + rod]]));
  }
  return pieces;
}

/**
 * 몸통에 박힌 볼트들
 * @param {{ px: number, angle: number, lean?: number, nut: number, height: number, rod?: number, rodRadius?: number, washer?: number, twist?: number }[]} bolts
 *   angle 은 앞이 0도, 위가 90도. lean 은 봉 끝 쪽으로 기운 정도
 */
export function buildBolts(bolts, stations, X) {
  const body = stations.filter((s) => s.px > 60);
  return mergeGeometries(bolts.flatMap(({ px, angle, lean = 0, ...shape }) => {
    const radius = body.find((s) => s.px >= px).r;
    const turn = (angle * Math.PI) / 180;
    const outward = new THREE.Vector3(0, Math.sin(turn), Math.cos(turn));
    const direction = outward.clone().setX(lean).normalize();
    const pose = new THREE.Matrix4().compose(
      outward.multiplyScalar(radius / SCALE).setX(X(px)),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction),
      new THREE.Vector3(1, 1, 1).divideScalar(SCALE),
    );
    return standingBolt(shape).map((g) => finish(g.applyMatrix4(pose), 0.3));
  }));
}
