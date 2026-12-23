// 팅커벨 모델 만들기: 빨간 뚜껑과 주름진 노란 손잡이, 가는 막대와 뾰족한 침을 models/tinker-bell.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:tinker-bell 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { skin } from './bar-tools.mjs';
import { createShapes, finish, shade, writeModel } from './model-tools.mjs';
import { mix, smooth } from './texture-tools.mjs';
import { buildTinkerBellTextures } from './tinker-bell-textures.mjs';

// 그림(384x192)에서 잰 화소 위치를 그대로 쓰고, 100화소를 길이 1 로 본다. 손잡이가 -X, 침이 +X, 위가 +Y
const SCALE = 100;
const AXIS = 95.5; // 막대의 축 (화소 y)
export const X = (px) => (px - 192) / SCALE;
export const Y = (py) => (AXIS - py) / SCALE;
const { block, screw } = createShapes(X, Y);
const TILE = 0.5; // 이어 붙는 질감 한 장이 덮는 길이

/** 노란 손잡이가 차지하는 가로 범위 (화소). 질감 한 장을 이 길이에 편다 */
export const GRIP = { left: 50, right: 148 };
/** 손잡이 주름: 골과 골 사이의 간격과 골, 마루의 반지름 (화소) */
export const RIDGES = { left: 77, right: 140.75, pitch: 2.55, low: 7.7, high: 8.7 };

/**
 * 축을 따라 이어 붙인 둥근 부품
 * @param {[number, number][]} profile [화소 x, 반지름(화소)]
 * @param {{ sides?: number, shape?: (radius: number, angle: number, px: number) => number, sheet?: { left: number, right: number } }} [options]
 *   shape 는 방향마다 반지름을 바꾸고, sheet 를 주면 그 범위에 질감 한 장을 편다
 */
function turned(profile, { sides = 64, shape = (radius) => radius, sheet } = {}) {
  return skin(profile.map(([px, radius]) => Array.from({ length: sides + 1 }, (_, k) => {
    const angle = (k / sides) * 2 * Math.PI;
    const r = Math.max(shape(radius, angle, px), 0) / SCALE;
    const along = sheet ? mix(0.002, 0.998, (px - sheet.left) / (sheet.right - sheet.left)) : (X(px) + r) / TILE; // 막은 면에서도 질감이 늘어지지 않게 반지름을 더한다
    return { p: [X(px), r * Math.sin(angle), r * Math.cos(angle)], uv: [along, k / sides] };
  })));
}

/** 모서리를 둥글린 띠의 윤곽 */
const band = (left, right, radius, cut = 0.5) => [[left, radius - cut], [left + cut * 0.3, radius - cut * 0.3], [left + cut, radius],
  [right - cut, radius], [right - cut * 0.3, radius - cut * 0.3], [right, radius - cut]];

/** 고르게 나눈 곧은 윤곽 */
const straight = (left, right, from, to, pitch = 6) => {
  const steps = Math.ceil((right - left) / pitch);
  return Array.from({ length: steps + 1 }, (_, i) => [mix(left, right, i / steps), mix(from, to, i / steps)]);
};

/** 목의 단면에서 앞뒤 가운데 살과 위아래 큰 살 사이에 파인 골의 깊이 (0~1) */
const FLUTE = 0.46; // 옆면 가운데에서 골까지의 각도
function flute(angle) {
  const side = Math.asin(Math.abs(Math.sin(angle))); // 옆면이 0, 위아래가 90도
  return 1 - smooth(Math.abs(side - FLUTE), 0.07, 0.2);
}
const NECK = { left: 60, right: 73.4 };
const inNeck = (px) => smooth(px, NECK.left, NECK.left + 1.6) * (1 - smooth(px, NECK.right - 1.4, NECK.right));

/** 뚜껑 쪽 턱, 골이 파인 목, 주름진 손잡이 */
function buildGrip() {
  const profile = [[50.6, 0], [50.6, 12.8], [51, 13.3], [51.8, 13.5], [57.4, 13.5], [58.6, 13.4], [59.2, 13], [62.6, 10.7],
    ...straight(63.2, 73.6, 10.5, 10.4, 0.8), [74.2, 10.7], [75.2, 10.5], [76.6, 8.4], [76.9, RIDGES.low]];
  const count = Math.round((RIDGES.right - RIDGES.left) / RIDGES.pitch);
  for (let i = 0; i < count; i += 1) {
    for (const [t, high] of [[0.05, 0], [0.22, 0.75], [0.4, 1], [0.62, 1], [0.8, 0.75], [0.96, 0]]) {
      profile.push([RIDGES.left + (i + t) * RIDGES.pitch, mix(RIDGES.low, RIDGES.high, high)]);
    }
  }
  profile.push([141, 7.6], [141, 0]);
  return turned(profile, { sides: 96, sheet: GRIP, shape: (radius, angle, px) => radius - 2.6 * flute(angle) * inNeck(px) * (radius > 1 ? 1 : 0) });
}

