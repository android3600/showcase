// 검은 유니콘 모델 만들기: 가죽끈을 감은 손잡이와 S자 코등이, 룬 문자가 빛나는 검은 칼날을 models/black-unicorn.glb 로 내보낸다
// 문서의 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:black-unicorn 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildUnicornTextures, windingAt } from './black-unicorn-textures.mjs';
import { bladeLines, cleanBlade, createSword, TILE } from './katana-tools.mjs';
import { both, finish, shade, writeModel } from './model-tools.mjs';

const sword = createSword();
export const { X, Y } = sword;
const PX = X(1) - X(0); // 화소 하나의 길이

export const LINES = bladeLines({
  left: 121, right: 352,
  back: [[120, 92.72], [200, 91.79], [280, 88.2], [352, 81.42]],
  belly: [[120, 102.89], [200, 101.04], [280, 95.44], [352, 87.53]],
});
/** 칼날 질감 반 장이 덮는 범위 (화소) */
export const REGION = { left: 120, right: 353, top: 80, bottom: 104 };
/** 가죽끈을 감은 두 구간 (화소 x) */
export const GRIPS = [{ left: 50, right: 78.6 }, { left: 82.2, right: 112 }];

const buildGrip = ({ left, right }) => sword.wrapped([
  [left, 92.9, 102.3, 3.5, 2.4], [left + 5, 93.3, 101.8, 3.2, 2.4], [(left + right) / 2, 93.3, 101.8, 3.2, 2.4], [right - 5, 93.2, 102, 3.3, 2.4], [right, 92.8, 102.6, 3.6, 2.4],
], { step: 0.24, sides: 40, bump: (px, turn) => 0.36 * windingAt(px, turn) });

/** 손잡이 가운데와 양 끝을 조이는 검은 테 */
const buildBands = () => mergeGeometries([[47.6, 50.6, 91.9, 103.3], [78, 82.8, 91.9, 103.4], [109, 111.6, 92.1, 103]].map(([left, right, top, bottom]) => sword.loft([
  [left, top + 0.6, bottom - 0.6, 3.7, 2.6], [left + 0.6, top, bottom, 4.2, 2.6], [right - 0.6, top, bottom, 4.2, 2.6], [right, top + 0.6, bottom - 0.6, 3.7, 2.6],
])));
/** 가운데 테에 박은 은빛 못 */
const buildStuds = () => mergeGeometries(both((side) => {
  const g = new THREE.SphereGeometry(0.0125, 20, 12).scale(0.75, 1.5, 0.5);
  return finish(g.translate(X(80.4), Y(97.6), side * 0.0415), TILE);
}));

/** 손잡이 머리: 위아래 끝이 뿔처럼 뒤로 뻗는다 */
const buildHead = () => mergeGeometries([
  sword.loft([[38, 93.4, 102, 3, 3], [38.8, 92.4, 102.9, 3.7, 3], [44, 92.4, 102.9, 3.9, 3], [45, 93, 102.3, 3.6, 3], [45.8, 92.4, 102.9, 3.9, 3], [48.4, 92.3, 103, 3.9, 3]]),
  finish(sword.slab([[35.8, 91], [38, 91.3], [40.4, 92.2], [45, 92.3], [45, 95], [39, 95], [38, 93.4]], 0.017, 0.006), TILE),
  finish(sword.slab([[35.8, 104.2], [38, 103.8], [40.4, 103], [45, 102.9], [45, 100], [39, 100], [38, 101.8]], 0.017, 0.006), TILE),
]);
/** 머리 뒤에 달린 고리와 구슬 */
const buildKnob = () => finish(new THREE.TorusGeometry(0.0175, 0.0065, 14, 36).translate(X(34.6), Y(97.6), 0), TILE);
const buildPearl = () => finish(new THREE.SphereGeometry(0.0125, 24, 16).translate(X(35.2), Y(97.6), 0), TILE);

/** S자 코등이: 위아래 끝이 서로 반대쪽 옆으로 굽는다 */
function buildGuard() {
  const spine = Array.from({ length: 13 }, (_, i) => {
    const t = i / 6 - 1; // 위(-1)에서 아래(1)
    return new THREE.Vector3(X(114.2), Y(97.8 + 9.9 * t), 6.4 * PX * Math.sin(t * Math.PI * 0.86) * (0.35 + 0.65 * Math.abs(t)));
  });
  const curve = new THREE.CatmullRomCurve3(spine);
  const radius = 1.55 * PX;
  const caps = [0, 1].map((t) => new THREE.SphereGeometry(radius * 1.12, 24, 16).translate(...curve.getPoint(t)));
  return mergeGeometries([new THREE.TubeGeometry(curve, 80, radius, 20), ...caps].map((g) => finish(g, TILE)));
}
/** 코등이 가운데의 둥근 은판. 여기서 양 끝이 뻗어 나간다 */
const buildBoss = () => sword.loft([[112.9, 92.6, 103, 4.6, 2], [113.3, 91.4, 104.2, 5.8, 2], [114.2, 90.9, 104.7, 6.3, 2], [115.1, 91.4, 104.2, 5.8, 2], [115.6, 92.6, 103, 4.6, 2]], 72);
/** 은판 뒤의 검은 받침 */
const buildBacking = () => sword.loft([[111.4, 91.8, 103.8, 5, 2.2], [112, 91.2, 104.4, 5.6, 2.2], [113.2, 91.2, 104.4, 5.6, 2.2]], 72);
const buildCollar = () => sword.loft([[115.8, 91.9, 103.7, 2.9, 4.5], [120.6, 91.9, 103.7, 2.8, 4.5], [121.4, 92.4, 103.2, 2.2, 4.5]]);

export function buildUnicornParts() {
  const parts = [
    ['blade', 'blade', sword.blade(LINES, REGION, 1.3)],
    ['grip', 'grip', mergeGeometries(GRIPS.map(buildGrip))],
    ['bands', 'black', buildBands()],
    ['studs', 'silver', buildStuds()],
    ['head', 'black', buildHead()],
    ['knob', 'black', buildKnob()],
    ['pearl', 'silver', buildPearl()],
    ['guard', 'silver', buildGuard()],
    ['boss', 'silver', buildBoss()],
    ['backing', 'black', buildBacking()],
    ['collar', 'black', buildCollar()],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.014, distance: 0.1, strength: 1.3 });
  cleanBlade(parts[0].geometry, X, 121.5);
  return parts;
}

export async function writeBlackUnicorn(outputPath) {
  await writeModel(outputPath, 'black-unicorn', buildUnicornParts(), await buildUnicornTextures({ lines: LINES, region: REGION }));
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/black-unicorn.glb');
  await writeBlackUnicorn(output);
  const { size } = await stat(output);
  console.log(`models/black-unicorn.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
