// 강철 파이프 모델 만들기: 배관 부속을 조립해 models/steel-pipe.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:steel-pipe 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createShapes, finish, shade, writeModel } from './model-tools.mjs';
import { buildSteelPipeTextures } from './steel-pipe-textures.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 손잡이가 -X, 엘보가 +X, 위가 +Y
const SCALE = 100;
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (96 - py) / SCALE;
const AXIS = 100.7; // 관의 축 (화소 y)
const RADIUS = 9.8; // 관의 반지름 (화소)
const TEE = 223.9; // 위로 갈라진 가지의 축 (화소 x)
const BEND = { start: 327.5, radius: 11.2 }; // 엘보가 휘기 시작하는 곳과 휜 반지름 (화소)
const ARC = (BEND.radius * Math.PI) / 2;

const { block, tube } = createShapes(X, Y);

/** 테두리 모서리를 깎은 띠의 윤곽 [화소 x, 반지름(화소)] */
const rim = (left, right, radius, cut = 0.9) => [[left, radius - cut], [left + cut * 0.4, radius - cut * 0.3], [left + cut, radius],
  [right - cut, radius], [right - cut * 0.4, radius - cut * 0.3], [right, radius - cut]];

/** 이음 자리에 드러난 나사산의 윤곽 */
const threads = (left, right, radius, pitch = 0.9) =>
  Array.from({ length: Math.round((right - left) / pitch) }, (_, i) => [[left + i * pitch, radius - 0.45], [left + (i + 0.5) * pitch, radius]]).flat();

/** 긴 관의 윤곽. 길쭉한 면을 나중에 쪼개면 이음새가 벌어져 줄무늬가 생기므로 미리 짧게 나눈다 */
function straight(left, right, radius) {
  const steps = Math.ceil((right - left) / 7);
  return Array.from({ length: steps + 1 }, (_, i) => [left + ((right - left) * i) / steps, radius]);
}

/** 축이 원점을 지나는 통을 만들고 질감을 한 바퀴 두른다. profile 은 [화소 x, 반지름(화소)] */
function turned(profile) {
  const g = finish(tube(profile.map(([px, r]) => [px, r / SCALE]), 0), 1);
  const [p, uv, normal] = [g.getAttribute('position'), g.getAttribute('uv'), g.getAttribute('normal')];
  const angle = (i) => Math.atan2(p.getY(i), p.getZ(i)) / (2 * Math.PI);
  const length = (4 * Math.PI * RADIUS) / SCALE; // 질감의 가로는 둘레의 두 배
  for (let i = 0; i < p.count; i += 1) {
    if (Math.abs(normal.getX(i)) > 0.9) continue; // 막은 면은 펴 바른 그대로 둔다
    const first = angle(i - (i % 3));
    uv.setXY(i, p.getX(i) / length, -(angle(i) - Math.round(angle(i) - first)));
  }
  return g;
}

/** 관의 축 높이로 옮긴다 */
const onAxis = (g) => g.translate(0, Y(AXIS), 0);

/** 곧게 만든 통을 BEND 자리에서 아래로 90도 휜다 */
function bent(g) {
  const [p, normal] = [g.getAttribute('position'), g.getAttribute('normal')];
  const [start, radius] = [X(BEND.start), BEND.radius / SCALE];
  for (let i = 0; i < p.count; i += 1) {
    const along = p.getX(i) - start;
    if (along <= 0) continue;
    const turn = Math.min(along / radius, Math.PI / 2);
    const rest = along - turn * radius; // 다 휜 뒤 곧게 내려가는 길이
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const reach = radius + p.getY(i);
    p.setXY(i, start + reach * sin + rest * cos, reach * cos - radius - rest * sin);
    const [nx, ny] = [normal.getX(i), normal.getY(i)];
    normal.setXY(i, nx * cos + ny * sin, ny * cos - nx * sin);
  }
  return g;
}

/** 손잡이로 쥐는 긴 관 */
const buildHandle = () => [onAxis(turned([...straight(60, 199.4, RADIUS), ...threads(199.6, 203, RADIUS)]))];

/** 갈래관과 엘보를 잇는 짧은 관 */
const buildShaft = () => [onAxis(turned([...threads(244, 248.3, RADIUS), ...straight(248.5, 312.4, RADIUS), ...threads(312.6, 317, RADIUS)]))];

