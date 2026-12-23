// 아가우 모델 만들기: 토마호크 몸체에 축전지를 끈으로 묶고, 머리에 줄과 전선을 감아 models/agaou.glb 로 내보낸다
// 사용자가 고른 무기의 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:agaou 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AGAOU_PAINT, buildAgaouTextures } from './agaou-textures.mjs';
import { createAxe } from './axe-tools.mjs';
import { buildTomahawkParts, LAYOUT, X, Y } from './make-tomahawk.mjs';
import { both, createShapes, finish, writeModel } from './model-tools.mjs';

// 아가우 그림의 도끼는 토마호크 그림보다 조금 작고 아래에 있다. 아가우 그림에서 잰 자리를 토마호크 자리로 옮긴다
const FIT = 0.984;
export const at = ([px, py, ...rest]) => [(px - 203) / FIT + 203, (py - 74.6) / FIT + 56, ...rest];
const SCALE = 100;
const { slab } = createShapes(X, Y);
const { cable, ribbon, stud } = createAxe(X, Y);
const plain = (g) => finish(g, 0.5);
const wire = (points, radius) => cable(points.map(at), radius);

const PACK = 0.1; // 축전지 두께의 절반
/** 등 위에 얹은 축전지: 뒤쪽이 비스듬하고 앞쪽 마개가 도톰하다 */
const buildPack = () => mergeGeometries([
  slab([[230.4, 50.7], [242.4, 41.6], [298, 41.6], [298, 54], [230.4, 54]].map(at), PACK, 0.012),
  slab([[230.4, 54.8], [298, 54.8], [298, 60.7], [263, 60.7], [257.8, 67.6], [231.6, 67.6], [230.4, 66]].map(at), PACK, 0.012),
  slab([[240, 44.6], [296, 44.6], [296, 51.6], [236, 51.6]].map(at), PACK + 0.006, 0.006),
].map(plain));
const buildPackCap = () => mergeGeometries([
  slab([[295.4, 42.4], [300.4, 39.2], [309.8, 39.2], [313, 42.8], [313, 54], [295.4, 54]].map(at), PACK + 0.012, 0.02),
  slab([[285.6, 54.8], [313, 54.8], [313, 62.4], [305.2, 67], [288.4, 66.2], [285.6, 61]].map(at), PACK + 0.012, 0.014),
].map(plain));
/** 두 덩어리 사이의 검은 틈과, 등에 닿는 받침 */
const buildPackCore = () => mergeGeometries([
  slab([[232, 53], [311, 53], [311, 56], [232, 56]].map(at), PACK - 0.006, 0.002),
  slab([[236, 66], [256, 66], [256, 72], [238, 72]].map(at), 0.05, 0.004),
  slab([[290, 65], [302, 65], [302, 75], [290, 75]].map(at), 0.035, 0.004),
].map(plain));

/** 축전지 옆의 걸쇠와 앞으로 나온 단자 */
const CLIPS = [251.6, 287.6];
const buildClips = () => mergeGeometries([
  ...CLIPS.flatMap((px) => both((side) => [
    wire([[px, 45.6, 10.6 * side], [px, 44.6, 11.8 * side], [px + 0.6, 45.4, 12.6 * side], [px + 0.8, 51, 12.7 * side], [px + 0.8, 56.4, 12.6 * side], [px, 57.8, 11.6 * side], [px, 57, 10.4 * side]], 1),
    plain(stud(...at([px, 56.6]), [[9.6, 2], [12.2, 2], [12.8, 1.5], [12.8, 0]], side)),
  ])).flat(),
  ...[44.4, 51.6].flatMap((py) => [-4.6, 4.6].map((z) => wire([[312, py, z], [316, py, z], [318.6, py, z]], 1.05))),
  ...[44.4, 51.6].flatMap((py) => [-4.6, 4.6].map((z) => wire([[312.4, py, z], [313.2, py, z], [314.4, py, z]], 1.9))),
]);

