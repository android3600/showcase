// 바 싱 총 모델 만들기: 캉 타오 L-69 주오와 같은 몸체에 검붉은 조준 장치, 노란 띠, 붉은 경고 표지
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:ba-xing-chong 으로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildBaXingChongTextures } from './ba-xing-chong-textures.mjs';
import { buildZhuoParts } from './make-zhuo.mjs';
import { writeModel } from './model-tools.mjs';

export const buildBaXingChongParts = () => buildZhuoParts({
  surfaces: { scope: 'crimson', 'top-rear': 'crimson', 'top-front': 'maroon', 'scope-core': 'dark', 'scope-barrel': 'lens', mark: 'yellow' },
  decals: [['warning', 0.135, 0.12, 252.3, 95.8, 0.118]],
});

export async function writeBaXingChong(outputPath) {
  const { decal, ...surfaces } = await buildBaXingChongTextures();
  await writeModel(outputPath, 'ba-xing-chong', buildBaXingChongParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/ba-xing-chong.glb');
  await writeBaXingChong(output);
  const { size } = await stat(output);
  console.log(`models/ba-xing-chong.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}