/** 손을 막는 둥근 원반 */
const buildGuard = () => turned([[143, 0], [143, 11.4], [143.4, 12.2], [144.2, 12.6], [145.8, 12.6], [146.8, 12.2], [147.2, 11.4], [147, 10], [146.6, 8], [146.6, 0]], { sheet: GRIP });

/** 노란 칠이 닳은 자리와 때가 낀 자리 */
function reliefAt(px, angle) {
  if (px > 142) return { worn: 0.35 + 0.6 * smooth(px, 145.4, 146.4), deep: 0 };
  if (px > RIDGES.left) {
    const t = ((px - RIDGES.left) / RIDGES.pitch) % 1;
    const high = smooth(t, 0.02, 0.4) * (1 - smooth(t, 0.62, 0.98));
    return { worn: 0.5 * smooth(high, 0.7, 1) * (1 - smooth(t, 0.4, 0.75)), deep: 0.95 * (1 - smooth(high, 0.05, 0.6)) };
  }
  const chamfer = Math.max(smooth(px, 58.2, 59) * (1 - smooth(px, 61.2, 62.4)), smooth(px, 73.6, 74.4) * (1 - smooth(px, 76, 76.5)));
  return { worn: chamfer, deep: Math.max(0.95 * flute(angle) * inNeck(px), 0.8 * smooth(px, 76.4, 76.9), 0.5 * (1 - smooth(px, 50.8, 51.6))) };
}

/** 손잡이 끝의 뭉툭한 뚜껑과 옆에 뚫린 나사 구멍 */
function buildCap() {
  const profile = [[34, 0], [34, 8], [34.6, 8.9], [36, 10.4], [37.6, 11.4], [40, 12.1], [44, 12.7], [47.6, 13], [48.2, 12.8], [48.2, 0]];
  return turned(profile);
}
const buildEnd = () => turned([[32, 0], [32, 4.6], [32.3, 6], [33, 7.2], [34.2, 8.4], [34.8, 8.7], [34.8, 0]]);
const buildHoles = () => mergeGeometries([1, -1].map((side) => screw(42, 101.6, side * 0.1015, 0.011).toNonIndexed()));

/** 뚜껑을 조이는 은색 테와 검은 틈, 아래쪽 걸쇠 */
const buildClampRing = () => mergeGeometries([turned([[48, 0], ...band(48, 49.1, 13.4, 0.4), [49.1, 0]]), turned([[49.7, 0], ...band(49.7, 50.7, 13.5, 0.35), [50.7, 0]])]);
const buildGap = () => turned([[48.9, 0], [48.9, 12.9], [49.9, 12.9], [49.9, 0]]);
function buildClasp() {
  const at = (cx, w, r, h, d) => finish(block(X(cx), -r / SCALE, 0, w / SCALE, h / SCALE, d / SCALE, 0.006), TILE);
  return mergeGeometries([at(48.9, 4.6, 12.9, 3, 7), at(46.8, 1.2, 12.8, 3.6, 8.6), at(51, 1, 12.9, 3.6, 8.6)]);
}

/** 가드 뒤를 받치는 검은 원반과 막대를 무는 계단진 물림쇠 */
const buildWasher = () => turned([[140.9, 0], ...band(140.9, 143.2, 9.6, 0.4), [143.2, 0]]);
const notched = (count, depth, from, to) => (radius, angle, px) => radius - (px > from && px < to ? depth * smooth(Math.cos(count * angle), 0.45, 0.8) : 0);
const buildChuck = () => mergeGeometries([
  turned([[146.4, 0], [146.4, 8.6], ...straight(147, 153, 8.7, 8.7, 1.5), [153.2, 8.3], [153.6, 8.3], [153.8, 8.6], [154.4, 8.5], [154.5, 8.5],
    [157.6, 8], [157.7, 8], [158.4, 7.8], [158.9, 7.1], [159, 0]], { sides: 144, shape: notched(12, 0.7, 154.45, 157.65) }),
  turned([[158.8, 0], ...band(158.8, 161.4, 6.8), [161.6, 5.8], [162.4, 5.8], ...band(162.6, 165.2, 6.8), [165.2, 0]]),
]);
/** 물림쇠 끝의 은색 너트. 여섯 군데가 끊겨 보인다 */
const buildNut = () => turned([[165, 0], [165, 6.4], [165.4, 6.4], [166.4, 5.8], [166.9, 5.2], [166.9, 0]], { sides: 144, shape: notched(8, 0.6, 165.1, 166.8) });

