// AR 레이건 슈프림 9000 모델 만들기: 렉싱턴과 같은 모양에 장난감 색을 입혀 models/raygun.glb 로 내보낸다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:raygun 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildFront, buildLexingtonParts, FRAME_HALF, GRIP_HALF, plates, shapes, SLIDE_HALF } from './make-lexington.mjs';
import { writeModel } from './model-tools.mjs';
import { buildRaygunTextures } from './raygun-textures.mjs';

/** 렉싱턴에는 없는 분홍 조각: 슬라이드 아래의 작은 돌기, 방아쇠울 뒤쪽, 버튼의 바탕 */
const buildTabs = () => [
  ...plates([[728, 230], [745, 230], [750, 237], [750, 272], [723, 272], [723, 237]], 0.17, SLIDE_HALF + 0.012, 0.005),
  shapes.slab([[600, 436], [616, 438], [650, 454], [690, 464], [694, 492], [682, 493], [630, 481], [596, 472]], 0.093, 0.012),
  // 손잡이 앞쪽 판의 파인 자리로 몸체 색이 비치지 않게 덮는다
  shapes.slab([[540, 484], [592, 484], [578, 508], [575, 540], [571, 564], [555, 594], [552, 628], [547, 650], [530, 684], [527, 718],
    [520, 746], [470, 746]], FRAME_HALF + 0.006, 0.004),
  ...plates([[471, 292], [506, 303], [495, 329], [462, 316]], 0.17, GRIP_HALF + 0.009, 0.003),
  ...plates([[716, 286], [799, 286], [799, 327], [716, 327]], 0.17, FRAME_HALF + 0.022, 0.004),
];

export const buildRaygunParts = () => buildLexingtonParts({
  tail: 'orange',
  notches: 'orange',
  chamber: 'orange',
  trigger: 'orange',
  foresight: 'orange',
  grip: 'pink',
  dots: false,
  steel: 'pink',
  details: { port: 'orange', tailPlate: 'orange', loops: 'pink', rearSight: 'pink', buttonFrame: 'body', buttons: 'pink', pinRings: 'body', pins: 'pink' },
  front: buildFront({ chin: 'orange', nose: 'orange', band: 'orange', bracket: 'orange', barrel: 'orange', bolts: 'pink', arrow: 'pink' }),
  extra: [['tabs', 'pink', buildTabs(), 0.4]],
  marks: [],
});

export async function writeRaygun(outputPath) {
  await writeModel(outputPath, 'raygun', buildRaygunParts(), await buildRaygunTextures());
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/raygun.glb');
  await writeRaygun(output);
  const { size } = await stat(output);
  console.log(`models/raygun.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
