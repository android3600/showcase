// 오고우 모델 만들기: 차오와 같은 몸체에 밧줄과 천을 감고, 구슬 줄과 손잡이 자수를 더해 models/ogou.glb 로 내보낸다
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { buildChaoParts, OPTIC, PANEL_HALF, SCALE, softSection, X, Y } from './make-chao.mjs';
import { both, createShapes, writeModel } from './model-tools.mjs';
import { buildOgouTextures, DECALS, STITCH } from './ogou-textures.mjs';

const { rail } = createShapes(X, Y);

/** 두 가닥을 꼬아 만든 고리 모양 밧줄 */
function rope(points, radius, pitch = 0.075, sides = 10) {
  const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal');
  const length = curve.getLength();
  const turns = Math.max(1, Math.round(length / pitch)); // 끝과 처음의 꼬임이 이어지게 정수로 맞춘다
  const steps = turns * 5;
  const { normals, binormals } = curve.computeFrenetFrames(steps, true);
  const rings = Array.from({ length: steps + 1 }, (_, i) => {
    const center = curve.getPointAt((i % steps) / steps);
    return Array.from({ length: sides }, (_unused, k) => {
      const angle = (k / sides) * 2 * Math.PI;
      const strand = Math.abs(Math.cos(angle - (i / steps) * turns * Math.PI));
      const r = radius * (0.68 + 0.4 * strand);
      return center.clone().addScaledVector(normals[i], Math.cos(angle) * r).addScaledVector(binormals[i], Math.sin(angle) * r);
    });
  });
  const triangles = [];
  for (let i = 0; i < steps; i += 1) {
    for (let k = 0; k < sides; k += 1) {
      const [a, b, c, d] = [rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][k], rings[i + 1][(k + 1) % sides]];
      triangles.push(a, b, c, b, d, c);
    }
  }
  return new THREE.BufferGeometry().setFromPoints(triangles);
}

/** 조준 장치를 감은 밧줄. [화소 x, 위쪽이 앞으로 기운 정도, 반지름(화소)] */
const COILS = [[612, 2, 7.5], [636, -3, 5.5], [650, 3, 6], [666, -2, 7], [697, 4, 7], [713, -3, 5.5], [731, 3, 6], [745, -4, 6], [760, 2, 6.5], [795, -4, 7.5]];
const buildCoils = () => COILS.map(([px, lean, r]) => rope(
  softSection(OPTIC.half + (r - 2) / SCALE, OPTIC.tall + r - 2, OPTIC.px + 1).filter((_, i) => i % 2 === 0)
    .map(([z, py]) => new THREE.Vector3(X(px + (lean * (OPTIC.px - py)) / OPTIC.tall), Y(py), z)),
  r / SCALE,
));

/** 방아쇠울 앞쪽을 감은 밧줄. [화소 x, 화소 y, 기울기, 앞뒤 길이의 절반] */
const TIES = [[928, 360, -0.03, 25], [929, 369, 0.12, 24], [927, 401, 0.24, 27], [920, 412, 0.42, 27], [912, 422, 0.55, 27]];
const buildTies = () => TIES.map(([px, py, lean, reach]) => rope(
  softSection(0.092, 1, 0, 0.6).filter((_, i) => i % 4 === 0).map(([z, along]) =>
    new THREE.Vector3(X(px - along * reach * Math.cos(lean)), Y(py - along * reach * Math.sin(lean)), z)),
  4.2 / SCALE, 0.05, 8,
));

/** 조준 장치 뒤쪽 목에 감은 천. 겹마다 두께가 조금씩 다르다 */
const buildCloth = () => [[487, 503, 0.128, 24], [499, 518, 0.136, 26], [514, 534, 0.131, 27.5]]
  .map(([left, right, half, tall]) => rail(softSection(half, tall, 117, 0.7), left, right, 0.018));

/** 몸체 뒤쪽 아래에 늘어뜨린 구슬 줄 */
const buildBeads = () => both((side) => [
  ...Array.from({ length: 13 }, (_, i) => [469 + i * 7.8, 287 + (i % 3) * 0.6, 4.6 - (i % 2) * 0.7, 0.166]),
  ...Array.from({ length: 9 }, (_, i) => [412 + i * 6, 283 + i * 0.4, 2.7, 0.132]),
].map(([px, py, r, z]) => new THREE.IcosahedronGeometry(r / SCALE, 1).translate(X(px), Y(py), side * z))).flat();

export const buildOgouParts = () => buildChaoParts({
  sheet: DECALS,
  decals: [['stitch', STITCH.width / SCALE, STITCH.height / SCALE, STITCH.left + STITCH.width / 2, STITCH.top + STITCH.height / 2, PANEL_HALF + 0.003]],
  extra: [
    ['coils', 'rope', buildCoils(), 0.3],
    ['ties', 'rope', buildTies(), 0.3],
    ['cloth', 'cloth', buildCloth(), 0.3],
    ['beads', 'bead', buildBeads(), 0.3],
  ],
});

export async function writeOgou(outputPath) {
  const { decal, ...surfaces } = await buildOgouTextures();
  await writeModel(outputPath, 'ogou', buildOgouParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/ogou.glb');
  await writeOgou(output);
  const { size } = await stat(output);
  console.log(`models/ogou.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