/**
 * 손잡이와 축전지를 함께 묶은 납작한 끈
 * @param {[number, number]} top 앞에서 본 윗자리 (화소)
 * @param {[number, number]} bottom 앞에서 본 아랫자리
 * @param {number} upper 윗자리에서 끈이 지나는 앞뒤 거리. 축전지를 지나면 넓다
 */
function strap(top, bottom, upper) {
  const middle = (t) => [top[0] + (bottom[0] - top[0]) * t, top[1] + (bottom[1] - top[1]) * t];
  const bend = upper > 9 ? [[...middle(0.44), upper], [...middle(0.56), 9.4]] : [];
  const front = [[top[0], top[1], upper - 1.6], [...middle(0.05), upper], ...bend, [...middle(0.94), 8.9], [bottom[0], bottom[1], 6.6]];
  return ribbon([...front, ...front.toReversed().map(([px, py, z]) => [px, py, -z])].map(at), 4.2, 1.1, true);
}
const buildStraps = () => mergeGeometries([
  strap([262.6, 38.6], [248.6, 102], 11.6),
  strap([269.4, 65], [263.4, 104], 8.8),
  strap([277.8, 65], [272.6, 104], 8.8),
  // 끈을 조인 매듭과 남은 끝
  ribbon([[262, 40, 3], [263.4, 37, 3], [266.6, 33.4, 2.6], [271.4, 29.4, 1.6]].map(at), 3.4, 1.1),
  ribbon([[263.4, 102, 9.4], [262.2, 107, 9.6], [260.2, 112, 9], [259.6, 118, 8], [261, 126.6, 7]].map(at), 3, 1.1),
  ribbon([[272.6, 101, 9.4], [271.4, 106, 9.6], [270, 109, 9.2], [272, 112, 8.6]].map(at), 3, 1.1),
].map(plain));

/** 목에서 머리 앞까지 감은 줄: 앞면에서 본 [왼쪽 자리, 오른쪽 자리] (화소). 한 줄이 앞뒤로 돌며 이어진다 */
export const TURNS = [
  [[296, 107.6], [358, 78.6]], [[298.6, 111], [358, 89.4]], [[299, 114.6], [357.4, 95.6]], [[299.4, 117.6], [357.6, 107]],
  [[299, 120], [357.6, 113]], [[298.6, 122.8], [357.6, 118.8]], [[299, 125.4], [357.4, 123.8]], [[300.4, 127], [356.4, 149]], [[303, 128], [356.8, 141]],
];
const CORD = 1.6;
function wound() {
  const reach = 4.2 + CORD; // 머리 옆면에서 줄 가운데까지
  return TURNS.flatMap(([[lx, ly], [rx, ry]], i) => {
    const next = TURNS[i + 1]?.[0] ?? [lx + 2, ly + 1];
    const between = (t, z) => [lx + (rx - lx) * t, ly + (ry - ly) * t, z];
    const behind = (t, z) => [rx + (next[0] - rx) * t, ry + (next[1] - ry) * t, z];
    // 앞면 오른쪽에서는 파란 관 위로 넘어간다. 같은 자리를 지나는 줄끼리 파고들지 않게 번갈아 조금 띄운다
    const lift = reach + (i % 3) * 0.75;
    return [[lx - 0.6, ly, 0], between(0.06, lift), between(0.35, lift + 0.3), between(0.7, lift + 0.6), between(0.9, lift + 2.4), between(0.99, lift + 1.4), [rx + 1.8, ry, 0], behind(0.03, 1 - lift), behind(0.35, -lift), behind(0.7, -lift - 0.3), behind(0.94, -lift)];
  });
}
const buildCords = () => mergeGeometries([
  wire(wound(), CORD),
  // 느슨하게 걸친 가닥
  ...both((side) => [
    wire([[318.4, 70.6, 4.4 * side], [322, 74.6, 5.2 * side], [333, 88, 7 * side], [342, 97, 9 * side], [347, 101, 8.6 * side], [346.6, 105, 6 * side]], 1.4),
    wire([[303, 116, 8 * side], [318, 112, 8.6 * side], [327.6, 107, 8.8 * side], [333, 100, 7.6 * side], [335.4, 92, 6.4 * side], [335, 88, 5.6 * side]], 1.2),
    wire([[325, 71.6, 4.4 * side], [333, 73, 4.8 * side], [345, 74.4, 5 * side]], 1),
  ]).flat(),
]);