/** 손잡이 끝을 막은 두꺼운 덮개와, 그 뒤로 박아 넣은 마개 */
const buildCap = () => [onAxis(turned([
  [31.9, 0], [31.9, 4.6], [32.6, 5.9], [33.8, 6.4], [33.9, 7.7], [34.5, 8.2], [35.2, 8.2], [35.6, 7.6], [36, 8.4], [36.8, 8.5], [37.2, 7.9], [37.5, 9.3],
  [39.4, 9.6], [39.8, 10.4], [40.6, 11.3], [43, 13.6], ...straight(44.2, 63.3, 14.2),
]))];
const buildCapEdge = () => [onAxis(turned([[63.3, 14.2], [64, 13.9], [65, 12.4], [65, RADIUS - 0.2]]))];

/** 갈래관: 양 끝에 띠를 두른 몸통 */
const buildTee = () => [onAxis(turned([
  [202.3, RADIUS - 0.4], ...rim(202.3, 211.2, 12.3), [211.6, 10.9], ...straight(212.6, 235, 10.3), [236, 10.9], ...rim(236.4, 245.6, 12.3), [245.6, RADIUS - 0.4],
]))];

/** 위로 갈라진 가지. 띠 안쪽에 마개가 박혀 있다 */
function buildBranch() {
  const up = (py) => 192 + AXIS - py; // 세우기 전에 눕혀 놓은 자리
  const g = turned([...straight(192, up(88.5), 8.8), [up(87.2), 9.4], ...rim(up(86.2), up(76.4), 12.6, 1.2), [up(76.4), 9.8],
    [up(75), 9.6], [up(74.2), 8.8], [up(73.8), 7.4], [up(73.8), 0]]);
  return [g.rotateZ(Math.PI / 2).translate(X(TEE), Y(AXIS), 0)];
}

/** 렌치로 돌리는 마개의 네모 머리. 그림처럼 조금 돌아가 있다 */
const buildPlugHead = () => [finish(block(0, 0, 0, 0.106, 0.05, 0.106, 0.01).rotateY(-0.42).translate(X(TEE), Y(72), 0), 0.62)];

/** 엘보: 아래로 꺾여 열린 관. 구멍 안쪽 벽까지 있다 */
function buildElbow() {
  const [turnEnd, mouth] = [BEND.start + ARC, BEND.start + ARC + 11.2];
  const curve = Array.from({ length: 19 }, (_, i) => BEND.start + (ARC * i) / 18);
  const bore = [mouth - 1, 9.4];
  return [onAxis(bent(turned([
    [315.4, RADIUS - 0.4], ...rim(315.4, 326.6, 12.3), [327, 10.6], ...curve.map((px) => [px, 9.9]), [turnEnd + 2.4, 10], [turnEnd + 3, 10.8],
    ...rim(turnEnd + 3.2, mouth, 13, 1.2), [mouth, 10], bore, ...threads(turnEnd + 3, mouth - 1.4, 9.4).reverse(), [turnEnd + 2.4, 8],
    ...curve.toReversed().map((px) => [px, 8]),
  ])))];
}

/** 엘보 구멍 속 깊은 곳을 막는 판 */
const buildVoid = () => onAxis(bent(turned([[BEND.start + ARC * 0.45, 8.1], [BEND.start + ARC * 0.45, 0]])));

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildSteelPipeParts() {
  const parts = [
    ['handle', 'handle', buildHandle()],
    ['cap', 'handle', buildCap()],
    ['cap-edge', 'edge', buildCapEdge()],
    ['tee', 'steel', buildTee()],
    ['shaft', 'steel', buildShaft()],
    ['branch', 'fitting', buildBranch()],
    ['plug-head', 'fitting', buildPlugHead()],
    ['elbow', 'fitting', buildElbow()],
  ].map(([name, surface, pieces]) => ({ name, geometry: mergeGeometries(pieces), material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.012, distance: 0.12, strength: 1.5 });
  parts.push({ name: 'void', geometry: buildVoid(), material: { surface: 'void' } });
  return parts;
}

export async function writeSteelPipe(outputPath) {
  await writeModel(outputPath, 'steel-pipe', buildSteelPipeParts(), await buildSteelPipeTextures());
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/steel-pipe.glb');
  await writeSteelPipe(output);
  const { size } = await stat(output);
  console.log(`models/steel-pipe.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
