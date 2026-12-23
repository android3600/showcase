// 움브라 X-MOD2 모델 만들기: 움브라 몸체에 긴 손받침, 끈과 전선, 덧댄 손잡이를 더해 models/umbra-xmod2.glb 로 내보낸다
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { both, writeModel } from './model-tools.mjs';
import { buildStraps, buildUmbraParts, FRAME_HALF, GRIP_HALF, plate, rect, SCALE, shapes, STOCK_HALF } from './make-umbra.mjs';
import { buildUmbraXmod2Textures } from './umbra-xmod2-textures.mjs';

const { X, Y, screw } = shapes;

/** 앞쪽 틀에서 손받침으로 비스듬히 내려오는 가는 전선. 좌우에 한 벌씩 있다 */
const cord = ([ax, ay], [bx, by]) => both((side) => {
  const [from, to] = [new THREE.Vector3(X(ax), Y(ay), side * FRAME_HALF), new THREE.Vector3(X(bx), Y(by), side * 0.072)];
  return new THREE.TubeGeometry(new THREE.LineCurve3(from, to), 8, 0.7 / SCALE, 12);
});

const buildCords = () => [
  ...cord([285.6, 53.6], [279.6, 80.4]), ...cord([289.8, 53.6], [281.2, 80.4]),
  ...both((side) => [screw(285.6, 53.8, side * FRAME_HALF, 0.012), screw(289.8, 53.8, side * FRAME_HALF, 0.012)]).flat(),
];

/** 끈을 물고 있는 고정쇠와 틀 위의 밝은 테 */
const buildClasp = () => [
  ...plate([[54.4, 68], [61.8, 68], [61.8, 71.6], [55.6, 71.6]], STOCK_HALF + 0.032, 0.05, 0.005),
  ...plate(rect(175.2, 51.2, 249, 52.2), FRAME_HALF + 0.004, 0.02, 0.002),
  ...plate(rect(175.2, 54.6, 249, 55.4), FRAME_HALF + 0.004, 0.02, 0.002),
];

/** 손잡이 옆에 덧댄 미끄럼 막이. 아래로 갈수록 뒤로 물러난다 */
const buildPads = () => [[92.4, 95], [95.8, 98.2], [99, 102.2], [103.4, 106.4]].flatMap(([top, bottom]) => {
  const back = (py) => 134.6 - (py - 92.4) * 0.6;
  return plate([[back(top), top], [back(top) + 7, top], [back(bottom) + 7, bottom], [back(bottom), bottom]], GRIP_HALF + 0.008, 0.02, 0.004);
});

export const buildUmbraXmod2Parts = () => buildUmbraParts({
  buffer: 'khaki', guard: 'khaki', latch: 'khaki', neck: 'cover', trim: 'trim', base: 'frame', guardEnd: 282.6, groove: false,
  extra: [
    ['straps', 'trim', buildStraps(), 0.4],
    ['cords', 'trim', buildCords(), 0.4],
    ['clasp', 'trim', buildClasp(), 0.4],
    ['pads', 'pad', buildPads(), 0.4],
  ],
});

export async function writeUmbraXmod2(outputPath) {
  await writeModel(outputPath, 'umbra-xmod2', buildUmbraXmod2Parts(), await buildUmbraXmod2Textures());
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/umbra-xmod2.glb');
  await writeUmbraXmod2(output);
  const { size } = await stat(output);
  console.log(`models/umbra-xmod2.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