/** 가는 막대와 가운데 이음 고리 */
export const ROD = { left: 166, right: 290, radius: 2.6 };
const buildRod = () => turned([[ROD.left, 0], [ROD.left, 3.5], [169.2, 3.5], [169.8, 3], [170.2, ROD.radius], ...straight(171, ROD.right, ROD.radius, ROD.radius), [ROD.right, 0]], { sides: 40 });
const buildJoint = () => mergeGeometries([[186.9, 189, 3.5], [190.9, 194.8, 3.5]].map(([left, right, r]) => turned([[left, 0], ...band(left, right, r, 0.3), [right, 0]], { sides: 40 })));
const buildJointRings = () => mergeGeometries([
  turned([[188.8, 0], [188.8, 3.1], [189.9, 3.1], [189.9, 0]], { sides: 40 }),
  turned([[194.6, 0], [194.6, 3.5], [196.2, 3.4], [196.6, 2.9], [196.6, 0]], { sides: 96, shape: notched(8, 0.4, 194.7, 196.3) }),
]);

/** 침을 물고 있는 머리: 검은 소매, 빨간 테를 두른 노란 통, 위아래를 감싼 발톱 */
const buildSleeve = () => turned([[288.8, 0], ...band(288.8, 299.6, 3.7, 0.3), [299.6, 0]], { sides: 48 });
const buildBarrel = () => turned([[300.4, 0], ...band(300.4, 318.4, 4.5, 0.4), [318.4, 0]], { sides: 48 });
const buildBarrelRings = () => mergeGeometries([[299, 300.8, 4.4], [318, 319.8, 5]].map(([left, right, r]) => turned([[left, 0], ...band(left, right, r, 0.4), [right, 0]], { sides: 48 })));
/** 옆은 비고 위아래만 남은 발톱. 앞으로 갈수록 두꺼워진다 */
function buildClaws() {
  const spread = 0.85; // 위아래 가운데에서 벌어진 각도
  const claw = (up) => {
    const rings = [[306, 4.55], [306.4, 4.8], [312, 5.3], [320, 5.6], [327.4, 5.6], [328, 5.2]].map(([px, outer]) => {
      const arc = (r, k) => {
        const angle = up * (Math.PI / 2) + mix(-spread, spread, k / 12);
        return [r * Math.cos(angle), r * Math.sin(angle)];
      };
      const around = [...Array.from({ length: 13 }, (_, k) => arc(outer, k)), ...Array.from({ length: 13 }, (_, k) => arc(3.9, 12 - k))];
      around.push(around[0]);
      return around.map(([z, y], k) => ({ p: [X(px), y / SCALE, z / SCALE], uv: [X(px) / TILE, k / 52] }));
    });
    const cap = (ring) => ring.map(() => ({ p: [ring[0].p[0], (up * 4.8) / SCALE, 0], uv: ring[0].uv }));
    return skin([cap(rings[0]), ...rings, cap(rings.at(-1))]);
  };
  return mergeGeometries([claw(1), claw(-1)]);
}
const buildHousing = () => turned([[319.6, 0], ...band(319.6, 325.2, 5.3, 0.4), [324.6, 0]], { sides: 48 });
const buildSpike = () => turned([[324.4, 0], [324.4, 3.7], [330.6, 3.7], [330.8, 4.2], [331.4, 4.3], ...straight(332.4, 348.6, 4.05, 1.2, 3), [349, 0.9], [349, 0]], { sides: 48 });
const buildPoint = () => turned([[348.8, 0], [348.8, 0.75], [350.6, 0.6], [351.6, 0.3], [351.8, 0]], { sides: 24 });

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export function buildTinkerBellParts() {
  const parts = [
    ['end', 'black', buildEnd()],
    ['cap', 'red', buildCap()],
    ['clamp-ring', 'steel', buildClampRing()],
    ['gap', 'black', buildGap()],
    ['clasp', 'steel', buildClasp()],
    ['grip', 'paint', buildGrip()],
    ['washer', 'black', buildWasher()],
    ['guard', 'paint', buildGuard()],
    ['chuck', 'iron', buildChuck()],
    ['nut', 'steel', buildNut()],
    ['rod', 'iron', buildRod()],
    ['joint', 'iron', buildJoint()],
    ['joint-rings', 'steel', buildJointRings()],
    ['sleeve', 'black', buildSleeve()],
    ['barrel', 'yellow', buildBarrel()],
    ['barrel-rings', 'red', buildBarrelRings()],
    ['claws', 'iron', buildClaws()],
    ['housing', 'iron', buildHousing()],
    ['spike', 'black', buildSpike()],
    ['point', 'steel', buildPoint()],
  ].map(([name, surface, geometry]) => ({ name, geometry, material: { surface } }));
  shade(parts.map((part) => part.geometry), { cell: 0.01, distance: 0.1, strength: 1.4 });
  parts.push({ name: 'holes', geometry: buildHoles(), material: { surface: 'void' } });
  return parts;
}

export async function writeTinkerBell(outputPath) {
  const textures = await buildTinkerBellTextures({ ...GRIP, seams: [0, Math.PI], reliefAt });
  await writeModel(outputPath, 'tinker-bell', buildTinkerBellParts(), textures);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/tinker-bell.glb');
  await writeTinkerBell(output);
  const { size } = await stat(output);
  console.log(`models/tinker-bell.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
