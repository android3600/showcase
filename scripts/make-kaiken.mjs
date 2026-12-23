// 카이켄 모델 만들기: 물결무늬 칼날과 끈을 엇갈려 감은 손잡이의 단도를 models/kaiken.glb 로 내보낸다
// 사용자가 준 옆모습 그림을 보고 비율을 잡았고, 보이지 않는 면은 상상해서 채웠다.
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:kaiken 로 다시 뽑는다.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { columnsBetween, lineThrough } from './blade-tools.mjs';
import { buildKaikenTextures } from './kaiken-textures.mjs';
import { assemble, createKnife, runDirectly } from './knife-tools.mjs';
import { writeModel } from './model-tools.mjs';
import { clamp, mix, smooth } from './texture-tools.mjs';

// 그림(500x300)에서 잰 화소 위치를 그대로 쓴다. 손잡이가 -X, 칼끝이 +X, 위가 +Y
/** 칼날 질감 한 장이 덮는 범위 (화소) */
export const REGION = { left: 232, right: 412, top: 127, bottom: 166 };
const { X, Y, loft, barrel, facets } = createKnife([250, 150], REGION);
export { X, Y };

const AXIS = 149.6; // 손잡이 축의 높이 (화소)
const TIP = 410;
const HALF = 2.9; // 칼날 두께의 절반 (화소)
/** 칼등, 능선, 날 끝선 [화소 x, 화소 y] */
export const SPINE = [[236, 134], [320, 133.6], [346, 132.7], [370, 131.3], [391, 130], [TIP, 129.8]];
export const RIDGE = [[236, 144.8], [305, 143.6], [345, 142.2], [370, 140.2], [377, 138.4], [383, 135.8], [388, 132.6], [392, 130.6], [TIP, 130.1]];
export const EDGE = [[236, 163.1], [270, 162.4], [305, 161.1], [344, 159.4], [366, 157.6], [380.5, 155.8], [385, 154.2], [389.5, 151.7], [395.1, 147.5], [401.5, 141], [TIP, 130.4]];
const [spine, ridge, edge] = [SPINE, RIDGE, EDGE].map(lineThrough);

/** 칼날: 등에서 능선까지는 거의 평평하고 능선에서 날까지 넓게 깎였다 */
function buildBlade() {
  const thick = (px) => mix(0.12, HALF, smooth(TIP - px, 0, 40));
  return facets(columnsBetween(236, TIP, 2, [...SPINE, ...RIDGE, ...EDGE].map(([px]) => px)), [
    (px) => [spine(px), thick(px) * 0.72],
    (px) => [spine(px) + 0.7 * smooth(TIP - px, 0, 30), thick(px) * 0.82],
    (px) => [Math.max(ridge(px), spine(px) + 0.8 * smooth(TIP - px, 0, 30)), thick(px)],
    (px) => [mix(ridge(px), edge(px), 0.95), Math.min(thick(px), 0.34)],
    (px) => [edge(px), 0.08],
  ]);
}

/** 끈이 엇갈려 만드는 마름모의 가운데 x 와 간격 (화소) */
const DIAMOND = { first: 112.6, pitch: 17.6, half: 5.6, high: 9.4 };
const WRAP = { left: 103.6, right: 212.4 };

/** 끈 사이로 파인 깊이 (화소). px 는 길이 방향, high 는 축에서 위로 떨어진 거리, out 은 옆으로 나온 정도(-1~1) */
export function wrapDepth(px, high) {
  const { first, pitch, half, high: tall } = DIAMOND;
  const turn = ((px - first) / pitch) % 1;
  const across = (turn > 0.5 ? turn - 1 : turn < -0.5 ? turn + 1 : turn) * pitch; // 가장 가까운 마름모에서 떨어진 거리
  const inside = 1 - Math.abs(across) / half - Math.abs(high) / tall;
  const window = smooth(inside, -0.05, 0.15);
  // 마름모 위아래로 갈라진 이음매와, 끈이 교차하며 남긴 비스듬한 골
  const seam = Math.exp(-((across / 0.55) ** 2)) * smooth(Math.abs(high), tall - 0.6, tall + 0.6);
  const crossing = pitch / 2 - Math.abs(across);
  const side = Math.exp(-((crossing / 0.5) ** 2)) * smooth(Math.abs(high), 7.6, 8.8);
  const over = Math.exp(-(((Math.sign(across) * crossing + 0.42 * high) / 0.55) ** 2)) * (1 - smooth(Math.abs(high), 7, 8.4)) * (1 - smooth(crossing, 2.6, 3.6));
  return 1.8 * window + 1.1 * clamp(Math.max(seam, side, over));
}

/** 끈을 감은 손잡이 */
function buildWrap() {
  const count = Math.ceil((WRAP.right - WRAP.left) / 0.55);
  const stations = Array.from({ length: count + 1 }, (_, i) => {
    const px = mix(WRAP.left, WRAP.right, i / count);
    return { x: [px, px], high: 16.4, wide: 10.6 };
  });
  return loft(stations, AXIS, { sides: 112, power: 0.86, dent: wrapDepth });
}

const station = (px, high, wide) => ({ x: [px, px], high, wide });

/** 카이켄과 네한이 함께 쓰는 몸체 */
export function buildKaikenParts() {
  return assemble([
    ['blade', 'blade', buildBlade()],
    ['wrap', 'wrap', buildWrap()],
    ['pommel', 'black', loft([[90, 7, 3.4], [90.5, 9.6, 5.2], [91.8, 12.4, 7.2], [94, 14.6, 9], [97.4, 16, 10.4], [101, 16.7, 11], [103.6, 16.8, 11.2], [104.4, 16.3, 10.8]].map((row) => station(...row)), AXIS, { power: 0.86 })],
    ['guard', 'iron', barrel([[212, 0], [212, 29], [212.7, 30.6], [214, 31.2], [217, 31.2], [218.2, 30.6], [218.9, 29], [218.9, 0]], 150.2, 0.8)],
    // 칼날 밑동을 문 놋쇠와 앞뒤 테
    ['habaki', 'brass', loft([station(218.4, 16.2, 4.8), station(236.2, 15.9, 4.4)], 148.6, { power: 0.42 })],
    ['trim', 'steel', mergeGeometries([
      loft([station(236, 16.3, 4.8), station(237.6, 16.3, 4.8)], 148.6, { power: 0.42 }),
      loft([station(218.6, 19, 7.6), station(219.8, 18.6, 7.2)], 149.4, { power: 0.8 }),
      loft([station(103.2, 17, 11.3), station(104.2, 17, 11.3)], AXIS, { power: 0.86 }),
    ])],
  ], [X(244), X(258)]);
}

/** 질감이 따라야 하는 선들 */
export const LAYOUT = { region: REGION, spine, ridge, edge };

export async function writeKaiken(outputPath) {
  await writeModel(outputPath, 'kaiken', buildKaikenParts(), await buildKaikenTextures(LAYOUT));
}

await runDirectly(import.meta.url, 'kaiken', writeKaiken);