/** 축전지에서 나와 머리 위를 넘어 줄 아래로 들어가는 파란 관 */
const buildHose = () => wire([[297, 71.4, 5.4], [301, 70.6, 6.4], [311, 68.6, 5], [319, 63.4, 2.4], [328, 58.6, 0.6], [338, 56.8, 0], [347, 59.4, 0], [353, 65.4, 1.4], [355.4, 73, 3.4], [355, 84, 4.8], [354.4, 96, 4.9], [354, 108, 4.8], [353.6, 121, 4.4]], 1.75);

/** 줄 아래에서 나와 날에 물린 검은 전선과 은빛 집게 */
const LEADS = [
  [[309.6, 126, 6], [309, 131, 6.4], [307, 135.6, 5.2], [304.8, 139.4, 3.6]],
  [[314, 127, 7], [320, 124.6, 8], [325, 131, 7.4], [321.6, 141, 5.6], [321, 152.6, 3.2]],
  [[334, 127, 7], [343, 128.6, 7.6], [342.4, 133, 6.4], [340, 138.4, 4]],
  [[326, 133, 6.4], [334, 130, 7.4], [349.6, 128.6, 7.2], [347, 140, 5.6], [345.8, 154, 3]],
];
const buildLeads = () => mergeGeometries(both((side) => LEADS.map((path) => wire(path.map(([px, py, z]) => [px, py, z * side]), 0.72))).flat());
const buildTips = () => mergeGeometries(both((side) => LEADS.map((path) => {
  const [[ax, ay, az], [bx, by, bz]] = path.slice(-2);
  const reach = Math.hypot(ax - bx, ay - by);
  const [dx, dy] = [(ax - bx) / reach, (ay - by) / reach];
  const slope = (az - bz) / reach;
  return wire([-1.6, 0, 2.2, 4.4].map((step) => [bx + dx * step, by + dy * step, (bz + slope * step) * side]), 1.3);
})).flat());

/** @returns {{ name: string, geometry: import('three').BufferGeometry, material: { surface: string } }[]} */
export const buildAgaouParts = () => buildTomahawkParts([
  ['pack', 'casing', buildPack()],
  ['pack-cap', 'casing', buildPackCap()],
  ['pack-core', 'black', buildPackCore()],
  ['clips', 'steel', buildClips()],
  ['straps', 'strap', buildStraps()],
  ['cords', 'cord', buildCords()],
  ['hose', 'hose', buildHose()],
  ['leads', 'black', buildLeads()],
  ['tips', 'steel', buildTips()],
], { mark: false });

export async function writeAgaou(outputPath) {
  const surfaces = await buildAgaouTextures(LAYOUT, {
    steel: [0.07, 0.056, 0.049], ground: [0.12, 0.072, 0.064], front: [0.4, 0.39, 0.37], tang: [0.06, 0.046, 0.04], rust: 0.42, blood: 0.85, seed: 31,
    paint: `<g transform="translate(203 56) scale(${1 / FIT}) translate(-203 -74.6)">${AGAOU_PAINT}</g>`,
  });
  await writeModel(outputPath, 'agaou', buildAgaouParts(), surfaces);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/agaou.glb');
  await writeAgaou(output);
  const { size } = await stat(output);
  console.log(`models/agaou.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
